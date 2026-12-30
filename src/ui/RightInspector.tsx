import { Award, CheckCircle2, Circle, Sliders, Sparkles, Trash2, Wrench, X } from 'lucide-react';
import type { CSSProperties } from 'react';
import { UPGRADE_DEFS } from '../sim/presets';
import type { PressTier } from '../sim/types';
import { useFoundryStore } from '../store/foundryStore';

function rangeStyle(value: number, min: number, max: number): CSSProperties {
  return {
    '--control-value': String(value),
    '--attr-min': String(min),
    '--attr-max': String(max),
  } as CSSProperties;
}

export function RightInspector() {
  const hud = useFoundryStore((s) => s.hud);
  const hudMode = useFoundryStore((s) => s.hudMode);
  const rightTab = useFoundryStore((s) => s.rightTab);
  const setRightTab = useFoundryStore((s) => s.setRightTab);
  const rightDrawerOpen = useFoundryStore((s) => s.rightDrawerOpen);
  const setRightDrawerOpen = useFoundryStore((s) => s.setRightDrawerOpen);
  const openRightTab = useFoundryStore((s) => s.openRightTab);
  const tuneNode = useFoundryStore((s) => s.tuneNode);
  const removeNode = useFoundryStore((s) => s.removeNode);
  const windAll = useFoundryStore((s) => s.windAll);
  const buyUpgrade = useFoundryStore((s) => s.buyUpgrade);
  const certifyMuseumEngine = useFoundryStore((s) => s.certifyMuseumEngine);
  const volume = useFoundryStore((s) => s.volume);
  const setVolume = useFoundryStore((s) => s.setVolume);

  const selected = hud.selectedNode;
  const completedCount = hud.milestones.filter((m) => m.completed).length;

  const hasAffordableUpgrade = UPGRADE_DEFS.some((u) => {
    const nextTier = u.tiers[hud.upgrades[u.key]];
    return nextTier
      ? hud.momentum >= nextTier.costMomentum && hud.blanks >= nextTier.costBlanks
      : false;
  });

  // Minimal mode hides the right sidebar and launcher completely
  if (hudMode === 'minimal') {
    return null;
  }

  // Compact mode keeps the right drawer closed by default and surfaces a slim launcher pill
  if (hudMode === 'compact' && !rightDrawerOpen) {
    return (
      <aside className="right-launcher-wrap" aria-label="Inspector, upgrades, and goals launcher">
        <div className="right-launcher">
          <button
            type="button"
            className="launcher-btn"
            onClick={() => openRightTab('inspector')}
            title={selected ? `Inspect ${selected.label}` : 'Open Component Inspector'}
          >
            <Sliders size={14} aria-hidden="true" />
            <span>Inspect</span>
          </button>

          <button
            type="button"
            className={`launcher-btn ${hasAffordableUpgrade ? 'has-badge' : ''}`}
            onClick={() => openRightTab('upgrades')}
            title="Open Foundry Upgrades"
          >
            <Wrench size={14} aria-hidden="true" />
            <span>Upgrades</span>
            {hasAffordableUpgrade && <span className="ready-dot" aria-label="Upgrade available" />}
          </button>

          <button
            type="button"
            className="launcher-btn"
            onClick={() => openRightTab('contracts')}
            title="Open Horological Milestones"
          >
            <Award size={14} aria-hidden="true" />
            <span>
              {completedCount}/{hud.milestones.length}
            </span>
          </button>
        </div>

        {selected && (
          <button
            type="button"
            className="selected-node-chip"
            onClick={() => openRightTab('inspector')}
            title="Click to tune selected component"
          >
            <span className="selected-chip-label">{selected.label}</span>
            <span className="selected-chip-meta">
              {selected.kind === 'escapement'
                ? `${selected.naturalHz.toFixed(2)} Hz`
                : selected.kind === 'mainspring'
                  ? `${Math.round(selected.winding * 100)}%`
                  : `${((Math.abs(selected.omega) * 60) / (Math.PI * 2)).toFixed(0)} RPM`}
            </span>
          </button>
        )}
      </aside>
    );
  }

  return (
    <aside
      className={`right-panel ${hudMode === 'compact' ? 'right-panel-drawer' : ''}`}
      aria-label="Horology inspector, upgrades, and milestones"
    >
      <div className="tab-row" role="tablist" aria-label="Foundry panels">
        <button
          type="button"
          role="tab"
          aria-selected={rightTab === 'inspector'}
          className={`tab-btn ${rightTab === 'inspector' ? 'is-active' : ''}`}
          onClick={() => setRightTab('inspector')}
        >
          <Sliders size={14} aria-hidden="true" />
          <span>Inspect</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={rightTab === 'upgrades'}
          className={`tab-btn ${rightTab === 'upgrades' ? 'is-active' : ''}`}
          onClick={() => setRightTab('upgrades')}
        >
          <Wrench size={14} aria-hidden="true" />
          <span>Upgrades</span>
          {hasAffordableUpgrade && <span className="ready-dot" aria-hidden="true" />}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={rightTab === 'contracts'}
          className={`tab-btn ${rightTab === 'contracts' ? 'is-active' : ''}`}
          onClick={() => setRightTab('contracts')}
        >
          <Award size={14} aria-hidden="true" />
          <span>
            {completedCount}/{hud.milestones.length}
          </span>
        </button>

        {hudMode === 'compact' && (
          <button
            type="button"
            className="drawer-close-btn"
            onClick={() => setRightDrawerOpen(false)}
            aria-label="Close inspector drawer"
            title="Close panel (Esc)"
          >
            <X size={14} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="right-scroll">
        {rightTab === 'inspector' && (
          <div className="inspector-pane">
            {selected ? (
              <>
                <div className="inspect-head">
                  <div>
                    <h2 className="inspect-title">{selected.label}</h2>
                    <span className="inspect-meta">
                      {selected.teeth}T · Layer {selected.layer} · Train #{selected.trainId}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="icon-danger-btn"
                    onClick={() => removeNode(selected.id)}
                    title="Salvage this component"
                    aria-label={`Salvage ${selected.label}`}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>

                <div className="metrics-grid">
                  <div className="metric-cell">
                    <span>SPEED</span>
                    <strong>
                      {((Math.abs(selected.omega) * 60) / (Math.PI * 2)).toFixed(1)} RPM
                    </strong>
                  </div>
                  <div className="metric-cell">
                    <span>MOMENTUM L</span>
                    <strong>{selected.angularMomentum.toFixed(2)} N·m·s</strong>
                  </div>
                  <div className="metric-cell">
                    <span>BEARING LOSS</span>
                    <strong>{selected.bearingLoss.toFixed(2)} W</strong>
                  </div>
                  <div className="metric-cell">
                    <span>AIR DRAG</span>
                    <strong>{selected.airLoss.toFixed(2)} W</strong>
                  </div>
                </div>

                {selected.kind === 'escapement' && (
                  <div className="tuning-card">
                    <div className="tuning-head">
                      <span>PENDULUM TUNING</span>
                      <span className="mono-gold">{selected.naturalHz.toFixed(3)} Hz</span>
                    </div>

                    <div className="slider-field">
                      <div className="slider-label-row">
                        <label htmlFor="pendulum-length">Rod Length (Period)</label>
                        <span className="mono-val">{selected.pendulumLength.toFixed(2)} m</span>
                      </div>
                      <input
                        id="pendulum-length"
                        type="range"
                        min={0.4}
                        max={1.5}
                        step={0.02}
                        value={selected.pendulumLength}
                        style={rangeStyle(selected.pendulumLength, 0.4, 1.5)}
                        aria-valuetext={`${selected.pendulumLength.toFixed(2)} meters`}
                        onChange={(e) =>
                          tuneNode(selected.id, {
                            pendulumLength: Number.parseFloat(e.target.value),
                          })
                        }
                      />
                      <span className="field-hint">
                        Tune to align beat frequency with other clocks (1:1 or 3:2 lock).
                      </span>
                    </div>

                    <div className="slider-field">
                      <div className="slider-label-row">
                        <label htmlFor="pendulum-mass">Brass Bob Mass (Torque)</label>
                        <span className="mono-val">{selected.pendulumMass.toFixed(1)} kg</span>
                      </div>
                      <input
                        id="pendulum-mass"
                        type="range"
                        min={0.4}
                        max={3.8}
                        step={0.1}
                        value={selected.pendulumMass}
                        style={rangeStyle(selected.pendulumMass, 0.4, 3.8)}
                        aria-valuetext={`${selected.pendulumMass.toFixed(1)} kilograms`}
                        onChange={(e) =>
                          tuneNode(selected.id, {
                            pendulumMass: Number.parseFloat(e.target.value),
                          })
                        }
                      />
                      <span className="field-hint">
                        Heavier bob = higher impulse torque per beat, slower response.
                      </span>
                    </div>
                  </div>
                )}

                {selected.kind === 'mainspring' && (
                  <div className="tuning-card">
                    <div className="tuning-head">
                      <span>SPRING TENSION</span>
                      <span className="mono-gold">{Math.round(selected.winding * 100)}%</span>
                    </div>
                    <button
                      type="button"
                      className="btn-primary-full"
                      onClick={() => windAll(selected.id)}
                    >
                      Wind This Barrel (+28%)
                    </button>
                  </div>
                )}

                {selected.kind === 'press' && (
                  <div className="tuning-card">
                    <div className="tuning-head">
                      <span>FOUNDRY PRESS STATUS</span>
                      <span className={selected.stalled ? 'alert-text' : 'ok-text'}>
                        {selected.stalled ? 'STALLED' : 'MINTING'}
                      </span>
                    </div>
                    <p className="field-hint">
                      Breakaway Stiction: <strong>{selected.breakawayTorque.toFixed(1)} N·m</strong>{' '}
                      · Applied: <strong>{Math.abs(selected.torque).toFixed(1)} N·m</strong>
                    </p>
                    <p className="field-hint">
                      Yield: <strong>{selected.blankYield} ¤</strong> per stroke.
                    </p>
                    <div className="tier-row">
                      {(['coining', 'broach', 'tourbillon'] as PressTier[]).map((tier) => (
                        <button
                          key={tier}
                          type="button"
                          className={`tier-pill ${selected.pressTier === tier ? 'is-active' : ''}`}
                          onClick={() => tuneNode(selected.id, { pressTier: tier })}
                        >
                          {tier === 'coining'
                            ? 'Coining (1.5¤)'
                            : tier === 'broach'
                              ? 'Broach (3¤)'
                              : 'Tourbillon (6¤)'}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="empty-inspect">
                <p>
                  Click any gear, pendulum, mainspring, or press on the brass movement plate to
                  inspect its rotational physics and tune parameters.
                </p>
              </div>
            )}

            {hudMode === 'full' && (
              <div className="tuning-card audio-mini">
                <div className="slider-field">
                  <div className="slider-label-row">
                    <label htmlFor="horology-volume">Mechanical Sound Volume</label>
                    <span className="mono-val">{Math.round(volume * 100)}%</span>
                  </div>
                  <input
                    id="horology-volume"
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
              </div>
            )}
          </div>
        )}

        {rightTab === 'upgrades' && (
          <div className="upgrades-pane">
            {UPGRADE_DEFS.map((u) => {
              const lvl = hud.upgrades[u.key];
              const nextTier = u.tiers[lvl];
              const affordable = nextTier
                ? hud.momentum >= nextTier.costMomentum && hud.blanks >= nextTier.costBlanks
                : false;

              return (
                <div key={u.key} className="upgrade-card">
                  <div className="upgrade-head">
                    <strong>{u.name}</strong>
                    <span className="lvl-badge">
                      Lv {lvl}/{u.maxLevel}
                    </span>
                  </div>
                  {nextTier ? (
                    <>
                      <div className="upgrade-next">{nextTier.label}</div>
                      <p className="upgrade-desc">{nextTier.effect}</p>
                      <button
                        type="button"
                        className={`btn-upgrade ${affordable ? 'is-ready' : ''}`}
                        onClick={() => buyUpgrade(u.key)}
                      >
                        Install · {nextTier.costMomentum} L · {nextTier.costBlanks} ¤
                      </button>
                    </>
                  ) : (
                    <p className="ok-text">★ Museum Masterwork Installed</p>
                  )}
                </div>
              );
            })}

            <div className="upgrade-card museum-card">
              <div className="upgrade-head">
                <strong>
                  <Sparkles size={14} aria-hidden="true" /> Museum Perpetual Exhibit
                </strong>
                <span className="lvl-badge">#{hud.stats.museumCertifications}</span>
              </div>
              <p className="upgrade-desc">
                Certify a movement at 80%+ efficiency with 2+ active clocks to archive it in the
                Museum and gain a permanent <strong>+0.5x</strong> Momentum &amp; Blanks multiplier.
              </p>
              <button
                type="button"
                className={`btn-upgrade ${
                  hud.efficiencyPct >= 80 && hud.resonance.activeClocks >= 2 ? 'is-ready' : ''
                }`}
                onClick={certifyMuseumEngine}
              >
                Certify Exhibit (Need ≥80% Q-Eff)
              </button>
            </div>
          </div>
        )}

        {rightTab === 'contracts' && (
          <div className="contracts-pane">
            {hud.milestones.map((m) => (
              <div key={m.id} className={`milestone-card ${m.completed ? 'is-done' : ''}`}>
                <span className="milestone-icon" aria-hidden="true">
                  {m.completed ? <CheckCircle2 size={16} /> : <Circle size={16} />}
                </span>
                <div>
                  <strong>{m.title}</strong>
                  <p>{m.description}</p>
                  <span className="milestone-reward">
                    Reward: +{m.rewardMomentum} L · +{m.rewardBlanks} ¤
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
