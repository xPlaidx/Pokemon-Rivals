import OakLab from "./OakLab";
import React, { useEffect, useState } from "react";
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
  onExchange,
  newExchanges,
  freshProjects,
  onProjectsSeen,
  onExchangesSeen,
  exchangeRequest,
  showExchange: shownOutside,
  setShowExchange: setShownOutside,
}) {
  // The Supply Exchange sits inside Oak's Lab, so Back leaves the exchange
  // first and only then the Research page.
  // The page can own this state so the edge swipe knows about it too.
  const [shownHere, setShownHere] = useState(!!exchangeRequest);
  const showExchange = shownOutside ?? shownHere,
    setShowExchange = setShownOutside ?? setShownHere;
  useEffect(() => {
    if (exchangeRequest) setShowExchange(true);
  }, [exchangeRequest]);
  const leave = showExchange ? () => setShowExchange(false) : back;
  return (
    <SwipePage back={leave} gestureKey={showExchange} className="research-wallet">
      <header className="subpage-heading">
        <BackButton
          label={showExchange ? "Back to Oak's Lab" : "Back to Home"}
          onClick={leave}
        />
        <h1 className="page-title">
          <Icon name="research" size={26} />
          Research
        </h1>
        <strong className="research-points-total" role="status">
          {p.simulated ? "∞" : (p.research || 0).toLocaleString()} pts
        </strong>
      </header>
      <OakLab
        player={p}
        busy={busy}
        blocked={blocked}
        onBlocked={onBlocked}
        onDonate={onDonate}
        onRequest={onRequest}
        onExchange={onExchange}
        newExchanges={newExchanges}
        freshProjects={freshProjects}
        onProjectsSeen={onProjectsSeen}
        onExchangesSeen={onExchangesSeen}
        exchangeRequest={exchangeRequest}
        showExchange={showExchange}
        setShowExchange={setShowExchange}
      />
    </SwipePage>
  );
}
