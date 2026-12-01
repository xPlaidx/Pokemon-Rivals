import React from "react";
import { Icon, TrainerPic } from "./art";

// Shared result card for the Battle Tower, Battle Factory and Battle Hall.
// Reading order: what happened, what you earned, where you are, then the buttons.
export default function FrontierResultCard({
  label, lost, title, subtitle, trainer,
  bp, total, moneyNote, progress, streak, best, newBest,
  notes = [], footnote, children, onNext, nextLabel = "Next battle", onDone, busy,
}) {
  return (
    <section className={`panel battle-rewards-card frontier-result${lost ? " is-lost" : ""}`} aria-label={label}>
      <header className="frontier-result-hero">
        {trainer?.pic ? <TrainerPic pic={trainer.pic} size={64} className="rewards-trainer-pic" /> : <span className="rewards-badge"><Icon name={lost ? "close" : "check"} size={24} /></span>}
        <div>
          <h3>{title}</h3>
          <p>{subtitle}</p>
        </div>
      </header>
      {!lost && (
        <>
          {(bp > 0 || moneyNote) && (
            <div className="frontier-result-reward" data-testid="frontier-reward">
              <strong className="frontier-result-bp">{bp > 0 ? `+${bp}` : moneyNote.amount}</strong>
              <div className="frontier-result-reward-text">
              <span className="frontier-result-bp-unit">{bp > 0 ? `Battle Point${bp === 1 ? "" : "s"}` : "Poké Dollars"}</span>
              {bp > 0 && Number.isFinite(total) && <span className="frontier-result-total">Total {total.toLocaleString()} BP</span>}
              {moneyNote && bp > 0 && <span className="frontier-result-total">+{moneyNote.amount}</span>}
              {moneyNote && bp <= 0 && <span className="frontier-result-total">Daily BP limit reached</span>}
              </div>
            </div>
          )}
          {progress && (
            <div className="frontier-result-progress" role="group" aria-label={progress.text}>
              <ol className="frontier-result-pips" aria-hidden="true">
                {Array.from({ length: progress.total }, (_, i) => <li key={i} className={i < progress.done ? "on" : ""} />)}
              </ol>
              <span>{progress.text}</span>
            </div>
          )}
          <dl className="frontier-result-stats">
            <div><dt>Streak</dt><dd>{streak}</dd></div>
            <div className={newBest ? "is-best" : ""}><dt>{newBest ? "New best" : "Best"}</dt><dd>{best}</dd></div>
          </dl>
          {notes.length > 0 && <ul className="frontier-result-notes">{notes.map(n => <li key={n}>{n}</li>)}</ul>}
          {footnote && <p className="frontier-result-foot">{footnote}</p>}
        </>
      )}
      {children}
      <div className="frontier-actions">
        <button type="button" className={`btn ${lost ? "primary" : "secondary"} frontier-rest`} disabled={busy} onClick={onDone}>{lost ? "Back to the Frontier" : "Rest for now"}</button>
        {!lost && onNext && <button type="button" className="btn primary frontier-next" disabled={busy} onClick={onNext}>{nextLabel}</button>}
      </div>
    </section>
  );
}
