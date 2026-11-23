import AreaQuests from "./AreaQuests";
import { ticketQuest } from "../shared/ticket-capacity.js";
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
  onRequest,
  onAreaQuest,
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
        fieldContent={ticketQuest(p) && <section aria-label="Oak ticket-capacity research"><h2>Expedition supplies</h2><AreaQuests player={p} area={{id:"pallet-town"}} hideHeading busy={busy} blocked={blocked || !!p.gymRun?.active || !!p.leagueRun?.active} onClaim={onAreaQuest} /></section>}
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
