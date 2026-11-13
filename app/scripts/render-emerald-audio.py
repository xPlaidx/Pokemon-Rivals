"""Render pinned Emerald MIDI scores with their original voicegroups and PCM samples.
Build-only dependencies: numpy, mido. Not a cycle-accurate m4a emulator.
Usage: python render-emerald-audio.py /path/to/pinned/pokeemerald
"""
from pathlib import Path
import sys,re,struct,wave,json,hashlib,subprocess
import numpy as np
import mido
root=Path(__file__).resolve().parents[1]; src=Path(sys.argv[1]).resolve(); out=root/'public/emerald/audio/battle';out.mkdir(parents=True,exist_ok=True)
commit=subprocess.check_output(['git','rev-parse','HEAD'],cwd=src,text=True).strip();assert commit=='731ad5bfd6e6f265508d0efcca0ba42f9dcf5881'
inputs={}
def read(p):
 p=src/p; b=p.read_bytes();inputs[str(p.relative_to(src))]=hashlib.sha256(b).hexdigest();return b
cfg=read('sound/songs/midi/midi.cfg').decode(); groups={};splits={};samples={};SR=22050
for p in sorted((src/'sound/voicegroups').rglob('*.inc')):
 name=None; voices=[]
 for line in read(p.relative_to(src)).decode().splitlines():
  line=line.split('@')[0].strip()
  if line.startswith('voice_group '):
   args=line[12:].split(',');name=args[0].strip();voices=[None]*int(args[1] if len(args)>1 else 0);groups[name]=voices
  elif line.startswith('voice_') and name:
   kind,args=line.split(None,1);voices.append((kind,[x.strip() for x in args.split(',')]))
for line in read('sound/keysplit_tables.inc').decode().splitlines():
 if line.startswith('keysplit '):n=line.split()[1].rstrip(',');splits[n]=[]
 elif line.strip().startswith('split '):a,b=line.strip()[6:].split(',');splits[n].append((int(a),int(b)))
def resolve(group,program,key):
 v=groups[group][program];assert v,(group,program,key)
 kind,a=v
 if kind=='voice_keysplit_all':return resolve(a[0].replace('voicegroup_',''),key,key)
 if kind=='voice_keysplit':
  i=next((i for i,end in splits[a[1].replace('keysplit_','')] if key<=end),splits[a[1].replace('keysplit_','')][-1][0]);return resolve(a[0].replace('voicegroup_',''),i,key)
 return v

def sample(name):
 if name in samples:return samples[name]
 mapping=re.sub(r'@[^\n]*','',read('sound/direct_sound_data.inc').decode()); match=re.search(re.escape(name)+r'::(?:\s|[A-Za-z0-9_]+::)*\.incbin "([^"]+)"',mapping); assert match,name
 path=match[1].replace('.bin','.wav')
 b=read(path);chunks={};i=12
 while i+8<=len(b):
  n=struct.unpack_from('<I',b,i+4)[0];chunks[b[i:i+4]]=b[i+8:i+8+n];i+=8+n+(n%2)
 _,channels,rate,_,_,bits=struct.unpack('<HHIIHH',chunks[b'fmt '][:16]);assert channels==1
 data=(np.frombuffer(chunks[b'data'],dtype=np.uint8).astype(float)-128)/128 if bits==8 else np.frombuffer(chunks[b'data'],dtype='<i2').astype(float)/32768
 loop=None
 if b'smpl' in chunks and len(chunks[b'smpl'])>=60 and struct.unpack_from('<I',chunks[b'smpl'],28)[0]:loop=struct.unpack_from('<II',chunks[b'smpl'],44)
 samples[name]=(data,rate,loop);return samples[name]

def render(name):
 midiPath='sound/songs/midi/'+name+'.mid';read(midiPath);mid=mido.MidiFile(src/midiPath)
 line=next(l for l in cfg.splitlines() if l.startswith(name+'.mid:'));group=re.search(r'-G_(\w+)',line)[1];master=int(re.search(r'-V(\d+)',line)[1]) if re.search(r'-V(\d+)',line) else 100
 channels=[{'program':0,'vol':100,'pan':64,'bend':0,'range':2,'mod':0} for _ in range(16)];active={};notes=[];now=0;marks={}
 for msg in mid:
  now+=msg.time
  if msg.is_meta:
   if msg.type in ('marker','text') and msg.text in ('[',']'):marks[msg.text]=now
   continue
  c=channels[msg.channel]
  if msg.type=='program_change':c['program']=msg.program
  elif msg.type=='control_change':
   field={7:'vol',10:'pan',20:'range',1:'mod'}.get(msg.control)
   if field:c[field]=msg.value
   for n in active.values():
    if n['channel']==msg.channel:n['controls'].append((now,dict(c)))
  elif msg.type=='pitchwheel':
   c['bend']=msg.pitch/8192
   for n in active.values():
    if n['channel']==msg.channel:n['controls'].append((now,dict(c)))
  elif msg.type=='note_on' and msg.velocity:
   k=(msg.channel,msg.note)
   if k in active:n=active.pop(k);n['end']=now;notes.append(n)
   active[k]={'start':now,'key':msg.note,'velocity':msg.velocity,'channel':msg.channel,'voice':resolve(group,c['program'],msg.note),'controls':[(now,dict(c))]}
  elif msg.type in ('note_off','note_on'):
   n=active.pop((msg.channel,msg.note),None)
   if n:n['end']=now;notes.append(n)
 for n in active.values():n['end']=now;notes.append(n)
 length=now+.6;mix=np.zeros((int(length*SR)+1,2))
 for n in notes:
  start=n['start'];duration=max(.01,n['end']-start);kind,a=n['voice'];tail=.25;N=int((duration+tail)*SR);t=np.arange(N)/SR
  pitch=np.full(N,float(n['key']));vol=np.ones(N);pan=np.ones(N)*.5
  for j,(at,c) in enumerate(n['controls']):
   i=max(0,int((at-start)*SR));end=int((n['controls'][j+1][0]-start)*SR) if j+1<len(n['controls']) else N
   pitch[i:end]+=c['bend']*c['range'];vol[i:end]=c['vol']/127;pan[i:end]=c['pan']/127
   if c['mod']:pitch[i:end]+=np.sin(2*np.pi*5*t[i:end])*c['mod']/16
  env=np.ones(N)
  if kind.startswith('voice_directsound'):
   data,rate,loop=sample(a[2]);key=int(a[0]) if 'no_resample' in kind else pitch
   pos=np.cumsum(rate/SR*2**((key-60)/12)*np.ones(N));pos-=pos[0]
   if loop:
    l,r=loop;r=min(r,len(data)-1);pos=np.where(pos>r,l+(pos-l)%max(1,r-l+1),pos)
   signal=np.interp(pos,np.arange(len(data)),data,left=0,right=0)
   attack,decay,sustain,release=map(int,a[3:7]);frames=t*59.7275
   attackframes=255/max(1,attack)
   env=np.where(frames<attackframes,np.minimum(1,frames/attackframes),np.maximum(sustain/255,(max(1,decay)/256)**np.maximum(0,frames-attackframes)))
   env*=np.where(t>duration,(max(1,release)/256)**((t-duration)*59.7275),1)
  elif 'programmable_wave' in kind:
   num=int(a[2].rsplit('_',1)[1]);raw=read(f'sound/programmable_wave_samples/{num:02d}.pcm');points=np.array([v for b in raw for v in (b>>4,b&15)])/7.5-1
   phase=np.cumsum(440*2**((pitch-69)/12)/SR*16);signal=np.interp(phase%32,np.arange(33),np.r_[points,points[0]])*.45
  elif 'square' in kind:
   duty=int(a[3] if 'square_1' in kind else a[2]);duty=[.125,.25,.5,.75][duty%4]
   phase=np.cumsum(440*2**((pitch-69)/12)/SR);signal=np.where(phase%1<duty,1.,-1.)*.25
  elif 'noise' in kind:
   # Deterministic shift-register noise follows the source noise voice, not a stock oscillator sample.
   rng=0x7fff;noise=[]
   for i in range(N):rng=(rng>>1)|(((rng^(rng>>1))&1)<<14);noise.append((rng&1)*2-1)
   signal=np.array(noise)*.25
  else:raise ValueError(kind)
  env*=np.minimum(1,t/.003)*np.where(t>duration,np.exp(-(t-duration)/.045),1)
  signal*=env*vol*(n['velocity']/127)*(master/100)*.25
  offset=int(start*SR);N=min(N,len(mix)-offset)
  mix[offset:offset+N,0]+=signal[:N]*(1-pan[:N]);mix[offset:offset+N,1]+=signal[:N]*pan[:N]
 # Short Emerald-style feedback echo, retaining headroom for cries/effects in the app.
 delay=int(.117*SR)
 for _ in range(3):mix[delay:]+=mix[:-delay]*.15
 peak=np.max(np.abs(mix));assert peak>0
 mix*=min(3,.9/peak)
 path=out/(name+'.wav')
 with wave.open(str(path),'wb') as w:w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes((np.clip(mix,-1,1)*32767).astype('<i2').tobytes())
 print(name,round(now,2),marks)
 return {'path':str(path.relative_to(root/'public')),'song':name,'duration':length,'loopStart':marks.get('[',0),'loopEnd':marks.get(']',now),'sha256':hashlib.sha256(path.read_bytes()).hexdigest()}
names=['mus_vs_wild','mus_vs_trainer','mus_victory_wild','mus_caught','se_effective','se_ball_throw','se_ball_open','se_faint','se_m_ember','se_m_bubble','se_m_thunderbolt','se_m_absorb']
assets=[render(n) for n in names]
(out/'manifest.json').write_text(json.dumps({'repository':'https://github.com/pret/pokeemerald','commit':commit,'notice':'Third-party Pokémon music/audio; no rights granted. Rendered from original Emerald MIDI scores, voicegroups, waveforms and PCM samples. Source-based offline arrangement rendering, not cycle-accurate cartridge audio emulation.','assets':assets,'inputs':inputs},indent=2)+'\n')
