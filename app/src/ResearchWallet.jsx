import AreaQuests from "./AreaQuests";
import { ticketQuest } from "../shared/ticket-capacity.js";
import OakLab from "./OakLab";
import React from "react";
import { SwipePage } from "./ui";
import { ObjectiveHeader } from "./Objectives";
export default function ResearchWallet({
  player: p,
  back,
  busy,
  blocked,
  onBlocked,
  onDonate,
  onRequest,
  onAreaQuest,
  onOpenMart,
  newExchanges,
  freshProjects,
  onProjectsSeen,
}) {
  return (
    <SwipePage back={back} className="research-wallet objectives-page">
      <ObjectiveHeader
        icon="research"
        title="Research"
        back={back}
        summary={
          <strong className="research-points-total obj-pill" role="status">
            {p.simulated ? "∞" : (p.research || 0).toLocaleString()} pts
          </strong>
        }
      />
      <OakLab
        fieldContent={ticketQuest(p) && <section className="obj-section obj-static" aria-label="Oak ticket-capacity research"><h2 className="obj-section-head"><span>Expedition supplies</span></h2><AreaQuests player={p} area={{id:"pallet-town"}} hideHeading busy={busy} blocked={!!p.gymRun?.active || !!p.leagueRun?.active} inBattle={blocked} onClaim={onAreaQuest} /></section>}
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
