import {
  BookOpen,
  Compass,
  FastForward,
  Gauge,
  Grid,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Thermometer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useFoundryStore } from '../store/foundryStore';

export function TopBar() {
  const toolbarRef = useRef<HTMLDivElement>(null);
  const hud = useFoundryStore((s) => s.hud);
  const cameraMode = useFoundryStore((s) => s.cameraMode);
  const setCameraMode = useFoundryStore((s) => s.setCameraMode);
  const paused = useFoundryStore((s) => s.paused);
  const togglePaused = useFoundryStore((s) => s.togglePaused);
  const simSpeed = useFoundryStore((s) => s.simSpeed);
  const cycleSimSpeed = useFoundryStore((s) => s.cycleSimSpeed);
  const muted = useFoundryStore((s) => s.muted);
  const toggleMuted = useFoundryStore((s) => s.toggleMuted);
  const setManualOpen = useFoundryStore((s) => s.setManualOpen);
  const loadPreset = useFoundryStore((s) => s.loadPreset);

  // Roving-tabindex fallback for browsers lacking native focusgroup support
  useEffect(() => {
    const bar = toolbarRef.current;
    if (!bar || 'focusGroup' in HTMLElement.prototype) return;

    const getButtons = () =>
      Array.from(bar.querySelectorAll<HTMLButtonElement>('button:not([disabled])'));

    const items = getButtons();
    items.forEach((b, i) => {
      b.tabIndex = i === 0 ? 0 : -1;
    });

    const onFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLButtonElement;
      const btns = getButtons();
      if (btns.includes(target)) {
        btns.forEach((b) => {
          b.tabIndex = b === target ? 0 : -1;
        });
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const btns = getButtons();
      const idx = btns.indexOf(document.activeElement as HTMLButtonElement);
      if (idx === -1) return;

      let nextIdx = -1;
      if (e.key === 'ArrowRight') nextIdx = (idx + 1) % btns.length;
      else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + btns.length) % btns.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = btns.length - 1;

      if (nextIdx !== -1) {
        e.preventDefault();
        btns[nextIdx]?.focus();
      }
    };

    bar.addEventListener('focusin', onFocusIn);
    bar.addEventListener('keydown', onKeyDown);
    return () => {
      bar.removeEventListener('focusin', onFocusIn);
      bar.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const focusgroupProps = { focusgroup: 'toolbar wrap' } as Record<string, string>;

  return (
    <header className="top-bar">
      <div className="brand-block">
        <span className="brand-crest" aria-hidden="true">
          ⚙
        </span>
        <div>
          <h1 className="brand-title">PENDULUM CLOCKWORK FOUNDRY</h1>
          <p className="brand-sub">
            Constraint Horology · Mastery {hud.stats.masteryMultiplier.toFixed(1)}x
          </p>
        </div>
      </div>

      <div className="telemetry-strip" aria-label="Foundry currencies and environment telemetry">
        <div className="stat-chip stat-gold" title="Angular Momentum Currency (N·m·s)">
          <span className="stat-label">MOMENTUM (L)</span>
          <span className="stat-val">{hud.momentum.toFixed(1)}</span>
          <span className="stat-rate">+{hud.momentumRate.toFixed(1)}/s</span>
        </div>

        <div className="stat-chip stat-copper" title="Minted Brass Blanks from Foundry Presses">
          <span className="stat-label">BLANKS (¤)</span>
          <span className="stat-val">{hud.blanks.toFixed(1)}</span>
          <span className="stat-rate">{hud.blanksPerMin.toFixed(1)}/m</span>
        </div>

        <div className="stat-chip" title="Mechanical Q-Factor / Kinetic Efficiency">
          <span className="stat-label">
            <Gauge size={12} aria-hidden="true" /> Q-EFF
          </span>
          <span className="stat-val">{hud.efficiencyPct.toFixed(0)}%</span>
          <span className="stat-rate">
            Drag {(hud.totalBearingLoss + hud.totalAirLoss).toFixed(1)}W
          </span>
        </div>

        <div className="stat-chip" title="Ambient Foundry Temperature & Chamber Pressure">
          <span className="stat-label">
            <Thermometer size={12} aria-hidden="true" /> CHAMBER
          </span>
          <span className="stat-val">{hud.ambientTempC.toFixed(1)}°C</span>
          <span className="stat-rate">{hud.pressureAtm.toFixed(2)} atm</span>
        </div>
      </div>

      <div
        ref={toolbarRef}
        role="toolbar"
        aria-label="Workbench camera and simulation controls"
        className="workbench-toolbar"
        {...focusgroupProps}
      >
        <div role="group" aria-label="Camera views" className="tb-group">
          <button
            type="button"
            className="tb-btn"
            aria-pressed={cameraMode === 'orbit'}
            onClick={() => setCameraMode('orbit')}
            title="3D Studio Orbit View (1)"
          >
            <Compass size={15} aria-hidden="true" />
            <span>3D</span>
          </button>
          <button
            type="button"
            className="tb-btn"
            aria-pressed={cameraMode === 'build'}
            onClick={() => setCameraMode('build')}
            title="Top-Down Blueprint Build View (2 / B)"
          >
            <Grid size={15} aria-hidden="true" />
            <span>Build</span>
          </button>
          <button
            type="button"
            className="tb-btn"
            aria-pressed={cameraMode === 'pendulum'}
            onClick={() => setCameraMode('pendulum')}
            title="Pendulum Gallery View (3)"
          >
            <Sparkles size={15} aria-hidden="true" />
            <span>Pendulums</span>
          </button>
        </div>

        <span role="separator" aria-orientation="vertical" className="tb-sep" />

        <div role="group" aria-label="Simulation speed and sound" className="tb-group">
          <button
            type="button"
            className="tb-btn"
            aria-pressed={paused}
            aria-label={paused ? 'Resume simulation' : 'Pause simulation'}
            onClick={togglePaused}
            title={paused ? 'Resume simulation' : 'Pause simulation'}
          >
            {paused ? (
              <Play size={15} aria-hidden="true" />
            ) : (
              <Pause size={15} aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            className="tb-btn"
            aria-pressed={simSpeed === 2}
            onClick={cycleSimSpeed}
            title="Toggle 1x / 2x Simulation Speed"
          >
            <FastForward size={15} aria-hidden="true" />
            <span>{simSpeed}x</span>
          </button>
          <button
            type="button"
            className="tb-btn"
            aria-pressed={!muted}
            aria-label={muted ? 'Unmute horology audio' : 'Mute horology audio'}
            onClick={toggleMuted}
            title={muted ? 'Unmute sound' : 'Mute sound'}
          >
            {muted ? (
              <VolumeX size={15} aria-hidden="true" />
            ) : (
              <Volume2 size={15} aria-hidden="true" />
            )}
          </button>
        </div>

        <span role="separator" aria-orientation="vertical" className="tb-sep" />

        <div role="group" aria-label="Presets and guide" className="tb-group">
          <button
            type="button"
            className="tb-btn"
            onClick={() => loadPreset('museum')}
            title="Load Grand Exhibition Compound Movement"
          >
            <span>Exhibition</span>
          </button>
          <button
            type="button"
            className="tb-btn"
            aria-label="Reset to starter movement"
            onClick={() => loadPreset('starter')}
            title="Reset to Twin-Clock Starter"
          >
            <RotateCcw size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="tb-btn"
            onClick={() => setManualOpen(true)}
            title="Open Horologist's Field Manual"
          >
            <BookOpen size={15} aria-hidden="true" />
            <span>Guide</span>
          </button>
        </div>
      </div>
    </header>
  );
}
