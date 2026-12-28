import React, { useEffect, useMemo, useRef, useState } from "react";
import { Icon, Sprite, BadgeIcon, TrainerPic } from "./art";
import { BADGES } from "../shared/trainer-progress.js";
import { DEFAULT_RIVAL_NAME } from "../shared/trainers.js";
import { Appearance, PaletteOptions, TintOptions } from "./interface";
import { SettingSwitch, BattleBorderOptions } from "./game-preferences";
import { celebrate, sound } from "./polish";
import { haptic } from "./haptics";
import { CountUp } from "./premium";

const key = (p) => `rivals.welcome.v1:${p.trainerId || p.name}`;
const read = (p) => {
  try {
    return localStorage.getItem(key(p));
  } catch {
    return null;
  }
};
const write = (p) => {
  try {
    localStorage.setItem(key(p), "1");
  } catch {}
};
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (test, step = 80, limit = 8000) => {
  for (let t = 0; t < limit && !test(); t += step) await sleep(step);
};

const PARADE = ["Pikachu", "Eevee", "Pidgey", "Charmander", "Squirtle", "Bulbasaur"];
const STARTERS = [
  { name: "Bulbasaur", type: "Grass", text: "Steady and sturdy. A friendly, forgiving partner to learn the ropes with." },
  { name: "Charmander", type: "Fire", text: "Fierce and quick. Hits hard, and grows into a powerhouse." },
  { name: "Squirtle", type: "Water", text: "Balanced and tough. A reliable all-rounder for any route." },
];
const RIVAL_PICK = { Bulbasaur: "Charmander", Charmander: "Squirtle", Squirtle: "Bulbasaur" };
// Level cap after earning N badges (the cap rises with each Gym leader beaten).
const CAPS = [14, 21, 24, 29, 43, 43, 47, 50, 63];

function Tips({ items }) {
  return (
    <ul className="welcome-tips">
      {items.map(([icon, text], i) => (
        <li key={text} style={{ "--i": i }}>
          <Icon name={icon} size={22} />
          <span>{text}</span>
        </li>
      ))}
    </ul>
  );
}

// ── Little interactive scenes ────────────────────────────────────────────────
// Each scene hands `bind` a `done()` and a `finish()`: if the player moves on
// without touching the scene, Next plays the example through for them first.
function Parade({ bind }) {
  const [hops, setHops] = useState({});
  const touched = useRef(false);
  const hop = (s) => {
    touched.current = true;
    haptic("light");
    sound("tick");
    setHops((h) => ({ ...h, [s]: (h[s] || 0) + 1 }));
  };
  useEffect(() => {
    bind({
      done: () => touched.current,
      finish: async () => {
        for (const s of PARADE) {
          hop(s);
          await sleep(120);
        }
        await sleep(650);
      },
    });
  }, []);
  return (
    <div className="welcome-parade">
      {PARADE.map((s, i) => (
        <button
          key={s}
          type="button"
          aria-label={s}
          className={`welcome-hopper${hops[s] ? " hop" : ""}`}
          style={{ "--i": i }}
          onClick={() => hop(s)}
          onAnimationEnd={() => setHops((h) => ({ ...h, [s]: 0 }))}
        >
          <Sprite species={s} size={84} />
        </button>
      ))}
    </div>
  );
}

function ThrowScene({ wild, bind }) {
  const [phase, setPhase] = useState("idle"); // idle → throw → shake → caught
  const phaseRef = useRef("idle");
  phaseRef.current = phase;
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  function go() {
    if (phaseRef.current === "caught") {
      setPhase("idle");
      return;
    }
    if (phaseRef.current !== "idle") return;
    phaseRef.current = "throw";
    haptic("medium");
    sound("swoosh");
    setPhase("throw");
    timer.current = setTimeout(() => {
      setPhase("shake");
      phaseRef.current = "shake";
      sound("tick");
      timer.current = setTimeout(() => {
        setPhase("caught");
        phaseRef.current = "caught";
        celebrate("catch");
      }, 1300);
    }, 650);
  }
  useEffect(() => {
    bind({
      done: () => phaseRef.current !== "idle",
      finish: async () => {
        if (phaseRef.current === "idle") go();
        await until(() => phaseRef.current === "caught", 80, 4000);
        await sleep(900);
      },
    });
  }, []);
  return (
    <div className={`welcome-scene is-${phase}`}>
      <div className="welcome-grass" aria-hidden="true" />
      <span className="welcome-wild" aria-hidden="true">
        <Sprite species={wild} size={132} />
      </span>
      <span className="welcome-ball" aria-hidden="true">
        <Icon name="ball" size={40} />
      </span>
      {phase === "caught" && (
        <span className="welcome-gotcha" role="status">
          Gotcha! {wild} was caught!
        </span>
      )}
      <button type="button" className="btn primary welcome-throw" onClick={go}>
        {phase === "idle" ? "Throw a Poké Ball" : phase === "caught" ? "Try again" : "…"}
      </button>
    </div>
  );
}

function BadgeScene({ bind }) {
  const [earned, setEarned] = useState([]);
  const earnedRef = useRef([]);
  earnedRef.current = earned;
  const touched = useRef(false);
  const [last, setLast] = useState(null);
  const count = earned.length;
  const toggle = (b, on) => {
    sound(on === false ? "tick" : "success");
    haptic("medium");
    setLast(b);
    setEarned((list) => {
      const has = list.includes(b.id);
      const next = on === undefined ? !has : on;
      const out = next ? (has ? list : [...list, b.id]) : list.filter((x) => x !== b.id);
      earnedRef.current = out;
      return out;
    });
  };
  useEffect(() => {
    bind({
      done: () => touched.current,
      finish: async () => {
        for (const b of BADGES) {
          if (!earnedRef.current.includes(b.id)) {
            toggle(b, true);
            await sleep(170);
          }
        }
        await sleep(700);
      },
    });
  }, []);
  return (
    <div className="welcome-badges">
      <div className="welcome-badge-grid">
        {BADGES.map((b, i) => {
          const has = earned.includes(b.id);
          return (
            <button
              key={b.id}
              type="button"
              className={`welcome-badge${has ? " earned" : ""}`}
              style={{ "--i": i }}
              aria-pressed={has}
              aria-label={`${b.name}${has ? ", earned" : ", locked"}`}
              onClick={() => {
                touched.current = true;
                toggle(b);
              }}
            >
              <BadgeIcon id={b.id} earned={has} size={58} />
            </button>
          );
        })}
      </div>
      <p className="welcome-badge-note" role="status">
        {last ? `${last.leader} · ${last.name}` : "Tap a badge to earn it"}
      </p>
      <div className="welcome-cap">
        <span>Level cap</span>
        <strong key={count} className="welcome-cap-number">
          {CAPS[count]}
        </strong>
        <span>{count}/8 badges</span>
      </div>
    </div>
  );
}

function IdleScene({ team, bind }) {
  const [state, setState] = useState("idle"); // idle → running → done
  const stateRef = useRef("idle");
  stateRef.current = state;
  const fast = useRef(false);
  const [n, setN] = useState(0);
  const [found, setFound] = useState([]);
  const pool = ["Pidgey", "Rattata", "Caterpie", "Pikachu", "Eevee", "Clefairy"];
  useEffect(() => {
    if (state !== "running") return;
    const id = setInterval(() => {
      setN((v) => {
        const next = v + 1;
        if (next % 5 === 0) setFound((f) => [...f, pool[(next / 5 - 1) % pool.length]]);
        if (next >= 24) {
          clearInterval(id);
          stateRef.current = "done";
          setState("done");
          celebrate("major");
        } else if (next % 6 === 0) sound("tick");
        return next;
      });
    }, fast.current ? 55 : 140);
    return () => clearInterval(id);
  }, [state]);
  const start = () => {
    haptic("medium");
    setN(0);
    setFound([]);
    stateRef.current = "running";
    setState("running");
  };
  useEffect(() => {
    bind({
      done: () => stateRef.current !== "idle",
      finish: async () => {
        if (stateRef.current === "idle") {
          fast.current = true;
          start();
        }
        await until(() => stateRef.current === "done", 80, 9000);
        await sleep(900);
      },
    });
  }, []);
  return (
    <div className={`welcome-idle is-${state}`}>
      <div className="welcome-idle-head">
        <span className="welcome-idle-team" aria-hidden="true">
          {team.slice(0, 3).map((s, i) => (
            <Sprite key={i} species={s} size={64} />
          ))}
        </span>
        <span className="welcome-ticket">
          <Icon name="ticket" size={20} /> {state === "idle" ? 7 : 6} / 10
        </span>
      </div>
      <div className="welcome-pips" aria-hidden="true">
        {Array.from({ length: 24 }, (_, i) => (
          <i key={i} className={i < n ? "on" : ""} />
        ))}
      </div>
      <p className="welcome-idle-count" role="status">
        {state === "idle"
          ? "4 hours (less on a bike) · 1 ticket"
          : state === "running"
            ? `Exploring… ${n} / 24`
            : "Expedition complete! Here's what your team found."}
      </p>
      <div className="welcome-found">
        {found.map((s, i) => (
          <span key={i} style={{ "--i": i }}>
            <Sprite species={s} size={56} />
          </span>
        ))}
      </div>
      <button type="button" className="btn primary" disabled={state === "running"} onClick={() => { fast.current = false; start(); }}>
        {state === "idle" ? "Send the team out" : state === "running" ? "Away…" : "Go again"}
      </button>
    </div>
  );
}

function ResearchScene({ bind }) {
  const GOALS = [
    ["Catch a wild Pokémon", 15],
    ["Defeat 3 wild Pokémon", 15],
    ["Explore somewhere new", 20],
  ];
  const [done, setDone] = useState([]);
  const doneRef = useRef([]);
  doneRef.current = done;
  const touched = useRef(false);
  const total = done.reduce((n, i) => n + GOALS[i][1], 0);
  const complete = (i) => {
    if (doneRef.current.includes(i)) return;
    haptic("medium");
    sound("success");
    const next = [...doneRef.current, i];
    doneRef.current = next;
    setDone(next);
    if (next.length === GOALS.length) celebrate("major");
  };
  useEffect(() => {
    bind({
      done: () => touched.current,
      finish: async () => {
        for (let i = 0; i < GOALS.length; i++) {
          complete(i);
          await sleep(320);
        }
        await sleep(700);
      },
    });
  }, []);
  return (
    <div className="welcome-research">
      {GOALS.map(([title, pts], i) => {
        const has = done.includes(i);
        return (
          <button
            key={title}
            type="button"
            className={`welcome-goal${has ? " done" : ""}`}
            aria-pressed={has}
            onClick={() => {
              touched.current = true;
              complete(i);
            }}
          >
            <span className="welcome-goal-check" aria-hidden="true">
              <Icon name="check" size={18} />
            </span>
            <span className="welcome-goal-text">
              <strong>{title}</strong>
              <i className="welcome-goal-bar">
                <b />
              </i>
            </span>
            <small>+{pts}</small>
          </button>
        );
      })}
      <p className="welcome-points-total" role="status">
        Research points:{" "}
        <strong>
          <CountUp value={total} duration={500} />
        </strong>
      </p>
    </div>
  );
}

function StyleStep({ prefs, partner }) {
  return (
    <div className="welcome-style">
      <Appearance mode={prefs.appearance} onChange={prefs.setAppearance} />
      <PaletteOptions value={prefs.palette} onChange={prefs.setPalette} />
      <TintOptions value={prefs.tint} onChange={prefs.setTint} />
      <BattleBorderOptions />
      <section className="panel welcome-toggles">
        {[
          ["Interface sounds", "Soft taps and reward chimes", prefs.uiSounds, prefs.setUiSounds],
          ["Battle audio", "Cries and move effects", prefs.sound, prefs.setSound],
        ].map(([label, hint, value, set]) => (
          <div className="welcome-toggle" key={label}>
            <span>
              <strong>{label}</strong>
              <small>{hint}</small>
            </span>
            <SettingSwitch hideLabel label={label} checked={!!value} onChange={set} />
          </div>
        ))}
        <div className="welcome-toggle">
          <span className="welcome-island">
            <Sprite species={partner} size={40} />
            <span>
              <strong>Dynamic Island Pokémon</strong>
              <small>{partner} stays with you on the Dynamic Island</small>
            </span>
          </span>
          <SettingSwitch hideLabel label="Dynamic Island Pokémon" checked={!!prefs.islandPet} onChange={prefs.setIslandPet} />
        </div>
        <div className="welcome-toggle">
          <span>
            <strong>Haptics</strong>
            <small>Taps you can feel</small>
          </span>
          <div className="segmented welcome-haptics" role="group" aria-label="Haptic strength">
            {["off", "light", "medium", "strong"].map((v) => (
              <button
                key={v}
                type="button"
                className={prefs.haptic === v ? "active" : ""}
                aria-pressed={prefs.haptic === v}
                onClick={() => {
                  prefs.setHaptic(v);
                  if (v !== "off") setTimeout(() => haptic("medium"), 20);
                }}
              >
                {cap(v)}
              </button>
            ))}
          </div>
        </div>
      </section>
      <p className="muted welcome-style-note">You can change all of this later in Settings.</p>
    </div>
  );
}

// First-run welcome tour. `onClose` fires on finish or skip; the caller shows
// it again from Settings when `forceOpen` is set. New games pick their partner
// and name their rival here, and can set up the look and feel of the app.
export default function Welcome({
  p,
  ready,
  forceOpen,
  established,
  onClose,
  prefs,
  onChooseStarter,
  onNameRival,
}) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [steps, setSteps] = useState([]);
  const [pick, setPick] = useState("Bulbasaur");
  const [rival, setRival] = useState(DEFAULT_RIVAL_NAME);
  const [saving, setSaving] = useState(false);
  // After skipping the tour, choosing the partner and naming the rival is still required.
  const [forced, setForced] = useState(false);
  // The partner is only saved when the tour finishes, so it can be changed until then (go Back and tap another).
  const [partnerChosen, setPartnerChosen] = useState(false);
  const demo = useRef(null);
  const box = useRef();
  const wild = useMemo(
    () => ["Pidgey", "Rattata", "Pikachu", "Eevee"][Math.floor(Math.random() * 4)],
    [open],
  );
  const needsSetup = !!(p?.starterPending || p?.rivalPending);
  function begin(force = false) {
    const pending = !!p?.starterPending;
    setForced(force);
    setSteps(
      force
        ? [...(pending ? ["partner"] : []), "rival"]
        : ["hello", ...(pending ? ["partner"] : []), "rival", "explore", "badges", "idle", "research", "style", "ready"],
    );
    // When setup is required the player makes a real choice: nothing is preselected.
    setPartnerChosen(false);
    setPick(force && pending ? null : cap(p?.starter) || "Bulbasaur");
    // Blue is filled in already; tapping the field selects it so typing replaces it.
    setRival(p?.rivalName || DEFAULT_RIVAL_NAME);
    setStep(0);
    setOpen(true);
  }
  useEffect(() => {
    if (!p) return;
    if (forceOpen) {
      begin();
      return;
    }
    if (!ready || open) return;
    const incomplete = !!(p.starterPending || p.rivalPending);
    if (read(p) && !incomplete) return;
    // Players who already have progress don't need the tour.
    if (established && !incomplete) {
      write(p);
      return;
    }
    // A tour that was skipped (or interrupted) before setup finished comes back as the required steps only.
    begin(read(p));
  }, [p?.trainerId, p?.name, ready, established, forceOpen, p?.starterPending, p?.rivalPending]);
  async function saveRival() {
    const name = rival.replace(/\s+/g, " ").trim() || DEFAULT_RIVAL_NAME;
    if (p?.rivalPending || name !== (p?.rivalName || DEFAULT_RIVAL_NAME)) await onNameRival?.(name);
  }
  async function finish() {
    // Save the chosen partner now (nothing was locked in while the player could still change their mind).
    if (p?.starterPending && onChooseStarter) {
      if (!pick) return;
      setSaving(true);
      try {
        await onChooseStarter(pick);
      } catch {
        setSaving(false);
        return;
      }
      setSaving(false);
    }
    if (p) write(p);
    setOpen(false);
    onClose?.();
  }
  // Skip / Escape: the tour can be skipped, but not the partner and rival.
  function close() {
    const needPartner = !!p?.starterPending && !partnerChosen,
      needRival = !!p?.rivalPending;
    if (!needPartner && !needRival) return finish();
    if (forced) return;
    setForced(true);
    setSteps([...(needPartner ? ["partner"] : []), ...(needRival ? ["rival"] : [])]);
    setPick(needPartner ? null : pick);
    setRival(needRival ? "" : rival);
    demo.current = null;
    setStep(0);
  }
  const id = steps[step];
  const last = step === steps.length - 1;
  async function next() {
    setSaving(true);
    try {
      // Moving on without trying the example? Play it through first.
      if (demo.current && !demo.current.done()) await demo.current.finish();
      if (id === "partner" && p?.starterPending) {
        if (!pick) {
          setSaving(false);
          return;
        }
        setPartnerChosen(true);
      }
      if (id === "rival") await saveRival();
    } catch {
      setSaving(false);
      return;
    }
    setSaving(false);
    if (last) {
      // Normal tour: if the rival was skipped past, ask for it now. Forced steps are the ones being asked for.
      if (!forced && p?.rivalPending) close();
      else finish();
    } else goto(step + 1);
  }
  function goto(n) {
    demo.current = null; // the next scene binds its own example
    setStep(n);
  }
  useEffect(() => {
    if (!open) return;
    const prior = document.activeElement;
    const keys = (e) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", keys);
    return () => {
      document.removeEventListener("keydown", keys);
      if (prior?.isConnected) prior.focus();
    };
  }, [open, pick, p?.starterPending, p?.rivalPending, forced, needsSetup]);
  useEffect(() => {
    if (open && id === "ready") celebrate("major");
  }, [id, open]);
  if (!open || !id) return null;
  const bind = (api) => {
    demo.current = api;
  };
  const partner = p?.starterPending ? pick || cap(p?.starter) || "Bulbasaur" : p?.party?.[0]?.species || pick;
  const team = [partner, "Pidgey", "Rattata"];
  const rivalPartner = RIVAL_PICK[partner] || "Charmander";
  const rivalShown = rival.replace(/\s+/g, " ").trim() || DEFAULT_RIVAL_NAME;
  const COPY = {
    hello: ["Welcome to Pokémon Rivals", "Your Kanto adventure starts here.", "Tap the Pokémon to say hello!"],
    partner: ["Choose your partner", "Every trainer begins with one.", null],
    rival: ["Name your rival", "Every trainer needs someone to beat.", null],
    explore: ["Explore & catch", "Wild encounters are free.", null],
    badges: ["Badges & level caps", "Gyms open the map and raise your limits.", "Tap the badges to earn them!"],
    idle: ["Idle expeditions", "Progress while you're away.", null],
    research: ["Research & the Journal", "Goals that always pay.", "Tap a goal to complete it."],
    style: ["Make it yours", "Set up the look and feel.", null],
    ready: ["You're all set, Trainer!", `${partner} is ready to go.`, null],
  }[id];
  const FORCED_LEAD = {
    partner: "Tap the Pokémon you want by your side.",
    rival: "Give your rival a name to head out.",
  };
  const TIPS = {
    hello: [["ball", "Catch and train Pokémon"], ["battle", "Beat Gym leaders"], ["explore", "Explore all of Kanto"]],
    explore: [["ball", "10 free Poké Balls every day"], ["gift", "More from trainer wins"], ["research", "Buy more with research points"]],
    badges: [["shield", "Each badge opens new places"], ["battle", "Caps rise with every leader"], ["spark", "8 badges, then the Elite Four"]],
    idle: [["ticket", "2 to 5 tickets a day, storage from 10 to 25 with Oak's help"], ["explore", "4 hours, less on a bike"], ["bag", "Earn extra tickets from rewards"]],
    research: [["journal", "Daily and weekly goals"], ["gift", "Rewards are never limited"], ["research", "Spend points at Oak's Lab"]],
  }[id];
  return (
    <div
      className="welcome-splash"
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to Pokémon Rivals"
      ref={box}
    >
      <div className="welcome-topbar">
        <div className="welcome-progress" role="progressbar" aria-label="Tour progress" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={step + 1}>
          <i style={{ width: `${((step + 1) / steps.length) * 100}%` }} />
        </div>
        <small className="welcome-count">{step + 1} / {steps.length}</small>
        {!forced && (
          <button className="welcome-skip" onClick={close}>
            {last ? "Close" : "Skip"}
          </button>
        )}
      </div>
      <div className="welcome-slide" key={id}>
        <div className="welcome-head">
          {id === "hello" && (
            <span className="welcome-emblem" aria-hidden="true">
              <Icon name="ball" size={58} />
            </span>
          )}
          <h2>{COPY[0]}</h2>
          <p className="welcome-lead">{forced ? FORCED_LEAD[id] || COPY[1] : COPY[1]}</p>
          {forced && (
            <p className="welcome-required" role="status">
              {steps.length > 1 ? "Two quick things before you start: choose your partner and name your rival." : "One quick thing before you start: name your rival."}
            </p>
          )}
        </div>
        <div className="welcome-stage">
          {id === "hello" && <Parade bind={bind} />}
          {id === "partner" && (
            <>
              {p?.starterPending ? (
                <div className="welcome-starters" role="radiogroup" aria-label="Choose your partner">
                  {STARTERS.map((s, i) => (
                    <button
                      key={s.name}
                      type="button"
                      role="radio"
                      aria-checked={pick === s.name}
                      data-starter={s.name.toLowerCase()}
                      className={`starter${pick === s.name ? " selected" : ""}`}
                      style={{ "--i": i }}
                      onClick={() => {
                        haptic("medium");
                        sound("tick");
                        setPick(s.name);
                        setPartnerChosen(true);
                      }}
                    >
                      <Sprite species={s.name} size={104} />
                      <span>{s.name}</span>
                      <small>{s.type}</small>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="welcome-starters single">
                  <span className="starter selected" data-starter={String(p?.starter || "")}>
                    <Sprite species={partner} size={120} />
                    <span>{partner}</span>
                  </span>
                </div>
              )}
              <p className="welcome-starter-text" role="status" key={pick}>
                {STARTERS.find((s) => s.name === pick)?.text}
              </p>
            </>
          )}
          {id === "rival" && (
            <div className="welcome-rival">
              <span className="welcome-rival-pic">
                <TrainerPic pic="rival_early" size={150} />
              </span>
              <p className="welcome-rival-bubble" key={rivalShown}>
                “I'm {rivalShown}! I'll beat you to every badge!”
              </p>
              <label className="welcome-rival-field">
                Rival's name
                <input
                  value={rival}
                  maxLength={12}
                  placeholder={DEFAULT_RIVAL_NAME}
                  onChange={(e) => setRival(e.target.value)}
                  onFocus={(e) => e.target.select()}
                  autoComplete="off"
                  autoCapitalize="words"
                />
              </label>
              <p className="muted welcome-rival-note">
                {rivalShown} will pick {rivalPartner}, the partner that counters {partner}.
              </p>
            </div>
          )}
          {id === "explore" && <ThrowScene wild={wild} bind={bind} />}
          {id === "badges" && <BadgeScene bind={bind} />}
          {id === "idle" && <IdleScene team={team} bind={bind} />}
          {id === "research" && <ResearchScene bind={bind} />}
          {id === "style" && prefs && <StyleStep prefs={prefs} partner={partner} />}
          {id === "ready" && (
            <div className="welcome-ready">
              <div className="welcome-finale" aria-hidden="true">
                <span className="welcome-sparkle s1" />
                <span className="welcome-sparkle s2" />
                <span className="welcome-sparkle s3" />
                <Sprite species={partner} size={150} shiny={!!p?.party?.[0]?.shiny} />
              </div>
              <ul className="welcome-summary">
                <li>
                  <Icon name="collection" size={18} /> Partner <strong>{partner}</strong>
                </li>
                <li>
                  <Icon name="battle" size={18} /> Rival <strong>{p?.rivalName || rivalShown}</strong>
                </li>
                <li>
                  <Icon name="ticket" size={18} /> Tickets <strong>7</strong>
                </li>
                <li>
                  <Icon name="ball" size={18} /> Poké Balls <strong>10</strong>
                </li>
              </ul>
            </div>
          )}
        </div>
        {TIPS && <Tips items={TIPS} />}
        {COPY[2] && <p className="welcome-lead-text">{COPY[2]}</p>}
      </div>
      <div className="welcome-footer">
        <div className="welcome-dots" role="tablist" aria-label="Welcome steps">
          {steps.map((s, i) => (
            <button
              key={s}
              role="tab"
              aria-selected={i === step}
              aria-label={`Step ${i + 1} of ${steps.length}`}
              className={i === step ? "active" : ""}
              disabled={saving}
              onClick={() => goto(i)}
            />
          ))}
        </div>
        <div className="welcome-nav">
          {step > 0 && (
            <button className="btn secondary" disabled={saving} onClick={() => goto(step - 1)}>
              Back
            </button>
          )}
          <button
            className="btn primary"
            disabled={saving || (forced && ((id === "partner" && !pick) || (id === "rival" && !rival.trim())))}
            onClick={next}
          >
            {forced && id === "partner" && !pick
              ? "Pick a partner"
              : forced && id === "rival"
                ? rival.trim()
                  ? `Name ${rivalShown} and start`
                  : "Type a name"
                : last
                  ? "Start playing"
                  : id === "partner"
                    ? `Choose ${pick}`
                    : id === "rival"
                      ? `Name ${rivalShown}`
                      : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}
