"""Import factual Emerald Dex text from the pinned pret source; preserve provenance.

Usage: python3 scripts/import-pokedex.py <pokeemerald> [later]
With `later`, writes shared/data/pokedex-later.json for the Johto and Hoenn species in gen3-later.json (hidden until the
region opens); otherwise the Kanto shared/data/pokedex.json.
"""
from pathlib import Path
import re,json,hashlib,subprocess
root=Path(__file__).resolve().parents[1]
source=Path(__import__('sys').argv[1])
commit=subprocess.check_output(['git','rev-parse','HEAD'],cwd=source,text=True).strip()
assert commit=='731ad5bfd6e6f265508d0efcca0ba42f9dcf5881'
textpath=source/'src/data/pokemon/pokedex_text.h'; entrypath=source/'src/data/pokemon/pokedex_entries.h'
texts={name:' '.join(re.findall(r'"(.*?)"',body)).replace('\\n',' ').replace('POKéMON','Pokémon') for name,body in re.findall(r'const u8 (\w+)\[\] = _\((.*?)\);',textpath.read_text(),re.S)}
entries={}
for key,body in re.findall(r'\[NATIONAL_DEX_(\w+)\]\s*=\s*\{(.*?)\}',entrypath.read_text(),re.S):
 cat=re.search(r'categoryName = _\("(.*?)"\)',body);desc=re.search(r'description = (\w+)',body)
 if cat and desc:entries[key.replace('_','').lower()]={'category':cat[1].title(),'description':texts.get(desc[1],''), 'pokemonScale':int(re.search(r'pokemonScale = (\d+)',body)[1]), 'trainerScale':int(re.search(r'trainerScale = (\d+)',body)[1])}
later=len(__import__('sys').argv)>2 and __import__('sys').argv[2]=='later'
catalog=json.loads((root/('shared/data/gen3-later.json' if later else 'shared/data/gen3.json')).read_text())
result={s['id']:entries[s['id']] for s in catalog['pokemon'].values()}
(root/('shared/data/pokedex-later.json' if later else 'shared/data/pokedex.json')).write_text(json.dumps({'commit':commit,'entries':result,'sources':[{'path':str(p.relative_to(source)),'sha256':hashlib.sha256(p.read_bytes()).hexdigest()} for p in [textpath,entrypath]]},indent=2)+'\n')
print('Imported',len(result),'Emerald Pokédex entries')
