"""Professor Birch's original Emerald introduction sprite, with embedded source palette."""
from pathlib import Path
from PIL import Image
import hashlib, json, subprocess
root=Path('../../work/pokeemerald')
commit=subprocess.check_output(['git','-C',str(root),'rev-parse','HEAD'],text=True).strip()
assert commit=='731ad5bfd6e6f265508d0efcca0ba42f9dcf5881'
source='graphics/birch_speech/birch.png'
image=Image.open(root/source);assert image.mode=='P'
palette=image.getpalette();out=Image.new('RGBA',image.size)
out.putdata([(*palette[n*3:n*3+3],255) if n else (0,0,0,0) for n in image.getdata()])
target=Path('public/emerald/hoenn/birch.png');target.parent.mkdir(parents=True,exist_ok=True);out.save(target)
Path('public/emerald/hoenn/ui-provenance.json').write_text(json.dumps({'commit':commit,'repository':'https://github.com/pret/pokeemerald','notice':'Original Emerald pixels and embedded palette. Third-party Pokemon IP.','source':source,'sourceSha256':hashlib.sha256((root/source).read_bytes()).hexdigest(),'outputs':[{'path':'emerald/hoenn/birch.png','width':out.width,'height':out.height,'sha256':hashlib.sha256(target.read_bytes()).hexdigest()}]},indent=2)+'\n')
print(out.size)
