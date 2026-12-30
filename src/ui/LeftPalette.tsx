import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Cog,
  Disc,
  Hammer,
  MousePointer2,
  RotateCw,
  Trash2,
} from 'lucide-react';
import { BUILD_COSTS } from '../sim/presets';
import type { BuildTool } from '../sim/types';
import { useFoundryStore } from '../store/foundryStore';

interface ToolItem {
  id: BuildTool;
  name: string;
  shortTag?: string;
  subtitle: string;
  costText?: string;
  icon: typeof Cog;
  affordable?: boolean;
}

export function LeftPalette() {
  const hudMode = useFoundryStore((s) => s.hudMode);
  const leftExpanded = useFoundryStore((s) => s.leftExpanded);
  const setLeftExpanded = useFoundryStore((s) => s.setLeftExpanded);
  const activeTool = useFoundryStore((s) => s.activeTool);
  const setActiveTool = useFoundryStore((s) => s.setActiveTool);
  const hoverSnap = useFoundryStore((s) => s.hoverSnap);
  const hud = useFoundryStore((s) => s.hud);

  const canAfford = (key: keyof typeof BUILD_COSTS) => {
    const c = BUILD_COSTS[key];
    return hud.momentum >= c.momentum && hud.blanks >= c.blanks;
  };

  const tools: ToolItem[] = [
    {
      id: 'select',
      name: 'Inspect & Wind',
      subtitle: 'Click gears to tune or wind barrels',
      icon: MousePointer2,
      affordable: true,
    },
    {
      id: 'gear-12',
      name: BUILD_COSTS['gear-12'].label,
      shortTag: '12T',
      subtitle: 'High speed-up ratio',
      costText: `${BUILD_COSTS['gear-12'].momentum} L`,
      icon: Cog,
      affordable: canAfford('gear-12'),
    },
    {
      id: 'gear-20',
      name: BUILD_COSTS['gear-20'].label,
      shortTag: '20T',
      subtitle: 'Balanced brass transfer',
      costText: `${BUILD_COSTS['gear-20'].momentum} L`,
      icon: Cog,
      affordable: canAfford('gear-20'),
    },
    {
      id: 'gear-32',
      name: BUILD_COSTS['gear-32'].label,
      shortTag: '32T',
      subtitle: 'High torque reduction',
      costText: `${BUILD_COSTS['gear-32'].momentum} L · ${BUILD_COSTS['gear-32'].blanks} ¤`,
      icon: Cog,
      affordable: canAfford('gear-32'),
    },
    {
      id: 'flywheel',
      name: BUILD_COSTS.flywheel.label,
      subtitle: 'Harvests angular momentum L',
      costText: `${BUILD_COSTS.flywheel.momentum} L · ${BUILD_COSTS.flywheel.blanks} ¤`,
      icon: Disc,
      affordable: canAfford('flywheel'),
    },
    {
      id: 'escapement',
      name: BUILD_COSTS.escapement.label,
      subtitle: 'Pendulum clock (beats w/ 2+)',
      costText: `${BUILD_COSTS.escapement.momentum} L · ${BUILD_COSTS.escapement.blanks} ¤`,
      icon: Activity,
      affordable: canAfford('escapement'),
    },
    {
      id: 'mainspring',
      name: BUILD_COSTS.mainspring.label,
      subtitle: 'Wound drive torque source',
      costText: `${BUILD_COSTS.mainspring.momentum} L · ${BUILD_COSTS.mainspring.blanks} ¤`,
      icon: RotateCw,
      affordable: canAfford('mainspring'),
    },
    {
      id: 'press',
      name: BUILD_COSTS.press.label,
      subtitle: 'Stamps brass blanks (¤)',
      costText: `${BUILD_COSTS.press.momentum} L · ${BUILD_COSTS.press.blanks} ¤`,
      icon: Hammer,
      affordable: canAfford('press'),
    },
    {
      id: 'delete',
      name: 'Salvage Arbor',
      subtitle: 'Remove component (+12 L)',
      icon: Trash2,
      affordable: true,
    },
  ];

  // Minimal mode hides the component forge completely (only surface a jam alert if present)
  if (hudMode === 'minimal') {
    if (hud.jammedCount <= 0) return null;
    return (
      <aside className="left-alert-only" aria-label="Kinematic jam warning">
        <div className="snap-badge is-invalid" role="alert">
          <strong>⚠ JAM ({hud.jammedCount})</strong>
          <span>Switch to Compact/Full to salvage a wheel.</span>
        </div>
      </aside>
    );
  }

  const isRail = hudMode === 'compact' && !leftExpanded;

  if (isRail) {
    const activeItem = tools.find((t) => t.id === activeTool);
    return (
      <aside className="left-rail-wrap" aria-label="Horological component forge rail">
        <div className="left-rail">
          <button
            type="button"
            className="rail-expand-btn"
            onClick={() => setLeftExpanded(true)}
            aria-label="Expand Component Forge labels and costs"
            title={`Expand Component Forge (${hud.nodeCount} arbors)`}
          >
            <ChevronRight size={15} aria-hidden="true" />
          </button>

          <div className="rail-tool-list">
            {tools.map((t) => {
              const Icon = t.icon;
              const active = activeTool === t.id;
              const tooltip = t.costText
                ? `${t.name} (${t.costText}) — ${t.subtitle}`
                : `${t.name} — ${t.subtitle}`;
              return (
                <button
                  key={t.id}
                  type="button"
                  className={`rail-tool-btn ${active ? 'is-active' : ''} ${
                    t.affordable === false ? 'is-unaffordable' : ''
                  }`}
                  aria-pressed={active}
                  aria-label={tooltip}
                  title={tooltip}
                  onClick={() => setActiveTool(t.id)}
                >
                  <Icon size={16} aria-hidden="true" />
                  {t.shortTag && <span className="rail-tag">{t.shortTag}</span>}
                </button>
              );
            })}
          </div>
        </div>

        {(activeTool !== 'select' || hud.jammedCount > 0) && (
          <div className="rail-floating-notes">
            {activeItem && activeTool !== 'select' && (
              <div className="rail-active-pill">
                <strong>{activeItem.name}</strong>
                {activeItem.costText && <span className="tool-cost">{activeItem.costText}</span>}
              </div>
            )}

            {hoverSnap && activeTool !== 'select' && activeTool !== 'delete' && (
              <div className={`snap-badge ${hoverSnap.valid ? 'is-valid' : 'is-invalid'}`}>
                <strong>{hoverSnap.ratioLabel ?? 'ARBOR'}</strong>
                <span>
                  {hoverSnap.valid
                    ? hoverSnap.snapType === 'coaxial'
                      ? 'Upper bridge compound stack'
                      : hoverSnap.snapType === 'mesh'
                        ? 'Exact pitch-circle tangent mesh'
                        : 'Independent new clock arbor'
                    : hoverSnap.reason}
                </span>
              </div>
            )}

            {hud.jammedCount > 0 && (
              <div className="snap-badge is-invalid" role="alert">
                <strong>⚠ KINEMATIC JAM ({hud.jammedCount})</strong>
                <span>Odd gear loop detected — salvage one wheel.</span>
              </div>
            )}
          </div>
        )}
      </aside>
    );
  }

  return (
    <aside className="left-palette" aria-label="Horological component forge palette">
      <div className="panel-heading">
        <span>COMPONENT FORGE</span>
        <div className="panel-heading-right">
          <span className="mono-dim">{hud.nodeCount} arbors</span>
          {hudMode === 'compact' && (
            <button
              type="button"
              className="panel-collapse-btn"
              onClick={() => setLeftExpanded(false)}
              aria-label="Collapse Component Forge to icon rail"
              title="Collapse to slim rail"
            >
              <ChevronLeft size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="tool-list">
        {tools.map((t) => {
          const Icon = t.icon;
          const active = activeTool === t.id;
          return (
            <button
              key={t.id}
              type="button"
              className={`tool-card ${active ? 'is-active' : ''} ${
                t.affordable === false ? 'is-unaffordable' : ''
              }`}
              aria-pressed={active}
              onClick={() => setActiveTool(t.id)}
            >
              <span className="tool-icon" aria-hidden="true">
                <Icon size={16} />
              </span>
              <span className="tool-body">
                <span className="tool-top">
                  <strong>{t.name}</strong>
                  {t.costText && <span className="tool-cost">{t.costText}</span>}
                </span>
                <span className="tool-sub">{t.subtitle}</span>
              </span>
            </button>
          );
        })}
      </div>

      {hoverSnap && activeTool !== 'select' && activeTool !== 'delete' && (
        <div className={`snap-badge ${hoverSnap.valid ? 'is-valid' : 'is-invalid'}`}>
          <strong>{hoverSnap.ratioLabel ?? 'ARBOR'}</strong>
          <span>
            {hoverSnap.valid
              ? hoverSnap.snapType === 'coaxial'
                ? 'Upper bridge compound stack'
                : hoverSnap.snapType === 'mesh'
                  ? 'Exact pitch-circle tangent mesh'
                  : 'Independent new clock arbor'
              : hoverSnap.reason}
          </span>
        </div>
      )}

      {hud.jammedCount > 0 && (
        <div className="snap-badge is-invalid" role="alert">
          <strong>⚠ KINEMATIC JAM ({hud.jammedCount})</strong>
          <span>Odd gear loop detected — salvage one wheel to free the train.</span>
        </div>
      )}
    </aside>
  );
}
