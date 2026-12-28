"""Merge documented standard move access from all three Gen IV cartridge groups.
Usage: python3 scripts/import-gen4-learnset-supplement.py <PokeAPI CSV directory>
The Platinum files remain pristine; the generated supplement contains only
additional permissions or earlier minimum levels. Special event/form moves are
not silently converted to generic eggs/TMs/tutors.
"""
import csv, json, pathlib, sys, hashlib
from collections import defaultdict, Counter
root=pathlib.Path(__file__).resolve().parents[1]
source=pathlib.Path(sys.argv[1])
def read_csv(filename):
    return csv.DictReader((source/filename).open())
def load(filename):
    return json.loads((root/'shared/data'/filename).read_text())
def key(identifier):
    return ''.join(c for c in identifier.lower() if c.isalnum())
moves={r['id']:({'vicegrip':'visegrip'}.get(key(r['identifier']),key(r['identifier']))) for r in read_csv('moves.csv')}
pokemon={r['id']:r for r in read_csv('pokemon.csv')}
groups={r['id']:r['identifier'] for r in read_csv('version_groups.csv') if r['generation_id']=='4'}
assert set(groups)=={'8','9','10'}, groups
method={'1':'level','2':'egg','3':'tutor','4':'machine'}
special_light_ball=set()
by_pokemon=defaultdict(lambda: defaultdict(lambda: defaultdict(set)))
for row in read_csv('pokemon_moves.csv'):
    if row['version_group_id'] not in groups: continue
    if row['pokemon_move_method_id']=='6': special_light_ball.add((pokemon[row['pokemon_id']]['identifier'],moves[row['move_id']]))
    if row['pokemon_move_method_id'] not in method: continue
    mid=method[row['pokemon_move_method_id']]
    by_pokemon[row['pokemon_id']][mid][moves[row['move_id']]].add(int(row['level']) if mid=='level' else 0)
assert special_light_ball=={('pichu','volttackle')}, special_light_ball
raw={**load('gen4-updates.json')['pokemon'],**load('gen4-species.json')['pokemon']}
raw_forms=load('gen4-forms.json')['forms']
aliases={key(r['identifier']):raw_id for raw_id,slug in [('deoxys','deoxys-normal'),('wormadam','wormadam-plant'),('giratina','giratina-altered'),('shaymin','shaymin-land')] for r in pokemon.values() if r['identifier']==slug}
base_ids={aliases.get(key(r['identifier']),key(r['identifier'])):pid for pid,r in pokemon.items() if r['is_default']=='1' and int(r['species_id'])<=493}
assert set(base_ids)==set(raw),(set(raw)-set(base_ids),set(base_ids)-set(raw))
forms={'wormadam':['wormadam-plant','wormadam-sandy','wormadam-trash'],'rotom':['rotom','rotom-heat','rotom-wash','rotom-frost','rotom-fan','rotom-mow'],'giratina':['giratina-altered','giratina-origin'],'shaymin':['shaymin-land','shaymin-sky']}
by_slug={r['identifier']:pid for pid,r in pokemon.items()}
counts=Counter()
def diff(record,pid):
    src=by_pokemon[pid]; assert src, pid
    existing={e['move']:set(e['methods']) for e in record['gen3Learnable']}
    levels=defaultdict(lambda:1000)
    for e in record['levelUp']: levels[e['move']]=min(levels[e['move']],e['level'])
    result={}
    for method in ('egg','machine','tutor'):
        additions=sorted(m for m in src[method] if method not in existing.get(m,set()))
        if additions: result[method]=additions;counts[method]+=len(additions)
    lv={m:min(ls) for m,ls in sorted(src['level'].items()) if min(ls)<levels[m]}
    if lv: result['level']=lv;counts['level']+=len(lv)
    return result
base={id:delta for id,r in sorted(raw.items()) if (delta:=diff(r,base_ids[id]))}
form={id:{n:delta for n,r in records.items() if (delta:=diff(r,by_slug[forms[id][int(n)]]))} for id,records in raw_forms.items()}
form={id:rows for id,rows in form.items() if rows}
out={'source':'https://github.com/PokeAPI/pokeapi/tree/master/data/v2/csv','versionGroups':groups,'sha256':{n:hashlib.sha256((source/n).read_bytes()).hexdigest() for n in ['pokemon_moves.csv','pokemon.csv','moves.csv','version_groups.csv']},'notice':'Additive standard level, egg, machine and tutor compatibility; earlier alternate levels are available in Move Learner. No event distributions, special form moves or item-conditioned egg moves are treated as ordinary moves.','species':base,'forms':form,'lightBallEggs':{'pichu':['volttackle']}}
(root/'shared/data/gen4-learnset-supplement.json').write_text(json.dumps(out,indent=2)+'\n')
print('counts (base + explicit forms):',counts,'species',len(base),'forms',sum(map(len,form.values())))
