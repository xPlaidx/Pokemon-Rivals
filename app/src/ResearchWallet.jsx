import AreaQuests from "./AreaQuests";
import { OakResearch } from "./OakResearch";
import OakLab from "./OakLab";
import React from "react";
import { Icon } from "./art";
import { BackButton, SwipePage } from "./ui";
export default function ResearchWallet({
  player: p,
  back,
  busy,
  blocked,
  onBlocked,
  onDonate,
  onRelease,
  onAreaQuest,
  onRequest,
  onOpenMart,
  newExchanges,
  freshProjects,
  onProjectsSeen,
}) {
  return (
    <SwipePage back={back} className="research-wallet">
      <header className="subpage-heading">
        <BackButton label="Back to Home" onClick={back} />
        <h1 className="page-title">
          <Icon name="research" size={26} />
          Research
        </h1>
        <strong className="research-points-total" role="status">
          {p.simulated ? "∞" : (p.research || 0).toLocaleString()} pts
        </strong>
      </header>
      <OakLab
        researchContent={
          <OakResearch
            player={p}
            busy={busy || blocked}
            onRelease={onRelease}
          />
        }
        fieldContent={
          <details className="panel oak-field-quests">
            <summary>
              <Icon name="explore" size={24} />
              <span>Field quests</span>
              <Icon name="down" size={18} />
            </summary>
            <AreaQuests
              hideHeading
              player={p}
              busy={busy}
              blocked={blocked || !!p.gymRun?.active || !!p.leagueRun?.active}
              onClaim={onAreaQuest}
            />
          </details>
        }
        player={p}
        busy={busy}
        blocked={blocked}
        onBlocked={onBlocked}
        onDonate={onDonate}
        onRequest={onRequest}
        onOpenMart={onOpenMart}
        newExchanges={newExchanges}
        freshProjects={freshProjects}
        onProjectsSeen={onProjectsSeen}
      />
    </SwipePage>
  );
}
