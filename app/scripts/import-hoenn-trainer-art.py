from pathlib import Path
from PIL import Image
import json,hashlib,subprocess
root=Path('.');source=Path('../../development/work/pokeemerald')
assert subprocess.check_output(['git','rev-parse','HEAD'],cwd=source,text=True).strip()=='731ad5bfd6e6f265508d0efcca0ba42f9dcf5881'
d=json.loads(Path('shared/data/hoenn-trainers.json').read_text());defs=d['gyms']+sum(d['gymTrainers'].values(),[])+d['rival']+d['league']+d['post']
for extra in ('hoenn-route-trainers','hoenn-double-trainers'):
 for lst in json.loads(Path(f'shared/data/{extra}.json').read_text())['areas'].values(): defs+=lst
records=[]
for pic in sorted({t['sourcePic'] for t in defs}):
 path=source/f'graphics/trainers/front_pics/{pic}.png';im=Image.open(path);palette=source/f'graphics/trainers/palettes/{pic}.pal'
 colors=[list(map(int,l.split())) for l in palette.read_text().splitlines()[3:] if l.strip()] if palette.exists() else [im.getpalette()[i:i+3] for i in range(0,len(im.getpalette()),3)]
 out=Image.new('RGBA',im.size);out.putdata([tuple(colors[i])+ (255,) if i else (0,0,0,0) for i in im.getdata()]);target=root/f'public/emerald/trainers/hoenn_{pic}.png';out.save(target)
 records.append({'path':str(target.relative_to('public')),'source':str(path.relative_to(source)),'sha256':hashlib.sha256(target.read_bytes()).hexdigest()})
Path('public/emerald/hoenn-trainer-art.json').write_text(json.dumps({'commit':'731ad5bfd6e6f265508d0efcca0ba42f9dcf5881','notice':'Original Emerald trainer sprites and palettes. Third-party Pokemon IP.','outputs':records},indent=2)+'\n')
