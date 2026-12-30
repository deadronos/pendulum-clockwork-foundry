import {
  type ClockNode,
  type FoundryState,
  type GearLink,
  PLATE_RADIUS,
  type SimEvent,
  type SnapCandidate,
  type UpgradeLevels,
  getPitchRadius,
} from './types';

const GRAVITY = 9.81;
const MESH_TOLERANCE = 0.085;
const COAXIAL_TOLERANCE = 0.14;
const MAX_HISTORY = 140;

export function getPressureAtm(vacuumLevel: number): number {
  const table = [1.0, 0.35, 0.08, 0.01];
  return table[Math.min(vacuumLevel, table.length - 1)] ?? 1.0;
}

export function getBearingFrictionScale(jewelLevel: number): number {
  const table = [1.0, 0.45, 0.22, 0.08];
  return table[Math.min(jewelLevel, table.length - 1)] ?? 1.0;
}

export function getThermalExpansionCoeff(compLevel: number): number {
  // Effective length expansion per degree C (amplified modestly for gameplay visibility)
  const table = [0.0085, 0.003, 0.001, 0.00025];
  return table[Math.min(compLevel, table.length - 1)] ?? 0.0085;
}

/**
 * Compute all valid gear-mesh and coaxial links between placed nodes.
 * Also assigns trainId, trainRatio, and detects kinematically jammed closed loops.
 */
export function rebuildTopology(nodes: ClockNode[]): GearLink[] {
  const links: GearLink[] = [];

  for (let i = 0; i < nodes.length; i += 1) {
    const a = nodes[i]!;
    for (let j = i + 1; j < nodes.length; j += 1) {
      const b = nodes[j]!;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const dist = Math.hypot(dx, dz);

      if (dist <= COAXIAL_TOLERANCE && a.layer !== b.layer) {
        links.push({ a: a.id, b: b.id, type: 'coaxial', ratio: 1 });
        continue;
      }

      if (a.layer === b.layer) {
        const targetDist = getPitchRadius(a.teeth) + getPitchRadius(b.teeth);
        if (Math.abs(dist - targetDist) <= MESH_TOLERANCE) {
          // Meshing gears rotate in opposite directions: omega_b = -(Z_a / Z_b) * omega_a
          links.push({
            a: a.id,
            b: b.id,
            type: 'mesh',
            ratio: -(a.teeth / b.teeth),
          });
        }
      }
    }
  }

  // Adjacency map
  const adj = new Map<string, { neighborId: string; ratio: number }[]>();
  const nodeMap = new Map<string, ClockNode>();
  for (const n of nodes) {
    adj.set(n.id, []);
    nodeMap.set(n.id, n);
    n.trainId = -1;
    n.trainRatio = 1;
    n.jammed = false;
  }

  for (const l of links) {
    // Note: Stalled presses engage via a breakaway clutch, so they receive torque from
    // their connected train without rigidly freezing the upstream escapement/flywheel!
    const nodeA = nodeMap.get(l.a);
    const nodeB = nodeMap.get(l.b);
    if (!nodeA || !nodeB) continue;
    adj.get(l.a)!.push({ neighborId: l.b, ratio: l.ratio });
    adj.get(l.b)!.push({ neighborId: l.a, ratio: 1 / l.ratio });
  }

  let currentTrainId = 0;
  for (const startNode of nodes) {
    if (startNode.trainId !== -1) continue;
    currentTrainId += 1;

    const queue: ClockNode[] = [startNode];
    const trainNodes: ClockNode[] = [];
    startNode.trainId = currentTrainId;
    startNode.trainRatio = 1;
    let trainJammed = false;

    while (queue.length > 0) {
      const curr = queue.shift()!;
      trainNodes.push(curr);
      const edges = adj.get(curr.id) ?? [];

      for (const edge of edges) {
        const next = nodeMap.get(edge.neighborId);
        if (!next) continue;
        const expectedRatio = curr.trainRatio * edge.ratio;
        if (next.trainId === -1) {
          next.trainId = currentTrainId;
          next.trainRatio = expectedRatio;
          queue.push(next);
        } else if (Math.abs(next.trainRatio - expectedRatio) > 0.02) {
          // Over-constrained incompatible gear loop!
          trainJammed = true;
        }
      }
    }

    if (trainJammed) {
      for (const tn of trainNodes) {
        tn.jammed = true;
      }
    }
  }

  return links;
}

/**
 * Find the best pitch-circle tangent snap or coaxial arbor snap near (rawX, rawZ).
 */
export function computeSnapCandidate(
  nodes: ClockNode[],
  rawX: number,
  rawZ: number,
  teeth: number,
  preferredLayer: 0 | 1 = 0,
): SnapCandidate {
  const newRadius = getPitchRadius(teeth);
  let bestCandidate: SnapCandidate | null = null;
  let bestDist = Infinity;

  // 1. Check coaxial snap onto an existing arbor on the opposite layer
  for (const n of nodes) {
    const distToCenter = Math.hypot(rawX - n.x, rawZ - n.z);
    if (distToCenter < 0.45) {
      const targetLayer: 0 | 1 = n.layer === 0 ? 1 : 0;
      const occupied = nodes.some(
        (other) => other.layer === targetLayer && Math.hypot(other.x - n.x, other.z - n.z) < 0.2,
      );
      if (!occupied) {
        const valid = !hasOverlap(nodes, n.x, n.z, newRadius, targetLayer);
        if (distToCenter < bestDist) {
          bestDist = distToCenter;
          bestCandidate = {
            x: n.x,
            z: n.z,
            layer: targetLayer,
            valid,
            snapType: 'coaxial',
            anchorId: n.id,
            ratioLabel: '1:1 COAXIAL',
            reason: valid ? undefined : 'Overlaps upper bridge gear',
          };
        }
      }
    }
  }

  // 2. Check pitch-circle tangent mesh snap against existing nodes
  for (const n of nodes) {
    const targetDist = getPitchRadius(n.teeth) + newRadius;
    const dx = rawX - n.x;
    const dz = rawZ - n.z;
    const d = Math.hypot(dx, dz);
    const snapGap = Math.abs(d - targetDist);

    if (snapGap < 0.82 && d > 0.01) {
      // Snap angle smoothly to 15-degree increments for clean horological layouts, or free angle if needed
      const rawAngle = Math.atan2(dz, dx);
      const snappedAngle = Math.round(rawAngle / (Math.PI / 12)) * (Math.PI / 12);
      const sx = n.x + Math.cos(snappedAngle) * targetDist;
      const sz = n.z + Math.sin(snappedAngle) * targetDist;

      const inPlate = Math.hypot(sx, sz) + newRadius <= PLATE_RADIUS;
      const noOverlap = !hasOverlap(nodes, sx, sz, newRadius, n.layer, n.id);
      const valid = inPlate && noOverlap;

      if (snapGap < bestDist) {
        bestDist = snapGap;
        const torqueRatio = teeth / n.teeth;
        const ratioLabel =
          torqueRatio > 1.05
            ? `${torqueRatio.toFixed(2)}:1 ↑TORQUE`
            : torqueRatio < 0.95
              ? `${(1 / torqueRatio).toFixed(2)}:1 ↑SPEED`
              : '1:1 MESH';

        bestCandidate = {
          x: sx,
          z: sz,
          layer: n.layer,
          valid,
          snapType: 'mesh',
          anchorId: n.id,
          ratioLabel,
          reason: !inPlate
            ? 'Outside brass movement plate'
            : !noOverlap
              ? 'Intersects another gear'
              : undefined,
        };
      }
    }
  }

  if (bestCandidate) return bestCandidate;

  // 3. Free placement on plate (great for starting a new independent clock oscillator!)
  const inPlate = Math.hypot(rawX, rawZ) + newRadius <= PLATE_RADIUS;
  const noOverlap = !hasOverlap(nodes, rawX, rawZ, newRadius, preferredLayer);
  return {
    x: rawX,
    z: rawZ,
    layer: preferredLayer,
    valid: inPlate && noOverlap,
    snapType: 'free',
    ratioLabel: 'NEW ARBOR',
    reason: !inPlate
      ? 'Outside brass movement plate'
      : !noOverlap
        ? 'Too close to existing gear'
        : undefined,
  };
}

function hasOverlap(
  nodes: ClockNode[],
  x: number,
  z: number,
  radius: number,
  layer: 0 | 1,
  ignoreMeshId?: string,
): boolean {
  for (const n of nodes) {
    if (n.layer !== layer) continue;
    const d = Math.hypot(x - n.x, z - n.z);
    const minDist = getPitchRadius(n.teeth) + radius;
    if (n.id === ignoreMeshId) {
      if (d < minDist - MESH_TOLERANCE) return true;
    } else if (d < minDist - 0.04) {
      return true;
    }
  }
  return false;
}

/**
 * RK4 single-pendulum derivative: d[theta, omega]/dt
 */
function pendulumDeriv(
  theta: number,
  omega: number,
  effLength: number,
  mass: number,
  pressureAtm: number,
  bearingScale: number,
  impulseTorque: number,
  couplingTorque: number,
): [number, number] {
  const inertia = Math.max(0.08, mass * effLength * effLength);
  const gravityTerm = -(GRAVITY / effLength) * Math.sin(theta);
  // Quadratic aerodynamic drag on pendulum bob + rod, scaled by chamber pressure
  const airDrag = -0.14 * pressureAtm * (0.5 + 0.35 * Math.cbrt(mass)) * omega * Math.abs(omega);
  // Pivot viscous damping, reduced dramatically by ruby/diamond bearings
  const pivotDrag = -0.052 * bearingScale * omega;
  const driveAccel = (impulseTorque + couplingTorque) / inertia;
  return [omega, gravityTerm + airDrag + pivotDrag + driveAccel];
}

/**
 * Classify frequency ratio between two active pendulums for harmonic phase-lock display.
 */
function classifyHarmonicRatio(f1: number, f2: number): { label: string; proximity: number } {
  const hi = Math.max(f1, f2);
  const lo = Math.max(0.01, Math.min(f1, f2));
  const ratio = hi / lo;

  const targets: [number, string][] = [
    [1.0, '1:1 UNISON'],
    [1.25, '5:4 THIRD'],
    [1.333, '4:3 FOURTH'],
    [1.5, '3:2 FIFTH'],
    [2.0, '2:1 OCTAVE'],
  ];

  let bestLabel = 'FREE BEAT';
  let bestProximity = 0;

  for (const [t, name] of targets) {
    const err = Math.abs(ratio - t) / t;
    const prox = Math.max(0, 1 - err / 0.08);
    if (prox > bestProximity) {
      bestProximity = prox;
      if (prox > 0.35) bestLabel = name;
    }
  }
  return { label: bestLabel, proximity: bestProximity };
}

/**
 * Advance the entire horological simulation by `dt` seconds using 8 RK4 substeps.
 * Mutates `state` in place for zero-GC 60fps performance and returns triggered audio/visual events.
 */
export function stepFoundry(state: FoundryState, rawDt: number): SimEvent[] {
  const dt = Math.min(rawDt, 0.05);
  if (dt <= 0) return [];

  const events: SimEvent[] = [];
  const substeps = 8;
  const h = dt / substeps;

  const upgrades: UpgradeLevels = state.upgrades;
  const pressureAtm = getPressureAtm(upgrades.vacuumChamber);
  const bearingScale = getBearingFrictionScale(upgrades.jewelBearings);
  const thermalCoeff = getThermalExpansionCoeff(upgrades.bimetallicComp);
  state.pressureAtm = pressureAtm;

  // Ambient workshop temperature oscillates gently + warms slightly from active presses
  const runningPresses = state.nodes.filter((n) => n.kind === 'press' && !n.stalled).length;
  const heatWave =
    Math.sin(state.time * 0.14) * 3.8 + Math.sin(state.time * 0.053) * 2.2 + runningPresses * 1.6;
  state.ambientTempC = state.baseTempC + heatWave;
  const deltaTemp = state.ambientTempC - 20.0;

  // Group nodes by trainId
  const trainMap = new Map<number, ClockNode[]>();
  for (const n of state.nodes) {
    let arr = trainMap.get(n.trainId);
    if (!arr) {
      arr = [];
      trainMap.set(n.trainId, arr);
    }
    arr.push(n);
  }

  // Decay timers
  if (state.resonance.surgeTimer > 0) {
    state.resonance.surgeTimer = Math.max(0, state.resonance.surgeTimer - dt);
    if (state.resonance.surgeTimer === 0) state.resonance.surgeStrength = 1;
  }
  if (state.resonance.feedbackTimer > 0) {
    state.resonance.feedbackTimer = Math.max(0, state.resonance.feedbackTimer - dt);
    if (state.resonance.feedbackTimer === 0) state.resonance.lastFeedback = '';
  }

  const escapements = state.nodes.filter((n) => n.kind === 'escapement');
  let frameMomentumGain = 0;
  let frameBlanksGain = 0;

  for (let s = 0; s < substeps; s += 1) {
    state.time += h;

    // 1. Auto-remontoire mainspring winding
    const autoWindRate =
      upgrades.autoRemontoire === 3
        ? 0.18
        : upgrades.autoRemontoire === 2
          ? 0.065
          : upgrades.autoRemontoire === 1
            ? 0.028
            : 0;
    const remontoireTorqueBoost = upgrades.autoRemontoire >= 2 ? 1.15 : 1.0;

    for (const n of state.nodes) {
      if (n.kind === 'mainspring' && autoWindRate > 0) {
        n.winding = Math.min(1, n.winding + autoWindRate * h);
      }
      if (n.tickFlash > 0) n.tickFlash = Math.max(0, n.tickFlash - h);
      if (n.stampFlash > 0) n.stampFlash = Math.max(0, n.stampFlash - h);
    }

    // 2. Step each pendulum with RK4 + weak Huygens chassis sympathetic coupling
    // Compute average normalized pendulum phase velocity for chassis sympathetic coupling
    let chassisRecoil = 0;
    for (const esc of escapements) {
      chassisRecoil += esc.pendulumMass * Math.sin(esc.pendulumAngle);
    }
    const couplingGain = escapements.length >= 2 ? 0.08 + upgrades.resonanceHarvester * 0.05 : 0;

    // Track escapement impulses delivered to trains this substep
    const escImpulseTorque = new Map<string, number>();

    for (const esc of escapements) {
      // Check if this escapement's train has a wound mainspring (or residual flywheel momentum)
      const trainNodes = trainMap.get(esc.trainId) ?? [esc];
      const trainDriveAvail = trainNodes.some(
        (tn) =>
          (tn.kind === 'mainspring' && tn.winding > 0.005) ||
          (tn.kind === 'flywheel' && Math.abs(tn.omega) > 0.35),
      );

      const effLength = Math.max(0.28, esc.pendulumLength * (1 + thermalCoeff * deltaTemp));
      esc.naturalHz = Math.sqrt(GRAVITY / effLength) / (2 * Math.PI);

      // Anchor escapement impulse: pushes pendulum in its direction of motion through dead-zone
      const inImpulseZone = Math.abs(esc.pendulumAngle) < 0.14;
      const targetAmp = 0.38;
      const ampDeficit = Math.max(0, targetAmp - Math.abs(esc.pendulumAngle));
      const sustainImpulse =
        trainDriveAvail && inImpulseZone && !esc.jammed
          ? Math.sign(esc.pendulumOmega || esc.palletSide) *
            (0.95 + 0.55 * esc.pendulumMass) *
            (0.6 + ampDeficit)
          : 0;

      // Weak sympathetic coupling through the shared brass mainplate
      const couplingTorque =
        escapements.length >= 2 ? -couplingGain * (chassisRecoil / escapements.length) : 0;

      // RK4 integration
      const th0 = esc.pendulumAngle;
      const om0 = esc.pendulumOmega;
      const [k1t, k1o] = pendulumDeriv(
        th0,
        om0,
        effLength,
        esc.pendulumMass,
        pressureAtm,
        bearingScale,
        sustainImpulse,
        couplingTorque,
      );
      const [k2t, k2o] = pendulumDeriv(
        th0 + 0.5 * h * k1t,
        om0 + 0.5 * h * k1o,
        effLength,
        esc.pendulumMass,
        pressureAtm,
        bearingScale,
        sustainImpulse,
        couplingTorque,
      );
      const [k3t, k3o] = pendulumDeriv(
        th0 + 0.5 * h * k2t,
        om0 + 0.5 * h * k2o,
        effLength,
        esc.pendulumMass,
        pressureAtm,
        bearingScale,
        sustainImpulse,
        couplingTorque,
      );
      const [k4t, k4o] = pendulumDeriv(
        th0 + h * k3t,
        om0 + h * k3o,
        effLength,
        esc.pendulumMass,
        pressureAtm,
        bearingScale,
        sustainImpulse,
        couplingTorque,
      );

      esc.pendulumAngle = th0 + (h / 6) * (k1t + 2 * k2t + 2 * k3t + k4t);
      esc.pendulumOmega = om0 + (h / 6) * (k1o + 2 * k2o + 2 * k3o + k4o);

      // Gentle amplitude limiter (mechanical banking pins on anchor escapement)
      if (Math.abs(esc.pendulumAngle) > 0.62) {
        esc.pendulumAngle = Math.sign(esc.pendulumAngle) * 0.62;
        esc.pendulumOmega *= -0.45;
      }

      // Compute phase in [0, 2pi)
      const omega0 = Math.sqrt(GRAVITY / effLength);
      const rawPhase = Math.atan2(-esc.pendulumOmega / omega0, esc.pendulumAngle);
      esc.phase = rawPhase < 0 ? rawPhase + Math.PI * 2 : rawPhase;

      // Detect pallet zero-crossing -> discrete tick / tock impulse!
      const crossedToRight = th0 <= 0 && esc.pendulumAngle > 0;
      const crossedToLeft = th0 >= 0 && esc.pendulumAngle < 0;

      if ((crossedToRight || crossedToLeft) && Math.abs(esc.pendulumOmega) > 0.12) {
        esc.palletSide = crossedToRight ? 1 : -1;
        esc.tickFlash = 0.24;
        state.stats.totalTicks += 1;

        // Heavier pendulum -> higher regulated torque impulse per tick!
        // Lighter escapement -> faster tick rate, quicker response!
        const pulseTorque =
          (2.2 + 2.4 * esc.pendulumMass) * Math.min(1.4, Math.abs(esc.pendulumOmega));
        escImpulseTorque.set(esc.id, pulseTorque);

        if (s === 0 || events.length < 4) {
          events.push({
            type: crossedToRight ? 'tick' : 'tock',
            nodeId: esc.id,
            intensity: Math.min(1, 0.35 + esc.pendulumMass * 0.22),
            pitch: 1.35 - Math.min(0.75, esc.pendulumMass * 0.18),
          });
        }
      }

      // Continuous regulated torque coupling proportional to pendulum kinetic energy
      const steadyReg =
        trainDriveAvail && Math.abs(esc.pendulumOmega) > 0.08
          ? 0.9 + 1.15 * esc.pendulumMass * Math.min(1.2, Math.abs(esc.pendulumOmega))
          : 0;
      escImpulseTorque.set(esc.id, (escImpulseTorque.get(esc.id) ?? 0) + steadyReg);
    }

    // 3. Solve each coupled gear train analytically via reflected inertia & reflected torque
    const surgeMult = state.resonance.surgeTimer > 0 ? state.resonance.surgeStrength : 1.0;

    for (const trainNodes of trainMap.values()) {
      const root = trainNodes[0];
      if (!root) continue;

      if (root.jammed) {
        for (const n of trainNodes) {
          n.omega = 0;
          n.torque = 0;
          n.angularMomentum = 0;
        }
        continue;
      }

      // Separate active rotating nodes from currently-stalled presses (which slip on clutch until breakaway)
      const activeNodes = trainNodes.filter((n) => !(n.kind === 'press' && n.stalled));
      const stalledPresses = trainNodes.filter((n) => n.kind === 'press' && n.stalled);

      if (activeNodes.length === 0) continue;

      // Determine canonical train direction from mainsprings/escapements so torques add constructively
      const rootOmega = root.omega;

      let effInertia = 0;
      let effTorque = 0;
      let trainRawDriveTorque = 0;

      for (const n of activeNodes) {
        const r = n.trainRatio;
        const r2 = r * r;
        const w = rootOmega * r;
        effInertia += n.inertia * r2;

        let nodeTorque = 0;

        // Mainspring drive
        if (n.kind === 'mainspring' && n.winding > 0.002) {
          const driveDir = Math.sign(r) || 1;
          const tSpring =
            driveDir *
            n.springTorque *
            (0.45 + 0.55 * n.winding) *
            remontoireTorqueBoost *
            surgeMult;
          nodeTorque += tSpring;
          trainRawDriveTorque += Math.abs(tSpring * r);

          // Unwind proportionally to mechanical work delivered
          const drain = (0.0045 + Math.abs(w) * 0.0038) * h;
          n.winding = Math.max(0, n.winding - drain);
        }

        // Escapement impulse torque (metered in direction of train rotation or drive)
        if (n.kind === 'escapement') {
          const imp = escImpulseTorque.get(n.id) ?? 0;
          const driveDir = Math.sign(r) || 1;
          const tEsc = driveDir * imp * surgeMult;
          nodeTorque += tEsc;
          trainRawDriveTorque += Math.abs(tEsc * r);

          // Escapement also regulates runaway speed (smoothly caps angular velocity based on naturalHz)
          const targetOmega = driveDir * (n.naturalHz * Math.PI * 2.2) * Math.min(2.2, surgeMult);
          const regTorque = (targetOmega - w) * (0.9 + 0.5 * n.pendulumMass);
          nodeTorque += regTorque;
        }

        // Running foundry press kinetic load
        if (n.kind === 'press' && !n.stalled) {
          const load = n.kineticTorque;
          if (Math.abs(w) > 0.05) {
            nodeTorque -= Math.sign(w) * load;
          }
          // If the press drops too slow, static friction re-grips it!
          if (
            Math.abs(w) < 0.14 &&
            surgeMult <= 1.05 &&
            trainRawDriveTorque < n.breakawayTorque * 0.45
          ) {
            n.stalled = true;
            n.strainLevel = 0.5;
          }
        }

        // Bearing friction (Coulomb + viscous), cut sharply by Ruby/Diamond/Magnetic bearings
        const radius = getPitchRadius(n.teeth);
        const coulomb = (0.14 + 0.06 * n.inertia) * bearingScale;
        const viscous = (0.11 + 0.05 * n.inertia) * bearingScale;
        const bearingDrag = Math.abs(w) > 0.01 ? -Math.sign(w) * coulomb - viscous * w : 0;

        // Air resistance (scales with R^3 and chamber pressureAtm)
        const airCoeff =
          (n.kind === 'flywheel' ? 0.16 : 0.09) * pressureAtm * Math.pow(radius, 2.6);
        const airDrag = -airCoeff * w * Math.abs(w);

        nodeTorque += bearingDrag + airDrag;

        n.torque = nodeTorque;
        n.bearingLoss = Math.abs(bearingDrag * w);
        n.airLoss = Math.abs(airDrag * w);

        effTorque += nodeTorque * r;
      }

      // Apply coupled train angular acceleration
      const safeInertia = Math.max(0.2, effInertia);
      let nextRootOmega = rootOmega + (effTorque / safeInertia) * h;

      // Prevent tiny Coulomb jitter near zero
      if (Math.abs(nextRootOmega) < 0.015 && Math.abs(effTorque) < 0.15) {
        nextRootOmega = 0;
      }
      // Reasonable top speed cap for visual clarity
      nextRootOmega = Math.max(-18, Math.min(18, nextRootOmega));

      // Propagate exact constrained angle & velocity to every active node in the train
      for (const n of activeNodes) {
        n.omega = nextRootOmega * n.trainRatio;
        n.angle += n.omega * h;
        n.angularMomentum = Math.abs(n.inertia * n.omega);

        // Harvest angular momentum from flywheels (primary) and spinning wheels (secondary)
        const harvestFactor =
          n.kind === 'flywheel'
            ? 0.42
            : n.kind === 'gear'
              ? 0.06
              : n.kind === 'escapement'
                ? 0.08
                : 0.04;
        frameMomentumGain += n.angularMomentum * harvestFactor * state.stats.masteryMultiplier * h;

        // Advance running Foundry Press stamping stroke
        if (n.kind === 'press' && !n.stalled) {
          n.strainLevel = 0;
          const prevStroke = Math.floor(n.strokeProgress);
          n.strokeProgress += (Math.abs(n.omega) / (Math.PI * 2)) * h;
          const nextStroke = Math.floor(n.strokeProgress);
          if (nextStroke > prevStroke) {
            const minted = n.blankYield * state.stats.masteryMultiplier;
            frameBlanksGain += minted;
            n.stampFlash = 0.35;
            events.push({
              type: 'stamp',
              nodeId: n.id,
              intensity: 0.9,
              pitch: n.pressTier === 'tourbillon' ? 0.72 : n.pressTier === 'broach' ? 0.88 : 1.05,
            });
          }
        }
      }

      // Check stalled presses attached to this train: compute available torque delivered at their arbor!
      for (const press of stalledPresses) {
        // Torque delivered to the press scales with train torque, flywheel inertia kinetic punch,
        // gear reduction ratio (1 / |trainRatio| means larger press teeth multiply torque!), and surge!
        const gearAdvantage = Math.max(0.5, 1 / Math.max(0.2, Math.abs(press.trainRatio)));
        const trainAngularMom = activeNodes.reduce((acc, a) => acc + a.angularMomentum, 0);
        const appliedTorque =
          (trainRawDriveTorque * 0.22 + trainAngularMom * 0.12) *
          Math.min(2.6, gearAdvantage) *
          surgeMult;

        press.omega = 0;
        press.torque = appliedTorque;
        press.angularMomentum = 0;
        press.bearingLoss = 0;
        press.airLoss = 0;
        press.strainLevel = Math.min(1, appliedTorque / press.breakawayTorque);

        if (appliedTorque >= press.breakawayTorque) {
          press.stalled = false;
          press.strainLevel = 0;
          press.stampFlash = 0.45;
          // Give the press a clean kick into the train's velocity!
          press.omega = nextRootOmega * press.trainRatio;
          state.stats.pressesUnstuck += 1;
          events.push({
            type: 'unstick',
            nodeId: press.id,
            intensity: 1.0,
          });
        }
      }
    }
  }

  // 4. Phase-Lock & Beat-Frequency Interference Analysis across all active pendulums
  const activePendulums = escapements.filter(
    (e) => Math.abs(e.pendulumAngle) > 0.04 || Math.abs(e.pendulumOmega) > 0.08,
  );
  state.resonance.activeClocks = activePendulums.length;

  let envelope = 0;
  let beatHz = 0;
  let lockQuality = 0;
  let lockLabel = activePendulums.length < 2 ? 'ADD 2ND CLOCK' : 'SYNCING';

  const waves: number[] = [];
  if (activePendulums.length >= 2) {
    let sumCos = 0;
    let sumSin = 0;
    for (const p of activePendulums) {
      const w = Math.cos(p.phase);
      waves.push(w);
      sumCos += w;
      sumSin += Math.sin(p.phase);
    }
    // Kuramoto order parameter R in [0, 1] measures instantaneous phase alignment!
    const kuramotoR = Math.hypot(sumCos, sumSin) / activePendulums.length;
    // Constructive interference peak when pendulums swing together through apex/zero
    const alignmentWave = Math.abs(sumCos / activePendulums.length);
    envelope = Math.min(1, 0.55 * alignmentWave + 0.45 * kuramotoR);

    // Beat frequency between first two primary clocks
    const p0 = activePendulums[0]!;
    const p1 = activePendulums[1]!;
    beatHz = Math.abs(p0.naturalHz - p1.naturalHz);

    const harmonic = classifyHarmonicRatio(p0.naturalHz, p1.naturalHz);
    lockLabel = harmonic.label;
    lockQuality = Math.min(1, 0.5 * harmonic.proximity + 0.5 * kuramotoR);
  } else if (activePendulums.length === 1) {
    const p0 = activePendulums[0]!;
    waves.push(Math.cos(p0.phase));
    envelope = Math.abs(Math.cos(p0.phase)) * 0.45;
    beatHz = p0.naturalHz;
  }

  const windowThreshold = upgrades.bimetallicComp >= 3 ? 0.72 : 0.78;
  const wasOpen = state.resonance.windowOpen;
  state.resonance.envelope = envelope;
  state.resonance.beatHz = beatHz;
  state.resonance.lockQuality = lockQuality;
  state.resonance.lockLabel = lockLabel;
  state.resonance.windowOpen = activePendulums.length >= 2 && envelope >= windowThreshold;

  // Passive Sympathetic Harvester auto-pulse on rising edge of peak window
  if (
    !wasOpen &&
    state.resonance.windowOpen &&
    upgrades.resonanceHarvester > 0 &&
    state.resonance.surgeTimer < 0.2
  ) {
    const eff = upgrades.resonanceHarvester >= 2 ? 0.9 : 0.6;
    state.resonance.surgeTimer = 1.6;
    state.resonance.surgeStrength = 1 + 1.8 * eff;
    state.resonance.lastFeedback = 'AUTO-PULSE';
    state.resonance.feedbackTimer = 0.8;
    const bonusL = (4 + state.totalAngularMomentum * 0.25) * eff * state.stats.masteryMultiplier;
    frameMomentumGain += bonusL;
    events.push({ type: 'resonance', intensity: 0.45, pitch: 0.92 });
  }

  // Record oscilloscope sample (~30Hz resolution)
  const lastHist = state.resonance.history[state.resonance.history.length - 1];
  if (!lastHist || state.time - lastHist.t >= 0.032) {
    state.resonance.history.push({
      t: state.time,
      envelope,
      waves: waves.slice(0, 3),
      peak: state.resonance.windowOpen,
    });
    if (state.resonance.history.length > MAX_HISTORY) {
      state.resonance.history.shift();
    }
  }

  // 5. Aggregate telemetry & update currencies
  let totalL = 0;
  let totalE = 0;
  let totalBear = 0;
  let totalAir = 0;
  for (const n of state.nodes) {
    totalL += n.angularMomentum;
    totalE += 0.5 * n.inertia * n.omega * n.omega;
    totalBear += n.bearingLoss;
    totalAir += n.airLoss;
  }

  state.totalAngularMomentum = totalL;
  state.totalKineticEnergy = totalE;
  state.totalBearingLoss = totalBear;
  state.totalAirLoss = totalAir;

  // Mechanical Q / Efficiency metric: ratio of useful kinetic energy vs drag dissipation
  const dragPower = totalBear + totalAir;
  const rawEff =
    totalE > 0.05
      ? (totalE / (totalE + dragPower * 1.45)) * 100
      : Math.max(0, 100 - bearingScale * 50);
  state.efficiencyPct = Math.max(5, Math.min(99.4, rawEff));

  state.momentum += frameMomentumGain;
  state.blanks += frameBlanksGain;
  state.stats.totalMomentumEarned += frameMomentumGain;
  state.stats.totalBlanksMinted += frameBlanksGain;

  // Smooth rates
  const instantRateL = frameMomentumGain / dt;
  const instantRateBlanks = (frameBlanksGain / dt) * 60;
  state.momentumRate = state.momentumRate * 0.92 + instantRateL * 0.08;
  state.blanksPerMin = state.blanksPerMin * 0.94 + instantRateBlanks * 0.06;

  // 6. Check milestones
  checkMilestones(state);

  return events;
}

/**
 * Trigger a manual Resonance Pulse tap!
 * Rewards timing inside the constructive beat window with a massive torque surge to kick-start stalled presses.
 */
export function triggerResonancePulse(state: FoundryState): SimEvent {
  const { resonance, upgrades } = state;

  if (resonance.activeClocks < 2) {
    resonance.lastFeedback = 'EARLY/LATE';
    resonance.feedbackTimer = 1.0;
    resonance.streak = 0;
    return { type: 'resonance', intensity: 0.2, pitch: 0.6 };
  }

  const harvesterManualBonus = upgrades.resonanceHarvester >= 2 ? 1.4 : 1.0;

  if (resonance.envelope >= 0.84) {
    resonance.streak += 1;
    state.stats.perfectPulses += 1;
    const streakBoost = Math.min(2.0, 1 + resonance.streak * 0.12);
    resonance.surgeStrength = 3.8 * streakBoost * harvesterManualBonus;
    resonance.surgeTimer = 2.6;
    resonance.lastFeedback = 'PERFECT';
    resonance.feedbackTimer = 1.4;

    const pulseReward =
      (10 + state.totalAngularMomentum * 0.45) * streakBoost * state.stats.masteryMultiplier;
    state.momentum += pulseReward;
    state.stats.totalMomentumEarned += pulseReward;

    checkMilestones(state);
    return {
      type: 'resonance',
      intensity: 1.0,
      pitch: 1.0 + Math.min(0.4, resonance.streak * 0.05),
    };
  }

  if (resonance.envelope >= 0.66) {
    resonance.streak += 1;
    resonance.surgeStrength = 2.35 * harvesterManualBonus;
    resonance.surgeTimer = 1.8;
    resonance.lastFeedback = 'GOOD';
    resonance.feedbackTimer = 1.2;

    const pulseReward = (5 + state.totalAngularMomentum * 0.22) * state.stats.masteryMultiplier;
    state.momentum += pulseReward;
    state.stats.totalMomentumEarned += pulseReward;

    checkMilestones(state);
    return { type: 'resonance', intensity: 0.7, pitch: 0.92 };
  }

  // Missed beat window — small sympathetic nudge, resets streak
  resonance.streak = 0;
  resonance.surgeStrength = 1.25;
  resonance.surgeTimer = 0.5;
  resonance.lastFeedback = 'EARLY/LATE';
  resonance.feedbackTimer = 1.0;
  return { type: 'resonance', intensity: 0.25, pitch: 0.65 };
}

/**
 * Hand-wind all mainsprings (or one targeted mainspring) and give idle pendulums a starting nudge.
 */
export function windMainsprings(state: FoundryState, targetId?: string): SimEvent {
  let wound = false;
  for (const n of state.nodes) {
    if (n.kind === 'mainspring' && (!targetId || n.id === targetId)) {
      n.winding = Math.min(1, n.winding + 0.28);
      wound = true;
    }
    // Also nudge any stopped pendulums if the user winds the movement
    if (
      n.kind === 'escapement' &&
      Math.abs(n.pendulumAngle) < 0.08 &&
      Math.abs(n.pendulumOmega) < 0.15
    ) {
      n.pendulumAngle = 0.34;
    }
  }
  return { type: 'wind', intensity: wound ? 0.85 : 0.3 };
}

function checkMilestones(state: FoundryState): void {
  for (const m of state.milestones) {
    if (m.completed) continue;
    let done = false;
    switch (m.id) {
      case 'first-resonance':
        done = state.stats.perfectPulses >= 1 || state.resonance.streak >= 1;
        break;
      case 'unstick-press':
        done = state.stats.pressesUnstuck >= 1;
        break;
      case 'mint-ten':
        done = state.stats.totalBlanksMinted >= 12;
        break;
      case 'jewel-craft':
        done = state.upgrades.jewelBearings >= 1;
        break;
      case 'vacuum-seal':
        done = state.upgrades.vacuumChamber >= 1;
        break;
      case 'museum-grade':
        done = state.efficiencyPct >= 82 && state.resonance.activeClocks >= 2;
        break;
    }
    if (done) {
      m.completed = true;
      state.blanks += m.rewardBlanks;
      state.momentum += m.rewardMomentum;
      state.stats.totalBlanksMinted += m.rewardBlanks;
      state.stats.totalMomentumEarned += m.rewardMomentum;
    }
  }
}
