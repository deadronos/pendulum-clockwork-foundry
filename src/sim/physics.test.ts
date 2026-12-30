import { describe, expect, it } from 'vitest';
import {
  computeSnapCandidate,
  rebuildTopology,
  stepFoundry,
  triggerResonancePulse,
} from './physics';
import { createInitialFoundryState, createNode } from './presets';
import { getPitchRadius } from './types';

describe('Pendulum Clockwork Foundry — RK4 Constraint Physics', () => {
  it('links meshed gears with exact inverse tooth ratio and detects jammed odd loops', () => {
    const r20 = getPitchRadius(20);
    const a = createNode({ id: 'g-1', kind: 'gear', x: 0, z: 0, teeth: 20 });
    const b = createNode({ id: 'g-2', kind: 'gear', x: r20 * 2, z: 0, teeth: 20 });
    // Place c equidistant from a and b -> equilateral triangle of 3 meshed gears = kinematic jam!
    const c = createNode({
      id: 'g-3',
      kind: 'gear',
      x: r20,
      z: Math.sqrt(3) * r20,
      teeth: 20,
    });

    const pairLinks = rebuildTopology([a, b]);
    expect(pairLinks).toHaveLength(1);
    expect(pairLinks[0]?.ratio).toBeCloseTo(-1, 5);
    expect(a.jammed).toBe(false);
    expect(b.jammed).toBe(false);

    const triLinks = rebuildTopology([a, b, c]);
    expect(triLinks).toHaveLength(3);
    expect(a.jammed).toBe(true);
    expect(b.jammed).toBe(true);
    expect(c.jammed).toBe(true);
  });

  it('reduces bearing drag with ruby jewels and air drag with vacuum chamber', () => {
    const baseline = createInitialFoundryState();
    baseline.links = rebuildTopology(baseline.nodes);
    for (let i = 0; i < 60; i += 1) {
      stepFoundry(baseline, 1 / 60);
    }

    const upgraded = createInitialFoundryState();
    upgraded.upgrades.jewelBearings = 3;
    upgraded.upgrades.vacuumChamber = 3;
    upgraded.links = rebuildTopology(upgraded.nodes);
    for (let i = 0; i < 60; i += 1) {
      stepFoundry(upgraded, 1 / 60);
    }

    expect(upgraded.totalBearingLoss).toBeLessThan(baseline.totalBearingLoss * 0.4);
    expect(upgraded.totalAirLoss).toBeLessThan(baseline.totalAirLoss * 0.15);
    expect(upgraded.efficiencyPct).toBeGreaterThan(baseline.efficiencyPct);
  });

  it('kick-starts a stalled foundry press via resonance pulse and mints brass blanks', () => {
    const state = createInitialFoundryState();
    state.links = rebuildTopology(state.nodes);

    const press = state.nodes.find((n) => n.kind === 'press')!;
    expect(press.stalled).toBe(true);

    // Run 90 frames (1.5s) WITHOUT resonance pulse: press should stay stalled waiting for breakaway!
    for (let i = 0; i < 90; i += 1) {
      stepFoundry(state, 1 / 60);
    }
    expect(press.stalled).toBe(true);

    // Run until constructive beat envelope opens, then tap resonance!
    let tapped = false;
    for (let i = 0; i < 600; i += 1) {
      stepFoundry(state, 1 / 60);
      if (!tapped && state.resonance.envelope >= 0.84) {
        const ev = triggerResonancePulse(state);
        expect(ev.intensity).toBeGreaterThanOrEqual(0.7);
        tapped = true;
      }
      if (tapped && !press.stalled && state.stats.totalBlanksMinted > 2.1) {
        break;
      }
    }

    expect(tapped).toBe(true);
    expect(press.stalled).toBe(false);
    expect(state.stats.pressesUnstuck).toBeGreaterThanOrEqual(1);
    expect(state.stats.totalBlanksMinted).toBeGreaterThan(2.1);
  });

  it('snaps new gears cleanly onto exact pitch-circle tangent distance', () => {
    const a = createNode({ id: 'g-1', kind: 'gear', x: 0, z: 0, teeth: 20 });
    const targetDist = getPitchRadius(20) + getPitchRadius(12);
    const snap = computeSnapCandidate([a], targetDist + 0.15, 0.05, 12);

    expect(snap.snapType).toBe('mesh');
    expect(snap.valid).toBe(true);
    expect(Math.hypot(snap.x - a.x, snap.z - a.z)).toBeCloseTo(targetDist, 4);
  });
});
