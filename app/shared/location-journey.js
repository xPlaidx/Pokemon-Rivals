// Presentation order only. Access requirements remain in area-progression.js.
// Every leg ends at the next Gym, then the League; optional return trips stay
// with a sensible leg rather than regrouping places by minimum badge count.
export const JOURNEY_LEGS = {
  kanto: [
    "pallet-town route-1 viridian-city route-22 route-2 forest pewter-gym",
    "route-3 cave route-4 cerulean-city route-24 route-25 cerulean-gym",
    "route-5 route-6 vermilion-city ss-anne route-11 digletts-cave vermilion-gym",
    "route-9 route-10 rock-tunnel route-8 route-7 celadon-city celadon-gym",
    "pokemon-tower route-12 route-13 route-14 route-15 route-16 route-17 route-18 fuchsia-city safari-zone fuchsia-gym",
    "saffron-gym",
    "power-plant route-19 route-20 seafoam-islands cinnabar-island pokemon-mansion cinnabar-gym",
    "route-21 viridian-gym",
    "route-23 victory-road pokemon-league",
    "cerulean-cave",
  ],
  johto: [
    "johto-new-bark-town johto-route-29 johto-route-46 johto-cherrygrove-city johto-route-30 johto-route-31 johto-dark-cave johto-violet-city johto-sprout-tower violet-gym",
    "johto-route-32 johto-ruins-of-alph johto-union-cave johto-route-33 johto-azalea-town johto-slowpoke-well azalea-gym",
    "johto-ilex-forest johto-route-34 johto-goldenrod-city goldenrod-gym",
    "johto-route-35 johto-national-park johto-route-36 johto-route-37 johto-ecruteak-city johto-burned-tower ecruteak-gym",
    "johto-route-38 johto-route-39 johto-olivine-city johto-route-40 johto-route-41 johto-cianwood-city cianwood-gym",
    "johto-whirl-islands olivine-gym",
    "johto-cliff-edge-gate johto-route-47 johto-cliff-cave johto-route-48 johto-safari-zone johto-route-42 johto-mt-mortar johto-mahogany-town johto-route-43 johto-lake-of-rage mahogany-gym",
    "johto-route-44 johto-ice-path johto-blackthorn-city blackthorn-gym",
    "johto-dragons-den johto-bell-tower johto-route-45 johto-route-27 johto-tohjo-falls johto-route-26 johto-victory-road-jk johto-pokemon-league",
    "johto-route-28 johto-mt-silver johto-mt-silver-cave",
  ],
  hoenn: [
    "hoenn-littleroot-town hoenn-route-101 hoenn-oldale-town hoenn-route-103 hoenn-route-102 hoenn-petalburg-city hoenn-route-104 hoenn-petalburg-woods hoenn-rustboro-city rustboro-gym",
    "hoenn-route-116 hoenn-rusturf-tunnel hoenn-route-106 hoenn-dewford-town hoenn-granite-cave dewford-gym",
    "hoenn-route-109 hoenn-slateport-city hoenn-route-110 hoenn-mauville-city hoenn-route-117 mauville-gym",
    "hoenn-route-111 hoenn-route-112 hoenn-fiery-path hoenn-route-113 hoenn-route-114 hoenn-meteor-falls hoenn-route-115 hoenn-jagged-pass hoenn-lavaridge-town lavaridge-gym",
    "hoenn-mirage-tower petalburg-gym",
    "hoenn-route-105 hoenn-route-107 hoenn-route-108 hoenn-abandoned-ship hoenn-new-mauville hoenn-route-118 hoenn-route-119 hoenn-fortree-city hoenn-route-120 fortree-gym",
    "hoenn-route-121 hoenn-safari-zone hoenn-route-122 hoenn-mt-pyre hoenn-route-123 hoenn-lilycove-city hoenn-magma-hideout hoenn-route-124 hoenn-route-125 hoenn-shoal-cave hoenn-mossdeep-city mossdeep-gym",
    "hoenn-route-126 hoenn-sootopolis-city hoenn-cave-of-origin hoenn-route-127 hoenn-route-128 hoenn-seafloor-cavern hoenn-route-129 hoenn-route-130 hoenn-route-131 hoenn-pacifidlog-town hoenn-route-132 hoenn-route-133 hoenn-route-134 hoenn-sky-pillar sootopolis-gym",
    "hoenn-victory-road hoenn-pokemon-league",
    "hoenn-desert-underpass hoenn-artisan-cave hoenn-altering-cave",
  ],
};
export function journeyChapters(areas, region = "kanto") {
  const byId = new Map(areas.map((a) => [a.id, a]));
  const used = new Set();
  const legs = JOURNEY_LEGS[region] || [];
  const chapters = legs.map((line, index) => {
    const ids = line.split(" "),
      list = ids.map((id) => byId.get(id)).filter(Boolean);
    list.forEach((a) => used.add(a.id));
    const destination = index < 9 ? byId.get(ids.at(-1)) : null;
    const previous = index
      ? byId.get(legs[index - 1].split(" ").at(-1))
      : list[0];
    return {
      badges: index,
      areas: list,
      gymId: index < 8 ? ids.at(-1) : null,
      title:
        index === 9
          ? "Champion to post-game"
          : `${previous?.name || "Journey"} → ${destination?.name || "Next milestone"}`,
    };
  });
  // A future location remains visible until its explicit journey placement is added.
  const extra = areas.filter((a) => !used.has(a.id));
  if (extra.length)
    chapters.push({
      badges: 10,
      areas: extra,
      gymId: null,
      title: "More locations",
    });
  return chapters;
}
