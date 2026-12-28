// The full-screen cover is the only transition between successive arenas.
// Mount the destination behind it and wait for a fresh painted battlefield
// (or the special intro, which deliberately precedes the cartridge stage).
// A bounded fallback also releases an interrupted/hidden or failed renderer.
export function battleEntryStage(doc = document) {
  return {
    canvas: doc.querySelector(".page-battle .battle-canvas"),
    intro: doc.querySelector(".battle-intro-presentation"),
    failure: doc.querySelector(".page-battle .arena-unavailable"),
  };
}
export function waitForBattleEntry(previous, { doc = document, timeout = 5000 } = {}) {
  return new Promise(resolve => {
    let timer, observer, done = false;
    function finish() {
      if (done) return;
      done = true;
      clearTimeout(timer);
      observer?.disconnect();
      doc.removeEventListener("visibilitychange", check);
      resolve();
    }
    function check() {
      if (doc.hidden) return finish();
      const stage = battleEntryStage(doc);
      if ((stage.intro && stage.intro !== previous.intro) ||
          (stage.failure && stage.failure !== previous.failure) ||
          (stage.canvas && stage.canvas !== previous.canvas && stage.canvas.dataset.ready === "true")) finish();
    }
    observer = new MutationObserver(check);
    observer.observe(doc.body, { childList:true, subtree:true, attributes:true, attributeFilter:["data-ready"] });
    doc.addEventListener("visibilitychange", check);
    timer = setTimeout(finish, timeout);
    check();
  });
}
