import { Activity, Cog, Disc, Hammer, MousePointer2, RotateCw, Trash2 } from 'lucide-react';
import { BUILD_COSTS } from '../sim/presets';
import type { BuildTool } from '../sim/types';
import { useFoundryStore } from '../store/foundryStore';

interface ToolItem {
  id: BuildTool;
  name: string;
  subtitle: string;
  costText?: string;
  icon: typeof Cog;
  affordable?: boolean;
}

export function LeftPalette() {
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
      subtitle: 'High speed-up ratio',
      costText: `${BUILD_COSTS['gear-12'].momentum} L`,
      icon: Cog,
      affordable: canAfford('gear-12'),
    },
    {
      id: 'gear-20',
      name: BUILD_COSTS['gear-20'].label,
      subtitle: 'Balanced brass transfer',
      costText: `${BUILD_COSTS['gear-20'].momentum} L`,
      icon: Cog,
      affordable: canAfford('gear-20'),
    },
    {
      id: 'gear-32',
      name: BUILD_COSTS['gear-32'].label,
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

  return (
    <aside className="left-palette" aria-label="Horological component forge palette">
      <div className="panel-heading">
        <span>COMPONENT FORGE</span>
        <span className="mono-dim">{hud.nodeCount} arbors</span>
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
