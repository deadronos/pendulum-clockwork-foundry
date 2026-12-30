import { Flame, RotateCw, Waves } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { simState, useFoundryStore } from '../store/foundryStore';

export function OscilloscopePanel() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hud = useFoundryStore((s) => s.hud);
  const tapResonance = useFoundryStore((s) => s.tapResonance);
  const windAll = useFoundryStore((s) => s.windAll);

  // Draw live phase waves & constructive beat envelope at ~60fps directly from simState
  useEffect(() => {
    let rafId = 0;
    const render = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.clearRect(0, 0, w, h);

          // Background grid
          ctx.fillStyle = '#0c0f14';
          ctx.fillRect(0, 0, w, h);

          ctx.strokeStyle = 'rgba(216, 173, 86, 0.14)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, h / 2);
          ctx.lineTo(w, h / 2);
          for (let x = 32; x < w; x += 32) {
            ctx.moveTo(x, 0);
            ctx.lineTo(x, h);
          }
          ctx.stroke();

          const hist = simState.resonance.history;
          if (hist.length >= 2) {
            const dx = w / Math.max(1, hist.length - 1);

            // Highlight tappable resonance beat peak bands
            for (let i = 0; i < hist.length; i += 1) {
              if (hist[i]!.peak) {
                ctx.fillStyle = 'rgba(107, 232, 255, 0.18)';
                ctx.fillRect(i * dx - dx * 0.5, 0, dx + 1, h);
              }
            }

            // Plot individual pendulum phase waves
            const waveColors = [
              'rgba(240, 202, 118, 0.72)',
              'rgba(122, 198, 255, 0.72)',
              'rgba(235, 134, 98, 0.7)',
            ];
            const maxWaves = Math.min(3, hist[hist.length - 1]?.waves.length ?? 0);
            for (let c = 0; c < maxWaves; c += 1) {
              ctx.strokeStyle = waveColors[c] ?? '#e6b968';
              ctx.lineWidth = 1.4;
              ctx.beginPath();
              for (let i = 0; i < hist.length; i += 1) {
                const val = hist[i]!.waves[c] ?? 0;
                const x = i * dx;
                const y = h * 0.5 - val * (h * 0.34);
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
              }
              ctx.stroke();
            }

            // Plot constructive beat interference envelope (bold top curve)
            ctx.strokeStyle = simState.resonance.windowOpen ? '#6be8ff' : '#f7d581';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            for (let i = 0; i < hist.length; i += 1) {
              const env = hist[i]!.envelope;
              const x = i * dx;
              const y = h - 6 - env * (h - 14);
              if (i === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            ctx.stroke();

            // Peak threshold guide line
            const threshY = h - 6 - 0.78 * (h - 14);
            ctx.strokeStyle = 'rgba(107, 232, 255, 0.45)';
            ctx.setLineDash([4, 4]);
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(0, threshY);
            ctx.lineTo(w, threshY);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        }
      }
      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const { resonance, stalledPressCount, minWinding } = hud;
  const springPct = Math.round(minWinding * 100);

  return (
    <section className="bottom-dock" aria-label="Resonance oscilloscope and manual controls">
      <div className="oscilloscope-box">
        <div className="osc-header">
          <span className="osc-title">
            <Waves size={14} aria-hidden="true" />
            PHASE BEAT SCOPE
          </span>
          <span className={`lock-pill ${resonance.windowOpen ? 'is-peak' : ''}`}>
            {resonance.lockLabel}
          </span>
          <span className="mono-dim">
            f<sub>beat</sub> {resonance.beatHz.toFixed(2)} Hz
          </span>
          {resonance.streak > 0 && (
            <span className="streak-pill">
              <Flame size={12} aria-hidden="true" />
              {resonance.streak}x STREAK
            </span>
          )}
        </div>
        <canvas
          ref={canvasRef}
          width={340}
          height={64}
          className="osc-canvas"
          aria-label="Live pendulum phase interference waveform"
        />
        <div className="osc-footer">
          <span>
            Clocks: <strong>{resonance.activeClocks}</strong>
          </span>
          <span>
            Envelope: <strong>{Math.round(resonance.envelope * 100)}%</strong>
          </span>
          {stalledPressCount > 0 ? (
            <span className="alert-text">
              ⚠ {stalledPressCount} Press Stalled — Tap Peak to Kick-Start
            </span>
          ) : (
            <span className="ok-text">All Presses Running</span>
          )}
        </div>
      </div>

      <div className="action-triggers">
        <button
          type="button"
          className={`btn-resonance ${resonance.windowOpen ? 'is-ready' : ''} ${
            resonance.surgeTimer > 0 ? 'is-surging' : ''
          }`}
          onClick={tapResonance}
        >
          <span className="btn-resonance-main">
            <Waves size={18} aria-hidden="true" />
            {resonance.windowOpen ? 'TAP RESONANCE PEAK!' : 'RESONANCE PULSE'}
          </span>
          <span className="btn-resonance-sub">
            {resonance.lastFeedback
              ? `${resonance.lastFeedback} (${resonance.surgeStrength.toFixed(1)}x TORQUE)`
              : 'Press [SPACE] at Cyan Beat Peak'}
          </span>
        </button>

        <button
          type="button"
          className={`btn-wind ${springPct < 35 ? 'is-low' : ''}`}
          onClick={() => windAll()}
          title="Hand-wind all mainspring barrels (Shortcut: W)"
        >
          <RotateCw size={16} aria-hidden="true" />
          <span className="btn-wind-label">WIND [W]</span>
          <span className="wind-bar-track" aria-hidden="true">
            <span className="wind-bar-fill" style={{ width: `${springPct}%` }} />
          </span>
          <span className="mono-dim">{springPct}%</span>
        </button>
      </div>
    </section>
  );
}
