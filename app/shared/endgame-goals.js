// Permanent extensions to existing chains, available after Sinnoh Champion.
// Existing claim indices and rewards are preserved: these are append-only.
// Cash is explicitly fixed on these tiers rather than derived from RP, so an
// endgame player does not lose most of a seven-figure badge-scaled reward.
const n = target => target.toLocaleString("en-US");
const major = [
  { research: 4000, money: 500000, tickets: 5 },
  { research: 6500, money: 650000, tickets: 7 },
  { research: 10000, money: 800000, tickets: 10 },
];
const standard = [
  { research: 1500, money: 150000, tickets: 3 },
  { research: 3000, money: 250000, tickets: 5 },
  { research: 5000, money: 400000, tickets: 7 },
];
const step = (target, text, rewards, blurb) => ({ target, text, rewards, endgame: true, ...(blurb ? { blurb } : {}) });
const ladder = (targets, text, tiers, extras, blurb) => targets.map((target,i) =>
  step(target,text(n(target)),{...tiers[i],...(i===targets.length-1?{ultra:tiers===major?50:30}:{}),...extras[i]},blurb));
export const ENDGAME_STEPS = {
  lcatch: ladder([7500,12500,20000], x=>`Catch ${x} wild Pokémon.`, major, [
    {ultra:30,items:{rarecandy:20}},
    {ultra:50,egg:"rare"},
    {ultra:75,egg:"legendary",items:{rarecandy:60}},
  ]),
  lbattle: ladder([12000,20000,30000], x=>`Defeat ${x} Pokémon.`, major, [
    {items:{bottlecap:2}},
    {items:{goldbottlecap:1,rarecandy:25}},
    {items:{mastertrainingcandy:1,rarecandy:50}},
  ]),
  lresearch: ladder([50,75,100], x=>`Complete species research for ${x} families.`, major, [
    {items:{naturemint:1,abilitypill:1}},
    {items:{goldbottlecap:1}},
    {items:{competitivetrainingkit:1}},
  ]),
  lmaster: ladder([75,100,150], x=>`Master ${x} areas.`, major, [
    {egg:"rare",ultra:30},
    {items:{rarecandy:40}},
    {egg:"legendary",items:{goldbottlecap:1}},
  ]),
  away: ladder([100,150,250], x=>`Finish ${x} idle expeditions.`, standard, [
    {items:{rarecandy:15,torkoalcoal:10}},
    {egg:"rare",items:{torkoalcoal:20}},
    {egg:"legendary",items:{rarecandy:40}},
  ]),
  circuit: ladder([150,300,600], x=>`Win ${x} trainer battles.`, standard, [
    {items:{rarecandy:15}},
    {items:{bottlecap:2}},
    {items:{goldbottlecap:1,rarecandy:30}},
  ]),
  sparkle: [
    step(10,"Own 10 shiny Pokémon.",{research:1500,money:150000,tickets:3,egg:"rare"}),
    step(25,"Own 25 shiny Pokémon.",{research:3000,money:250000,tickets:5,items:{bottlecap:2}}),
    step(50,"Own 50 shiny Pokémon.",{research:6000,money:400000,tickets:7,shinyEggs:{tier:"rare",n:1}}),
    step(100,"Own 100 shiny Pokémon.",{research:10000,money:650000,tickets:10,ultra:30,items:{competitivetrainingkit:1}}),
  ],
  eggstudy: ladder([200,350,500], x=>`Hatch ${x} eggs.`, standard, [
    {egg:"rare",items:{rarecandy:20}},
    {items:{naturemint:1,abilitypill:1}},
    {egg:"legendary",items:{rarecandy:50}},
  ],"Continue Oak's research after earning the maximum egg rarity upgrade."),
  incubatortrials: ladder([50,100,150], x=>`Hatch ${x} Rare or Legendary eggs.`, major, [
    {egg:"rare",items:{rarecandy:25}},
    {items:{goldbottlecap:1}},
    {shinyEggs:{tier:"rare",n:1},items:{mastertrainingcandy:1}},
  ],"Continue Oak's trials after earning the final incubator upgrade."),
  xevtrain: ladder([75,100,150], x=>`Own ${x} Pokémon with two stats at 252 EVs.`, standard, [
    {items:{naturemint:1,abilitypill:1}},
    {items:{mastertrainingcandy:1}},
    {items:{competitivetrainingkit:1}},
  ]),
  lsdex: [step(493,"Complete the 493-entry National Pokédex.",{
    research:12000,money:750000,tickets:10,ultra:50,egg:"legendary",items:{competitivetrainingkit:1},
  })],
  lslegend: [step(35,"Catch all 35 legendary and mythical Pokémon.",{
    research:8000,money:500000,tickets:8,ultra:50,egg:"legendary",items:{goldbottlecap:1},
  })],
};

export const extendEndgameChains = chains => chains.map(c => ENDGAME_STEPS[c.id]
  ? {...c,steps:[...c.steps,...ENDGAME_STEPS[c.id]]} : c);
