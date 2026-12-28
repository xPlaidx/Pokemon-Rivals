"""Import Platinum item icons for the visual style switch, leaving existing art intact."""
import json
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parent.parent
source = root / '../../development/work/pokeplatinum/res/items'
out = root / 'public/platinum/items'
out.mkdir(parents=True, exist_ok=True)
written = []
for path in sorted((source / 'data').glob('*.json')):
    data = json.loads(path.read_text())
    icon = data.get('icon') or {}
    sprite = (icon.get('sprite') or '').replace('_NCGR', '')
    palette = (icon.get('palette') or '').replace('_NCLR', '')
    image_path = source / 'icons' / (sprite + '.png')
    if not sprite or not image_path.exists():
        continue
    try:
        image = Image.open(image_path)
        pal_path = source / 'icons' / (palette + '.pal')
        if pal_path.exists():
            colors = [tuple(map(int, line.split())) for line in pal_path.read_text().splitlines()[3:] if line.strip()]
        else:
            other_path = source / 'icons' / (palette + '.png')
            pal = Image.open(other_path).getpalette() if other_path.exists() else image.getpalette()
            colors = [tuple(pal[i:i + 3]) for i in range(0, len(pal), 3)]
        result = Image.new('RGBA', image.size)
        result.putdata([(*colors[index], 255) if index else (0, 0, 0, 0) for index in image.getdata()])
        result.save(out / (path.stem + '.png'), optimize=True)
        written.append(path.stem)
    except (ValueError, TypeError, IndexError, OSError):
        continue
(root / 'src/platinum-item-icons.json').write_text(json.dumps(written, separators=(',', ':')) + '\n')
print(f'Imported {len(written)} Platinum item icons')
