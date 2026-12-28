// Approved 2027 calendar and reward matrix. Never mutate a published season.
export const SEASONS = [
  {
    "n": 1,
    "month": "January",
    "dates": "Jan 1–31",
    "title": "Opening Bell",
    "format": "Battle Tower · Singles",
    "rule": "Three eligible Pokémon; standard Lv. 50 Tower rules. No extra restrictions.",
    "goals": [
      "Reach a 7-win ranked streak.",
      "Reach a 14-win ranked streak.",
      "Reach a 28-win ranked streak.",
      "Beyond the Tower: win 7 ordinary Frontier battles outside the Tower."
    ],
    "flavor": "A clean baseline season. Discover the rotating opponents and establish personal records without changing a team.",
    "seal": "Gold · opening tower",
    "rewards": [
      {
        "bp": 35,
        "items": [
          [
            "rarecandy",
            25
          ]
        ]
      },
      {
        "bp": 65,
        "items": [
          [
            "bottlecap",
            2
          ]
        ]
      },
      {
        "bp": 150,
        "items": [
          [
            "goldbottlecap",
            1
          ]
        ]
      },
      {
        "bp": 50,
        "items": [
          [
            "ticket",
            5
          ]
        ]
      }
    ],
    "id": "2027-01",
    "start": "2027-01-01",
    "end": "2027-02-01",
    "facility": "tower",
    "battleFormat": "singles",
    "targets": [
      7,
      14,
      28,
      7
    ]
  },
  {
    "n": 2,
    "month": "February",
    "dates": "Feb 1–28",
    "title": "Double Trouble",
    "format": "Battle Tower · Doubles",
    "rule": "Four eligible Pokémon; first two lead together. Normal partner-aware Gen IV rules, including spread damage.",
    "goals": [
      "Reach a 7-win ranked streak.",
      "Reach a 14-win ranked streak.",
      "Reach a 28-win ranked streak.",
      "Partner Practice: win 7 ordinary Doubles battles outside the Tower."
    ],
    "flavor": "Reward synergy: Fake Out, redirection, weather, support moves and positioning. The expanded 42-team opponent rotation makes this season particularly varied.",
    "seal": "Violet · paired battlers",
    "rewards": [
      {
        "bp": 35,
        "items": [
          [
            "family",
            20
          ]
        ]
      },
      {
        "bp": 65,
        "items": [
          [
            "abilitypill",
            1
          ]
        ]
      },
      {
        "bp": 150,
        "items": [
          [
            "goldbottlecap",
            1
          ]
        ]
      },
      {
        "bp": 50,
        "items": [
          [
            "naturemint",
            1
          ]
        ]
      }
    ],
    "id": "2027-02",
    "start": "2027-02-01",
    "end": "2027-03-01",
    "facility": "tower",
    "battleFormat": "doubles",
    "targets": [
      7,
      14,
      28,
      7
    ]
  },
  {
    "n": 3,
    "month": "March",
    "dates": "Mar 1–31",
    "title": "Rental Rally",
    "format": "Battle Factory · Singles",
    "rule": "Pick three from six supplied Lv. 50 rentals; no owned team or builds required. Existing swap rules and difficulty.",
    "goals": [
      "Reach a 7-win ranked streak.",
      "Reach a 14-win ranked streak.",
      "Reach a 28-win ranked streak.",
      "Smart Swapper: complete 3 legal rental swaps after wins, ranked or ordinary Factory."
    ],
    "flavor": "Knowledge and adaptation matter more than collection strength. Daily seeded rental offers give each player comparable options.",
    "seal": "Teal · factory gear",
    "rewards": [
      {
        "bp": 35,
        "items": [
          [
            "rarecandy",
            25
          ]
        ]
      },
      {
        "bp": 65,
        "items": [
          [
            "naturemint",
            1
          ]
        ]
      },
      {
        "bp": 150,
        "items": [
          [
            "bottlecap",
            3
          ]
        ]
      },
      {
        "bp": 50,
        "items": [
          [
            "ticket",
            5
          ]
        ]
      }
    ],
    "id": "2027-03",
    "start": "2027-03-01",
    "end": "2027-04-01",
    "facility": "factory",
    "battleFormat": "singles",
    "targets": [
      7,
      14,
      28,
      3
    ]
  },
  {
    "n": 4,
    "month": "April",
    "dates": "Apr 1–30",
    "title": "One Type",
    "format": "Battle Tower · Singles",
    "rule": "Choose one of the 17 Gen IV battle types. All three Pokémon must share that type; dual-types qualify. Type is locked for the run. Only your team is monotype; opponents retain their normal varied teams. Count the side goal using one qualifying type, not combined totals across types.",
    "goals": [
      "Reach a 7-win ranked streak.",
      "Reach a 14-win ranked streak.",
      "Reach a 28-win ranked streak.",
      "Type Specialist: win 7 ordinary Hall fights with Pokémon sharing one type selected in a ranked attempt."
    ],
    "flavor": "Build around an identity. Each new ranked attempt may choose another type; the overall board ranks best streak regardless of type.",
    "seal": "Green · elemental crest",
    "rewards": [
      {
        "bp": 35,
        "items": [
          [
            "family",
            25
          ]
        ]
      },
      {
        "bp": 65,
        "items": [
          [
            "abilitypill",
            1
          ]
        ]
      },
      {
        "bp": 150,
        "items": [
          [
            "goldbottlecap",
            1
          ]
        ]
      },
      {
        "bp": 50,
        "items": [
          [
            "family",
            25
          ]
        ]
      }
    ],
    "id": "2027-04",
    "start": "2027-04-01",
    "end": "2027-05-01",
    "facility": "tower",
    "battleFormat": "singles",
    "targets": [
      7,
      14,
      28,
      7
    ]
  },
  {
    "n": 5,
    "month": "May",
    "dates": "May 1–31",
    "title": "Castle Guard",
    "format": "Battle Castle · Doubles",
    "rule": "Four Pokémon; HP and PP persist across battles. Use the standard Castle Points services, no extra starting advantages.",
    "goals": [
      "Reach a 7-win ranked streak.",
      "Reach a 14-win ranked streak.",
      "Reach a 28-win ranked streak.",
      "Guard Duty: win 7 ordinary Battle Castle Singles fights."
    ],
    "flavor": "Make smart healing, scouting and item-loan decisions; protecting a teammate matters. Darach remains at the usual thresholds.",
    "seal": "Copper · castle gate",
    "rewards": [
      {
        "bp": 35,
        "items": [
          [
            "bottlecap",
            1
          ]
        ]
      },
      {
        "bp": 65,
        "items": [
          [
            "rarecandy",
            30
          ]
        ]
      },
      {
        "bp": 150,
        "items": [
          [
            "naturemint",
            1
          ],
          [
            "abilitypill",
            1
          ]
        ]
      },
      {
        "bp": 50,
        "items": [
          [
            "ticket",
            5
          ]
        ]
      }
    ],
    "id": "2027-05",
    "start": "2027-05-01",
    "end": "2027-06-01",
    "facility": "castle",
    "battleFormat": "doubles",
    "targets": [
      7,
      14,
      28,
      7
    ]
  },
  {
    "n": 6,
    "month": "June",
    "dates": "Jun 1–30",
    "title": "Weather Wars",
    "format": "Battle Arcade · Doubles",
    "rule": "Four Pokémon; at least one equipped move (Rain Dance, Sunny Day, Sandstorm or Hail) or active ability sets weather. The Arcade board still determines opening conditions.",
    "goals": [
      "Reach a 7-win ranked streak.",
      "Reach a 14-win ranked streak.",
      "Reach a 28-win ranked streak.",
      "Storm Chaser: win Arcade battles under 3 distinct non-neutral opening weather tiles."
    ],
    "flavor": "Build flexible weather teams instead of relying on one perfect board. All existing movement/Reduce Motion options remain.",
    "seal": "Ice blue · weather glyph",
    "rewards": [
      {
        "bp": 35,
        "items": [
          [
            "family",
            20
          ]
        ]
      },
      {
        "bp": 65,
        "items": [
          [
            "naturemint",
            1
          ]
        ]
      },
      {
        "bp": 150,
        "items": [
          [
            "goldbottlecap",
            1
          ]
        ]
      },
      {
        "bp": 50,
        "items": [
          [
            "abilitypill",
            1
          ]
        ]
      }
    ],
    "id": "2027-06",
    "start": "2027-06-01",
    "end": "2027-07-01",
    "facility": "arcade",
    "battleFormat": "doubles",
    "targets": [
      7,
      14,
      28,
      3
    ]
  },
  {
    "n": 7,
    "month": "July",
    "dates": "Jul 1–31",
    "title": "Hall of Types",
    "format": "Battle Hall · Singles",
    "rule": "One eligible Pokémon. Normal Hall opponent type selection, rank progression and Argenta encounters.",
    "goals": [
      "Reach a 10-win ranked streak.",
      "Reach a 20-win ranked streak.",
      "Reach a 40-win ranked streak.",
      "Type Explorer: win 10 ordinary Hall fights against at least 3 selected opponent types."
    ],
    "flavor": "A specialist month where creative coverage and choosing the right opponent type matter. Ranked Hall opponent-type ranks start fresh with each ranked run; lifetime ranks are retained and are not overwritten by ranked scratch state.",
    "seal": "Lavender · Hall crest",
    "rewards": [
      {
        "bp": 35,
        "items": [
          [
            "rarecandy",
            25
          ]
        ]
      },
      {
        "bp": 65,
        "items": [
          [
            "bottlecap",
            2
          ]
        ]
      },
      {
        "bp": 150,
        "items": [
          [
            "goldbottlecap",
            1
          ]
        ]
      },
      {
        "bp": 50,
        "items": [
          [
            "ticket",
            5
          ]
        ]
      }
    ],
    "id": "2027-07",
    "start": "2027-07-01",
    "end": "2027-08-01",
    "facility": "hall",
    "battleFormat": "singles",
    "targets": [
      10,
      20,
      40,
      10
    ]
  },
  {
    "n": 8,
    "month": "August",
    "dates": "Aug 1–31",
    "title": "Kanto Classics",
    "format": "Battle Tower · Singles",
    "rule": "All three species were introduced in Gen I (National Dex 001–151). Gen IV moves, abilities and items still apply.",
    "goals": [
      "Reach a 7-win ranked streak.",
      "Reach a 14-win ranked streak.",
      "Reach a 28-win ranked streak.",
      "Kanto Partners: win 7 ordinary Tower Doubles fights with four eligible Gen I Pokémon."
    ],
    "flavor": "Classic familiar picks, not a Gen I mechanics rollback. Cross-generation evolutions fall in their actual introduction generation.",
    "seal": "Orange · Kanto crest",
    "rewards": [
      {
        "bp": 35,
        "items": [
          [
            "family",
            25
          ]
        ]
      },
      {
        "bp": 65,
        "items": [
          [
            "naturemint",
            1
          ]
        ]
      },
      {
        "bp": 150,
        "items": [
          [
            "goldbottlecap",
            1
          ]
        ]
      },
      {
        "bp": 50,
        "items": [
          [
            "rarecandy",
            25
          ]
        ]
      }
    ],
    "id": "2027-08",
    "start": "2027-08-01",
    "end": "2027-09-01",
    "facility": "tower",
    "battleFormat": "singles",
    "targets": [
      7,
      14,
      28,
      7
    ]
  },
  {
    "n": 9,
    "month": "September",
    "dates": "Sep 1–30",
    "title": "Johto Journey",
    "format": "Battle Tower · Doubles",
    "rule": "All four species were introduced in Gen II (152–251); Gen IV legality and normal item/species clauses.",
    "goals": [
      "Reach a 7-win ranked streak.",
      "Reach a 14-win ranked streak.",
      "Reach a 28-win ranked streak.",
      "Johto Solo: win 7 ordinary Tower Singles fights using three eligible Gen II Pokémon."
    ],
    "flavor": "A month for Johto's durable supports and powerful partner combinations.",
    "seal": "Amber · Johto crest",
    "rewards": [
      {
        "bp": 35,
        "items": [
          [
            "bottlecap",
            1
          ]
        ]
      },
      {
        "bp": 65,
        "items": [
          [
            "abilitypill",
            1
          ]
        ]
      },
      {
        "bp": 150,
        "items": [
          [
            "naturemint",
            1
          ],
          [
            "bottlecap",
            2
          ]
        ]
      },
      {
        "bp": 50,
        "items": [
          [
            "ticket",
            5
          ]
        ]
      }
    ],
    "id": "2027-09",
    "start": "2027-09-01",
    "end": "2027-10-01",
    "facility": "tower",
    "battleFormat": "doubles",
    "targets": [
      7,
      14,
      28,
      7
    ]
  },
  {
    "n": 10,
    "month": "October",
    "dates": "Oct 1–31",
    "title": "Hoenn Homecoming",
    "format": "Battle Tower · Singles",
    "rule": "All three species were introduced in Gen III (252–386); standard Gen IV battle rules.",
    "goals": [
      "Reach a 7-win ranked streak.",
      "Reach a 14-win ranked streak.",
      "Reach a 28-win ranked streak.",
      "Hoenn Pairs: win 7 ordinary Tower Doubles fights using four eligible Gen III Pokémon."
    ],
    "flavor": "Emerald-inspired favorites and the original Frontier spirit, with the full legal Gen IV moveset.",
    "seal": "Sea green · Hoenn crest",
    "rewards": [
      {
        "bp": 35,
        "items": [
          [
            "rarecandy",
            25
          ]
        ]
      },
      {
        "bp": 65,
        "items": [
          [
            "bottlecap",
            2
          ]
        ]
      },
      {
        "bp": 150,
        "items": [
          [
            "goldbottlecap",
            1
          ]
        ]
      },
      {
        "bp": 50,
        "items": [
          [
            "naturemint",
            1
          ]
        ]
      }
    ],
    "id": "2027-10",
    "start": "2027-10-01",
    "end": "2027-11-01",
    "facility": "tower",
    "battleFormat": "singles",
    "targets": [
      7,
      14,
      28,
      7
    ]
  },
  {
    "n": 11,
    "month": "November",
    "dates": "Nov 1–30",
    "title": "Sinnoh Showdown",
    "format": "Battle Tower · Doubles",
    "rule": "All four species were introduced in Gen IV (387–493); forms inherit their base species generation.",
    "goals": [
      "Reach a 7-win ranked streak.",
      "Reach a 14-win ranked streak.",
      "Reach a 28-win ranked streak.",
      "Sinnoh Expedition: win 7 ordinary Castle or Arcade Doubles fights with four eligible Gen IV Pokémon."
    ],
    "flavor": "The newest Rivals generation takes center stage. Cross-gen final evolutions such as Togekiss and Electivire qualify as Gen IV.",
    "seal": "Silver blue · Sinnoh crest",
    "rewards": [
      {
        "bp": 35,
        "items": [
          [
            "family",
            25
          ]
        ]
      },
      {
        "bp": 65,
        "items": [
          [
            "naturemint",
            1
          ]
        ]
      },
      {
        "bp": 150,
        "items": [
          [
            "goldbottlecap",
            1
          ]
        ]
      },
      {
        "bp": 50,
        "items": [
          [
            "abilitypill",
            1
          ]
        ]
      }
    ],
    "id": "2027-11",
    "start": "2027-11-01",
    "end": "2027-12-01",
    "facility": "tower",
    "battleFormat": "doubles",
    "targets": [
      7,
      14,
      28,
      7
    ]
  },
  {
    "n": 12,
    "month": "December",
    "dates": "Dec 1–31",
    "title": "Masters Circuit",
    "format": "Battle Tower · Doubles",
    "rule": "Exactly one eligible species introduced in each of Generations I, II, III and IV. Standard four-Pokémon roster.",
    "goals": [
      "Reach a 7-win ranked streak.",
      "Reach a 14-win ranked streak.",
      "Reach a 28-win ranked streak.",
      "Frontier Tour: win at least one round in 3 different ordinary Frontier facilities (7 wins; Hall 10)."
    ],
    "flavor": "The finale rewards a complete collection and cross-generation synergy. Annual standing and all 12 season results become permanent at the cutoff.",
    "seal": "Gold · master crown",
    "rewards": [
      {
        "bp": 35,
        "items": [
          [
            "rarecandy",
            30
          ]
        ]
      },
      {
        "bp": 65,
        "items": [
          [
            "goldbottlecap",
            1
          ]
        ]
      },
      {
        "bp": 150,
        "items": [
          [
            "mastertrainingcandy",
            1
          ]
        ]
      },
      {
        "bp": 50,
        "items": [
          [
            "ticket",
            5
          ]
        ]
      }
    ],
    "id": "2027-12",
    "start": "2027-12-01",
    "end": "2028-01-01",
    "facility": "tower",
    "battleFormat": "doubles",
    "targets": [
      7,
      14,
      28,
      3
    ]
  }
];
