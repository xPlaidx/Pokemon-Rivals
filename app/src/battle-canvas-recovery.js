// iOS WKWebView can discard GPU-backed battle textures when the app leaves
// the foreground without discarding React's battle or the Phaser Scene.
// Re-upload only textures referenced by the live display list, preserving
// every image's frame, position, alpha, visibility, object identity and event
// queue. Never restart a scene/battle or fetch/submit an action to recover art.
export function refreshBattleCanvasTextures(game) {
  const renderer = game?.renderer, gl = renderer?.gl;
  if (!gl || renderer.contextLost || gl.isContextLost()) return 0;
  const wrappers = new Set();
  for (const scene of game.scene?.getScenes(true) || []) {
    for (const image of scene.children?.list || []) {
      const wrapper = image.frame?.source?.glTexture;
      // Regular image/sprite sources; skip GPU-only render targets.
      if (image.active !== false && wrapper?.pixels && !wrapper.pixels.webGLTexture && typeof wrapper.createResource === "function")
        wrappers.add(wrapper);
    }
  }
  if (!wrappers.size) return 0;
  // The wrapper remains the same object used by the Texture/Frame. Its new
  // native resource must be rebound by Phaser's next batch.
  renderer.pipelines?.clear();
  let restored = 0;
  try {
    for (const wrapper of wrappers) {
      if (gl.isContextLost()) break;
      const old = wrapper.webGLTexture;
      try {
        wrapper.createResource();
        const next = wrapper.webGLTexture;
        if (!next || next === old) continue;
        if (gl.isTexture(next)) {
          if (old && gl.isTexture(old)) gl.deleteTexture(old);
          restored++;
        } else {
          wrapper.webGLTexture = old;
        }
      } catch {
        // A failed image upload must not leave its still-valid old resource
        // detached. The next real context restoration may retry naturally.
        const next = wrapper.webGLTexture;
        if (next && next !== old && gl.isTexture(next)) gl.deleteTexture(next);
        wrapper.webGLTexture = old;
      }
    }
  } finally {
    if (!gl.isContextLost()) renderer.pipelines?.rebind();
  }
  return restored;
}

export function installBattleCanvasRecovery(game, host, refit, isCurrent) {
  let frame = 0, pending = false, lastRecovered = -Infinity, canvas;
  const current = () => !!host?.isConnected && isCurrent();
  const cancelFrame = () => { if (frame) cancelAnimationFrame(frame); frame = 0; };
  function schedule(force = false) {
    if (!current()) return;
    if (document.hidden) { pending = true; return; }
    if (!force && performance.now() - lastRecovered < 180) return;
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (!current() || document.hidden) { pending = true; return; }
      if (!game.renderer || game.renderer.contextLost || game.renderer.gl?.isContextLost()) {
        pending = true; return;
      }
      // The native UIScene signal can precede the viewport settling. Refit
      // before redrawing the existing scene at its current animation state.
      refit();
      if (game.isRunning && !game.isPaused && !game.loop?.running) game.loop?.wake(true);
      const restored = refreshBattleCanvasTextures(game);
      pending = false;
      lastRecovered = performance.now();
      host.dataset.rendererRecovery = String(Number(host.dataset.rendererRecovery || 0) + 1);
      host.dataset.rendererTexturesRestored = String(restored);
    });
  }
  const restored = () => schedule(true);
  const lost = () => { pending = true; cancelFrame(); };
  const visibility = () => {
    if (document.hidden) { pending = true; cancelFrame(); }
    else if (pending) schedule(true);
    else schedule();
  };
  const show = event => { if (pending || event.persisted) schedule(true); };
  const nativeResume = () => schedule();
  const attachCanvas = () => {
    if (canvas || !game.canvas) return;
    canvas = game.canvas;
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", restored);
    if (pending) schedule(true);
  };
  attachCanvas();
  game.events.once("ready", attachCanvas);
  document.addEventListener("visibilitychange", visibility);
  window.addEventListener("pageshow", show);
  // SceneDelegate emits this on sceneDidBecomeActive even if WKWebView
  // omits a document visibility change. The existing audio event is also a
  // native lifecycle signal, so already-signed apps receive this OTA fix.
  window.addEventListener("rivals:audio-resume", nativeResume);
  return () => {
    cancelFrame();
    game.events.off("ready", attachCanvas);
    canvas?.removeEventListener("webglcontextlost", lost);
    canvas?.removeEventListener("webglcontextrestored", restored);
    document.removeEventListener("visibilitychange", visibility);
    window.removeEventListener("pageshow", show);
    window.removeEventListener("rivals:audio-resume", nativeResume);
  };
}
