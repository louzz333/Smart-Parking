// ============================================================================
//  Tiny WebAudio beep helper (no assets, no dependencies).
// ============================================================================

export function createAudio() {
  let ctx = null;
  let enabled = false;
  function ensure() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    enabled = !!ctx;
  }
  return {
    enable() { ensure(); return enabled; },
    beep(freq = 880, dur = 0.08, type = 'sine', gain = 0.08) {
      ensure();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type; osc.frequency.value = freq;
      g.gain.setValueAtTime(gain, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(); osc.stop(ctx.currentTime + dur + 0.02);
    },
  };
}
