"""Import pinned Emerald breeding groups and Step 5 art without modifying other assets."""
from pathlib import Path
from PIL import Image
import hashlib, json, re, subprocess
source = Path('../../work/pokeemerald')
commit = subprocess.check_output(['git', '-C', str(source), 'rev-parse', 'HEAD'], text=True).strip()
assert commit == '731ad5bfd6e6f265508d0efcca0ba42f9dcf5881'
inputs, outputs = {}, []
def read(path):
    data = (source / path).read_bytes()
    inputs[path] = hashlib.sha256(data).hexdigest()
    return data
def render(path, palette, out, canvas=None):
    read(path)
    im = Image.open(source / path)
    assert im.mode == 'P'
    colors = [tuple(map(int, line.split())) for line in read(palette).decode().splitlines()[3:] if line.strip()]
    rgba = Image.new('RGBA', im.size)
    rgba.putdata([(*colors[i], 255) if i else (0, 0, 0, 0) for i in im.getdata()])
    if canvas:
        result = Image.new('RGBA', (96, 96))
        result.paste(rgba.crop((0, 0, 64, 64)), (16, 16))
        rgba = result
    target = Path('public') / out
    target.parent.mkdir(parents=True, exist_ok=True)
    rgba.save(target)
    outputs.append({'path': out, 'source': path, 'palette': palette, 'sha256': hashlib.sha256(target.read_bytes()).hexdigest()})
text = read('src/data/pokemon/species_info.h').decode()
groups = {}
for name, block in re.findall(r'\[SPECIES_(\w+)\]\s*=([\s\S]*?)(?=\n    \[SPECIES_|\Z)', text, re.S):
    m = re.search(r'\.eggGroups\s*=\s*\{([^}]+)', block)
    if m:
        groups[re.sub(r'[^a-z0-9]', '', name.lower())] = re.findall(r'EGG_GROUP_(\w+)', m[1])
Path('shared/data/egg-groups.json').write_text(json.dumps({'commit': commit, 'source': 'src/data/pokemon/species_info.h', 'groups': groups}, indent=2)+'\n')
for form in ['sunny', 'rainy', 'snowy']:
    for back in [False, True]:
        for shiny in [False, True]:
            folder = f'graphics/pokemon/castform/{form}'
            variant = 'gen3'+('-back' if back else '')+('-shiny' if shiny else '')
            render(f'{folder}/{"back" if back else "front"}.png', f'{folder}/{"shiny" if shiny else "normal"}.pal', f'sprites/{variant}/castform{form}.png', True)
for item in ['sea_incense', 'lax_incense', 'deep_sea_tooth', 'deep_sea_scale', 'soul_dew', 'white_herb', 'mental_herb', 'everstone', 'pokeblock_case']:
    icon = 'in_battle_herb' if item in ['white_herb', 'mental_herb'] else item
    render(f'graphics/items/icons/{icon}.png', f'graphics/items/icon_palettes/{item}.pal', f'emerald/inventory/{item}.png')
Path('public/emerald/hoenn-mechanics-art.json').write_text(json.dumps({'commit': commit, 'notice': 'Original Emerald pixels and palettes. Third-party Pokemon IP.', 'inputs': inputs, 'outputs': outputs}, indent=2)+'\n')
print(f'Imported {len(groups)} egg groups and {len(outputs)} images')
