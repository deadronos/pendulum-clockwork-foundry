import {
  BookOpen,
  Compass,
  FastForward,
  Gauge,
  Grid,
  MoreHorizontal,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Thermometer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { type CSSProperties, useEffect, useId, useRef } from 'react';
import { type HudMode, useFoundryStore } from '../store/foundryStore';

const HUD_MODES: { id: HudMode; label: string; shortLabel: string; title: string }[] = [
  {
    id: 'minimal',
    label: 'Minimal',
    shortLabel: 'Min',
    title: 'Minimal HUD — maximum 3D view (H)',
  },
  {
    id: 'compact',
    label: 'Compact',
    shortLabel: 'Compact',
    title: 'Compact HUD — slim rails & on-demand drawers (H)',
  },
  { id: 'full', label: 'Full', shortLabel: 'Full', title: 'Full HUD — all telemetry & panels (H)' },
];

function rangeStyle(value: number, min: number, max: number): CSSProperties {
  return {
    '--control-value': String(value),
    '--attr-min': String(min),
    '--attr-max': String(max),
  } as CSSProperties;
}

export function TopBar() {
  const toolbarRef = useRef<HTMLDivElement>(null);
  const moreBtnRef = useRef<HTMLButtonElement>(null);
  const morePopoverRef = useRef<HTMLDivElement>(null);
  const morePopoverId = useId();

  const hud = useFoundryStore((s) => s.hud);
  const hudMode = useFoundryStore((s) => s.hudMode);
  const setHudMode = useFoundryStore((s) => s.setHudMode);
  const cameraMode = useFoundryStore((s) => s.cameraMode);
  const setCameraMode = useFoundryStore((s) => s.setCameraMode);
  const paused = useFoundryStore((s) => s.paused);
  const togglePaused = useFoundryStore((s) => s.togglePaused);
  const simSpeed = useFoundryStore((s) => s.simSpeed);
  const cycleSimSpeed = useFoundryStore((s) => s.cycleSimSpeed);
  const muted = useFoundryStore((s) => s.muted);
  const toggleMuted = useFoundryStore((s) => s.toggleMuted);
  const volume = useFoundryStore((s) => s.volume);
  const setVolume = useFoundryStore((s) => s.setVolume);
  const setManualOpen = useFoundryStore((s) => s.setManualOpen);
  const loadPreset = useFoundryStore((s) => s.loadPreset);

  // Anchor-positioning fallback for browsers without CSS position-area
  useEffect(() => {
    const popover = morePopoverRef.current;
    const trigger = moreBtnRef.current;
    if (!popover || !trigger) return;
    if (typeof CSS !== 'undefined' && CSS.supports('position-area: bottom')) return;

    const onBeforeToggle = (e: Event) => {
      const toggleEvent = e as ToggleEvent;
      if (toggleEvent.newState !== 'open') return;
      const rect = trigger.getBoundingClientRect();
      popover.style.top = `${Math.round(rect.bottom + 8)}px`;
      popover.style.right = `${Math.max(10, Math.round(window.innerWidth - rect.right))}px`;
      popover.style.left = 'auto';
    };

    popover.addEventListener('beforetoggle', onBeforeToggle);
    return () => popover.removeEventListener('beforetoggle', onBeforeToggle);
  }, []);

  const handleToolbarKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const bar = toolbarRef.current;
    if (!bar) return;
    const btns = Array.from(bar.querySelectorAll<HTMLButtonElement>('button:not([disabled])'));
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

  const closeMorePopover = () => {
    const el = morePopoverRef.current as (HTMLDivElement & { hidePopover?: () => void }) | null;
    if (el && typeof el.hidePopover === 'function') {
      try {
        el.hidePopover();
      } catch {
        // Ignore if already closed
      }
    }
  };

  const popoverTriggerProps = { popoverTarget: morePopoverId } as Record<string, string>;
  const popoverBoxProps = { popover: 'auto' } as Record<string, string>;

  // Minimal mode: ultra-lightweight corner pills instead of a full-width top bar
  if (hudMode === 'minimal') {
    return (
      <header className="top-bar top-bar-minimal">
        <div className="minimal-pill minimal-stats" aria-label="Foundry currencies">
          <span className="brand-crest brand-crest-sm" aria-hidden="true">
            ⚙
          </span>
          <span className="mini-stat mini-stat-gold" title="Angular Momentum (L)">
            <strong>{hud.momentum.toFixed(1)}</strong> L
          </span>
          <span className="mini-dot" aria-hidden="true">
            ·
          </span>
          <span className="mini-stat mini-stat-copper" title="Brass Blanks (¤)">
            <strong>{hud.blanks.toFixed(1)}</strong> ¤
          </span>
        </div>

        <div
          ref={toolbarRef}
          role="toolbar"
          aria-label="Minimal HUD controls"
          className="minimal-pill minimal-controls"
          onKeyDown={handleToolbarKeyDown}
        >
          <div role="group" aria-label="HUD density mode" className="mode-switch">
            {HUD_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                className="mode-btn"
                aria-pressed={hudMode === m.id}
                onClick={() => setHudMode(m.id)}
                title={m.title}
              >
                {m.shortLabel}
              </button>
            ))}
          </div>

          <span role="separator" aria-orientation="vertical" className="tb-sep" />

          <button
            type="button"
            className="tb-btn tb-btn-icon"
            aria-pressed={paused}
            aria-label={paused ? 'Resume simulation' : 'Pause simulation'}
            onClick={togglePaused}
            title={paused ? 'Resume simulation' : 'Pause simulation'}
          >
            {paused ? (
              <Play size={14} aria-hidden="true" />
            ) : (
              <Pause size={14} aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            className="tb-btn tb-btn-icon"
            aria-pressed={!muted}
            aria-label={muted ? 'Unmute horology audio' : 'Mute horology audio'}
            onClick={toggleMuted}
            title={muted ? 'Unmute sound' : 'Mute sound'}
          >
            {muted ? (
              <VolumeX size={14} aria-hidden="true" />
            ) : (
              <Volume2 size={14} aria-hidden="true" />
            )}
          </button>

          <button
            ref={moreBtnRef}
            type="button"
            className="tb-btn tb-btn-icon"
            aria-label="More workbench actions"
            title="More options, presets & guide"
            {...popoverTriggerProps}
          >
            <MoreHorizontal size={15} aria-hidden="true" />
          </button>
        </div>

        <div
          id={morePopoverId}
          ref={morePopoverRef}
          className="more-popover"
          aria-label="Foundry menu and chamber telemetry"
          {...popoverBoxProps}
        >
          <div className="popover-section">
            <span className="popover-heading">CAMERA VIEW</span>
            <div className="popover-row">
              <button
                type="button"
                className="tb-btn"
                aria-pressed={cameraMode === 'orbit'}
                onClick={() => {
                  setCameraMode('orbit');
                  closeMorePopover();
                }}
              >
                <Compass size={14} aria-hidden="true" />
                <span>3D</span>
              </button>
              <button
                type="button"
                className="tb-btn"
                aria-pressed={cameraMode === 'build'}
                onClick={() => {
                  setCameraMode('build');
                  closeMorePopover();
                }}
              >
                <Grid size={14} aria-hidden="true" />
                <span>Build</span>
              </button>
              <button
                type="button"
                className="tb-btn"
                aria-pressed={cameraMode === 'pendulum'}
                onClick={() => {
                  setCameraMode('pendulum');
                  closeMorePopover();
                }}
              >
                <Sparkles size={14} aria-hidden="true" />
                <span>Pendulums</span>
              </button>
            </div>
          </div>

          <div className="popover-section">
            <span className="popover-heading">CHAMBER TELEMETRY</span>
            <div className="popover-metrics">
              <span>Q-Eff: {hud.efficiencyPct.toFixed(0)}%</span>
              <span>Drag: {(hud.totalBearingLoss + hud.totalAirLoss).toFixed(1)}W</span>
              <span>Temp: {hud.ambientTempC.toFixed(1)}°C</span>
              <span>Press: {hud.pressureAtm.toFixed(2)} atm</span>
            </div>
          </div>

          <div className="popover-section">
            <div className="slider-label-row">
              <label htmlFor="popover-volume-min">Sound Volume</label>
              <span className="mono-val">{Math.round(volume * 100)}%</span>
            </div>
            <input
              id="popover-volume-min"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              style={rangeStyle(volume, 0, 1)}
              aria-valuetext={`${Math.round(volume * 100)} percent`}
              onChange={(e) => setVolume(Number.parseFloat(e.target.value))}
            />
          </div>

          <div className="popover-section">
            <span className="popover-heading">PRESETS &amp; MANUAL</span>
            <div className="popover-actions">
              <button
                type="button"
                className="tb-btn"
                onClick={() => {
                  loadPreset('museum');
                  closeMorePopover();
                }}
              >
                Exhibition Preset
              </button>
              <button
                type="button"
                className="tb-btn"
                onClick={() => {
                  loadPreset('starter');
                  closeMorePopover();
                }}
              >
                <RotateCcw size={14} aria-hidden="true" />
                <span>Reset Starter</span>
              </button>
              <button
                type="button"
                className="tb-btn"
                onClick={() => {
                  closeMorePopover();
                  setManualOpen(true);
                }}
              >
                <BookOpen size={14} aria-hidden="true" />
                <span>Field Manual</span>
              </button>
            </div>
          </div>
        </div>
      </header>
    );
  }

  const isFull = hudMode === 'full';

  return (
    <header className={`top-bar ${isFull ? 'top-bar-full' : 'top-bar-compact'}`}>
      <div className="brand-block">
        <span className={`brand-crest ${isFull ? '' : 'brand-crest-sm'}`} aria-hidden="true">
          ⚙
        </span>
        <div>
          <h1 className="brand-title">
            {isFull ? 'PENDULUM CLOCKWORK FOUNDRY' : 'CLOCKWORK FOUNDRY'}
          </h1>
          {isFull && (
            <p className="brand-sub">
              Constraint Horology · Mastery {hud.stats.masteryMultiplier.toFixed(1)}x
            </p>
          )}
        </div>
      </div>

      <div className="telemetry-strip" aria-label="Foundry currencies and environment telemetry">
        <div className="stat-chip stat-gold" title="Angular Momentum Currency (N·m·s)">
          <span className="stat-label">{isFull ? 'MOMENTUM (L)' : 'L'}</span>
          <span className="stat-val">{hud.momentum.toFixed(1)}</span>
          <span className="stat-rate">+{hud.momentumRate.toFixed(1)}/s</span>
        </div>

        <div className="stat-chip stat-copper" title="Minted Brass Blanks from Foundry Presses">
          <span className="stat-label">{isFull ? 'BLANKS (¤)' : '¤'}</span>
          <span className="stat-val">{hud.blanks.toFixed(1)}</span>
          <span className="stat-rate">{hud.blanksPerMin.toFixed(1)}/m</span>
        </div>

        <div className="stat-chip" title="Mechanical Q-Factor / Kinetic Efficiency">
          <span className="stat-label">
            <Gauge size={12} aria-hidden="true" />
            {isFull ? ' Q-EFF' : ''}
          </span>
          <span className="stat-val">{hud.efficiencyPct.toFixed(0)}%</span>
          {isFull && (
            <span className="stat-rate">
              Drag {(hud.totalBearingLoss + hud.totalAirLoss).toFixed(1)}W
            </span>
          )}
        </div>

        {isFull && (
          <div className="stat-chip" title="Ambient Foundry Temperature & Chamber Pressure">
            <span className="stat-label">
              <Thermometer size={12} aria-hidden="true" /> CHAMBER
            </span>
            <span className="stat-val">{hud.ambientTempC.toFixed(1)}°C</span>
            <span className="stat-rate">{hud.pressureAtm.toFixed(2)} atm</span>
          </div>
        )}
      </div>

      <div
        ref={toolbarRef}
        role="toolbar"
        aria-label="Workbench camera, HUD mode, and simulation controls"
        className="workbench-toolbar"
        onKeyDown={handleToolbarKeyDown}
      >
        <div role="group" aria-label="HUD density mode" className="mode-switch">
          {HUD_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              className="mode-btn"
              aria-pressed={hudMode === m.id}
              onClick={() => setHudMode(m.id)}
              title={m.title}
            >
              {isFull ? m.label : m.shortLabel}
            </button>
          ))}
        </div>

        <span role="separator" aria-orientation="vertical" className="tb-sep" />

        <div role="group" aria-label="Camera views" className="tb-group">
          <button
            type="button"
            className="tb-btn"
            aria-pressed={cameraMode === 'orbit'}
            aria-label="3D Studio Orbit View"
            onClick={() => setCameraMode('orbit')}
            title="3D Studio Orbit View (1)"
          >
            <Compass size={14} aria-hidden="true" />
            {isFull && <span>3D</span>}
          </button>
          <button
            type="button"
            className="tb-btn"
            aria-pressed={cameraMode === 'build'}
            aria-label="Top-Down Blueprint Build View"
            onClick={() => setCameraMode('build')}
            title="Top-Down Blueprint Build View (2 / B)"
          >
            <Grid size={14} aria-hidden="true" />
            {isFull && <span>Build</span>}
          </button>
          <button
            type="button"
            className="tb-btn"
            aria-pressed={cameraMode === 'pendulum'}
            aria-label="Pendulum Gallery View"
            onClick={() => setCameraMode('pendulum')}
            title="Pendulum Gallery View (3)"
          >
            <Sparkles size={14} aria-hidden="true" />
            {isFull && <span>Pendulums</span>}
          </button>
        </div>

        <span role="separator" aria-orientation="vertical" className="tb-sep" />

        <div role="group" aria-label="Simulation speed and sound" className="tb-group">
          <button
            type="button"
            className="tb-btn tb-btn-icon"
            aria-pressed={paused}
            aria-label={paused ? 'Resume simulation' : 'Pause simulation'}
            onClick={togglePaused}
            title={paused ? 'Resume simulation' : 'Pause simulation'}
          >
            {paused ? (
              <Play size={14} aria-hidden="true" />
            ) : (
              <Pause size={14} aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            className="tb-btn"
            aria-pressed={simSpeed === 2}
            onClick={cycleSimSpeed}
            title="Toggle 1x / 2x Simulation Speed"
          >
            <FastForward size={14} aria-hidden="true" />
            <span>{simSpeed}x</span>
          </button>
          <button
            type="button"
            className="tb-btn tb-btn-icon"
            aria-pressed={!muted}
            aria-label={muted ? 'Unmute horology audio' : 'Mute horology audio'}
            onClick={toggleMuted}
            title={muted ? 'Unmute sound' : 'Mute sound'}
          >
            {muted ? (
              <VolumeX size={14} aria-hidden="true" />
            ) : (
              <Volume2 size={14} aria-hidden="true" />
            )}
          </button>
        </div>

        <span role="separator" aria-orientation="vertical" className="tb-sep" />

        {isFull ? (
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
              className="tb-btn tb-btn-icon"
              aria-label="Reset to starter movement"
              onClick={() => loadPreset('starter')}
              title="Reset to Twin-Clock Starter"
            >
              <RotateCcw size={14} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="tb-btn"
              onClick={() => setManualOpen(true)}
              title="Open Horologist's Field Manual"
            >
              <BookOpen size={14} aria-hidden="true" />
              <span>Guide</span>
            </button>
          </div>
        ) : (
          <button
            ref={moreBtnRef}
            type="button"
            className="tb-btn tb-btn-icon"
            aria-label="More workbench actions"
            title="Chamber telemetry, presets, volume & guide"
            {...popoverTriggerProps}
          >
            <MoreHorizontal size={15} aria-hidden="true" />
          </button>
        )}
      </div>

      {!isFull && (
        <div
          id={morePopoverId}
          ref={morePopoverRef}
          className="more-popover"
          aria-label="Foundry menu and chamber telemetry"
          {...popoverBoxProps}
        >
          <div className="popover-section">
            <span className="popover-heading">CHAMBER TELEMETRY</span>
            <div className="popover-metrics">
              <span>Mastery: {hud.stats.masteryMultiplier.toFixed(1)}x</span>
              <span>Drag: {(hud.totalBearingLoss + hud.totalAirLoss).toFixed(1)}W</span>
              <span>Temp: {hud.ambientTempC.toFixed(1)}°C</span>
              <span>Press: {hud.pressureAtm.toFixed(2)} atm</span>
            </div>
          </div>

          <div className="popover-section">
            <div className="slider-label-row">
              <label htmlFor="popover-volume">Sound Volume</label>
              <span className="mono-val">{Math.round(volume * 100)}%</span>
            </div>
            <input
              id="popover-volume"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              style={rangeStyle(volume, 0, 1)}
              aria-valuetext={`${Math.round(volume * 100)} percent`}
              onChange={(e) => setVolume(Number.parseFloat(e.target.value))}
            />
          </div>

          <div className="popover-section">
            <span className="popover-heading">PRESETS &amp; MANUAL</span>
            <div className="popover-actions">
              <button
                type="button"
                className="tb-btn"
                onClick={() => {
                  loadPreset('museum');
                  closeMorePopover();
                }}
              >
                Exhibition Preset
              </button>
              <button
                type="button"
                className="tb-btn"
                onClick={() => {
                  loadPreset('starter');
                  closeMorePopover();
                }}
              >
                <RotateCcw size={14} aria-hidden="true" />
                <span>Reset Starter</span>
              </button>
              <button
                type="button"
                className="tb-btn"
                onClick={() => {
                  closeMorePopover();
                  setManualOpen(true);
                }}
              >
                <BookOpen size={14} aria-hidden="true" />
                <span>Field Manual</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
