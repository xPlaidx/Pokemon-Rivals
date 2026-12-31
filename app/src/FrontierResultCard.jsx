import React from "react";
import { Icon, TrainerPic } from "./art";
import "./frontier-result.css";
import { avatarPortrait, ALL_AVATARS } from "./avatar";

// Shared result card for the Battle Tower, Battle Factory and Battle Hall.
// Reading order: what happened, what you earned, where you are, then the buttons.
export default function FrontierResultCard({
  label, lost, title, subtitle, trainer,
  bp, total, moneyNote, progress, streak, best, newBest,
  notes = [], footnote, children, onNext, nextLabel = "Continue to next battle", onDone, busy, error, doneLabel, statsLabels = ["Streak", "Best"],
}) {
  return (
    <section className={`panel battle-rewards-card frontier-result${lost ? " is-lost" : ""}`} aria-label={label}>
      <header className="frontier-result-hero">
        {trainer?.visiting && ALL_AVATARS.some(a=>a.id===trainer.avatar) ? <img src={avatarPortrait(trainer.avatar)} alt="" width={lost?64:48} height={lost?64:48} className="trainer-pic rewards-trainer-pic" /> : trainer?.pic ? <TrainerPic pic={trainer.pic} size={lost ? 64 : 48} className="rewards-trainer-pic" /> : <span className="rewards-badge"><Icon name={lost ? "close" : "check"} size={24} /></span>}
        <div className="frontier-result-copy">
          <h3>{title}</h3>
          <p>{subtitle}</p>
        </div>
        {!lost && Number.isFinite(total) && (
          <span className="status-chip frontier-bp frontier-result-balance" data-testid="frontier-balance">
            <span className="sr-only">Total </span><b>{total.toLocaleString()}</b> BP
          </span>
        )}
      </header>
      {!lost && (
        <>
          {(bp > 0 || moneyNote) && (
            <div className={`frontier-result-reward${bp > 0 ? " has-bp" : ""}`} data-testid="frontier-reward">
              <div className="frontier-result-earned">
                <strong className="frontier-result-bp">{bp > 0 ? `+${bp.toLocaleString()} BP earned` : moneyNote.amount}</strong>
                {!(bp > 0) && <span className="frontier-result-bp-unit">Poké Dollars</span>}
              </div>
              {moneyNote && <div className="frontier-result-reward-text">
                {moneyNote && bp > 0 && <span className="frontier-result-total">+{moneyNote.amount}</span>}
                {moneyNote && !(bp > 0) && <span className="frontier-result-total">Daily BP limit reached</span>}
              </div>}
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
            <div><dt>{statsLabels[0]}</dt><dd>{streak}</dd></div>
            <div className={newBest ? "is-best" : ""}><dt>{statsLabels[1] !== "Best" ? statsLabels[1] : newBest ? "New best" : "Best"}</dt><dd>{best}</dd></div>
          </dl>
          {notes.length > 0 && <ul className="frontier-result-notes">{notes.map(n => <li key={n}>{n}</li>)}</ul>}
          {footnote && <p className="frontier-result-foot">{footnote}</p>}
        </>
      )}
      {children}
      {error && <p className="battle-action-error" role="alert">{error}</p>}
      <div className="frontier-actions">
        {!lost && onNext && <button type="button" className="btn primary frontier-next" disabled={busy} onClick={onNext}>{nextLabel}</button>}
        <button type="button" className={`btn ${lost ? "primary" : "secondary"} frontier-rest`} disabled={busy} onClick={onDone}>{doneLabel || (lost ? "Back to the Frontier" : "Rest for now")}</button>
      </div>
    </section>
  );
}
