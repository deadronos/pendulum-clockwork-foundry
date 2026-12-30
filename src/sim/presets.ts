import {
  type ClockNode,
  type ComponentKind,
  type FoundryState,
  type Milestone,
  type PressTier,
  type UpgradeLevels,
  getPitchRadius,
} from './types';

let idCounter = 1;

export function nextNodeId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${idCounter}`;
}

export function syncIdCounter(nodes: ClockNode[]): void {
  for (const n of nodes) {
    const match = /-(\d+)$/.exec(n.id);
    if (match?.[1]) {
      const val = Number.parseInt(match[1], 10);
      if (val >= idCounter) idCounter = val + 1;
    }
  }
}

export interface ComponentCost {
  momentum: number;
  blanks: number;
  label: string;
  shortDesc: string;
  teeth: number;
  kind: ComponentKind;
}

export const BUILD_COSTS: Record<
  Exclude<
    'gear-12' | 'gear-20' | 'gear-32' | 'flywheel' | 'escapement' | 'mainspring' | 'press',
    never
  >,
  ComponentCost
> = {
  'gear-12': {
    kind: 'gear',
    teeth: 12,
    momentum: 12,
    blanks: 0,
    label: '12T Pinion',
    shortDesc: 'Fast speed-up pinion gear',
  },
  'gear-20': {
    kind: 'gear',
    teeth: 20,
    momentum: 18,
    blanks: 0,
    label: '20T Brass Wheel',
    shortDesc: 'Balanced transfer wheel',
  },
  'gear-32': {
    kind: 'gear',
    teeth: 32,
    momentum: 28,
    blanks: 1,
    label: '32T Great Wheel',
    shortDesc: 'High torque reduction gear',
  },
  flywheel: {
    kind: 'flywheel',
    teeth: 24,
    momentum: 40,
    blanks: 2,
    label: 'Brass Flywheel',
    shortDesc: 'Stores angular momentum & harvests L',
  },
  escapement: {
    kind: 'escapement',
    teeth: 16,
    momentum: 55,
    blanks: 3,
    label: 'Escapement',
    shortDesc: 'Pendulum clock; pair 2+ for beat pulses',
  },
  mainspring: {
    kind: 'mainspring',
    teeth: 24,
    momentum: 45,
    blanks: 2,
    label: 'Mainspring Barrel',
    shortDesc: 'Wound torque reservoir for gear trains',
  },
  press: {
    kind: 'press',
    teeth: 28,
    momentum: 75,
    blanks: 4,
    label: 'Foundry Press',
    shortDesc: 'Stamps brass blanks (needs breakaway pulse)',
  },
};

export interface UpgradeDef {
  key: keyof UpgradeLevels;
  name: string;
  maxLevel: number;
  tiers: {
    label: string;
    effect: string;
    costBlanks: number;
    costMomentum: number;
  }[];
}

export const UPGRADE_DEFS: UpgradeDef[] = [
  {
    key: 'jewelBearings',
    name: 'Jeweled Bearings',
    maxLevel: 3,
    tiers: [
      {
        label: 'Synthetic Ruby Pivots',
        effect: '-55% bearing drag & crimson ruby arbors',
        costBlanks: 6,
        costMomentum: 60,
      },
      {
        label: 'Diamond Cap Endstones',
        effect: '-78% bearing drag & gold chaton settings',
        costBlanks: 18,
        costMomentum: 180,
      },
      {
        label: 'Magnetic Levitation Pivots',
        effect: '-92% bearing drag (museum frictionless)',
        costBlanks: 45,
        costMomentum: 420,
      },
    ],
  },
  {
    key: 'vacuumChamber',
    name: 'Vacuum Bell Chamber',
    maxLevel: 3,
    tiers: [
      {
        label: 'Sealed Glass Bell (0.35 atm)',
        effect: '-65% aerodynamic drag on pendulums & flywheels',
        costBlanks: 8,
        costMomentum: 90,
      },
      {
        label: 'Rotary Vane Vacuum (0.08 atm)',
        effect: '-90% air resistance & brass manometer seal',
        costBlanks: 24,
        costMomentum: 240,
      },
      {
        label: 'Cryo-Museum Vacuum (0.01 atm)',
        effect: '-98% air drag — near-perpetual swing',
        costBlanks: 55,
        costMomentum: 520,
      },
    ],
  },
  {
    key: 'bimetallicComp',
    name: 'Bimetallic Compensation',
    maxLevel: 3,
    tiers: [
      {
        label: 'Brass-Steel Gridiron Rod',
        effect: '-65% thermal frequency drift during heat waves',
        costBlanks: 10,
        costMomentum: 100,
      },
      {
        label: 'Invar Nickel-Steel Rod',
        effect: '-88% thermal drift — tight Huygens phase-lock',
        costBlanks: 26,
        costMomentum: 260,
      },
      {
        label: 'Isochronous Chronometer',
        effect: '-97% thermal drift + 25% wider resonance window',
        costBlanks: 58,
        costMomentum: 550,
      },
    ],
  },
  {
    key: 'autoRemontoire',
    name: 'Auto-Remontoire Winder',
    maxLevel: 3,
    tiers: [
      {
        label: 'Gravity Ratchet Feeder',
        effect: 'Passively re-tensions mainsprings (+2.8%/s)',
        costBlanks: 7,
        costMomentum: 75,
      },
      {
        label: 'Differential Constant-Force',
        effect: 'Auto-winds mainsprings (+6.5%/s) + 15% torque',
        costBlanks: 20,
        costMomentum: 210,
      },
      {
        label: 'Perpetual Atmos Bellows',
        effect: 'Harvests thermal cycles to keep springs full',
        costBlanks: 48,
        costMomentum: 460,
      },
    ],
  },
  {
    key: 'resonanceHarvester',
    name: 'Sympathetic Harvester',
    maxLevel: 2,
    tiers: [
      {
        label: 'Harmonic Coupling Bridge',
        effect: 'Auto-taps 60% of beat peaks while idle',
        costBlanks: 14,
        costMomentum: 150,
      },
      {
        label: 'Huygens Resonator Array',
        effect: 'Auto-taps 90% of peaks & boosts manual surges +40%',
        costBlanks: 38,
        costMomentum: 360,
      },
    ],
  },
];

export function createNode(params: {
  id?: string;
  kind: ComponentKind;
  x: number;
  z: number;
  layer?: 0 | 1;
  teeth?: number;
  label?: string;
  pendulumLength?: number;
  pendulumMass?: number;
  pressTier?: PressTier;
  stalled?: boolean;
  winding?: number;
}): ClockNode {
  const kind = params.kind;
  const teeth =
    params.teeth ??
    (kind === 'escapement'
      ? 16
      : kind === 'flywheel'
        ? 24
        : kind === 'mainspring'
          ? 24
          : kind === 'press'
            ? 28
            : 20);

  const radius = getPitchRadius(teeth);
  const baseInertia =
    kind === 'flywheel'
      ? 3.8 * radius * radius
      : kind === 'press'
        ? 2.2 * radius * radius
        : kind === 'mainspring'
          ? 1.5 * radius * radius
          : kind === 'escapement'
            ? 0.45 * radius * radius
            : 0.7 * radius * radius;

  const pressTier = params.pressTier ?? 'coining';
  const pressCfg =
    pressTier === 'tourbillon'
      ? { breakaway: 44, kinetic: 6.2, yield: 6 }
      : pressTier === 'broach'
        ? { breakaway: 28, kinetic: 3.8, yield: 3 }
        : { breakaway: 18.5, kinetic: 2.1, yield: 1.5 };

  const defaultLabel =
    kind === 'mainspring'
      ? 'Mainspring Barrel'
      : kind === 'escapement'
        ? 'Anchor Escapement'
        : kind === 'flywheel'
          ? 'Inertia Flywheel'
          : kind === 'press'
            ? pressTier === 'tourbillon'
              ? 'Tourbillon Mill'
              : pressTier === 'broach'
                ? 'Escapement Broach'
                : 'Coining Press'
            : `${teeth}T Brass Gear`;

  return {
    id: params.id ?? nextNodeId(kind),
    kind,
    label: params.label ?? defaultLabel,
    x: params.x,
    z: params.z,
    layer: params.layer ?? 0,
    teeth,
    inertia: Math.max(0.25, baseInertia),
    angle: 0,
    omega: 0,
    torque: 0,
    angularMomentum: 0,
    bearingLoss: 0,
    airLoss: 0,
    trainId: 0,
    trainRatio: 1,
    jammed: false,
    winding: params.winding ?? (kind === 'mainspring' ? 0.92 : 0),
    springTorque: kind === 'mainspring' ? 5.6 : 0,
    pendulumAngle: kind === 'escapement' ? 0.34 : 0,
    pendulumOmega: 0,
    pendulumLength: params.pendulumLength ?? 0.92,
    pendulumMass: params.pendulumMass ?? 1.4,
    palletSide: 1,
    tickFlash: 0,
    naturalHz: 0.5,
    phase: 0,
    pressTier,
    breakawayTorque: pressCfg.breakaway,
    kineticTorque: pressCfg.kinetic,
    stalled: params.stalled ?? kind === 'press',
    strokeProgress: 0,
    blankYield: pressCfg.yield,
    stampFlash: 0,
    strainLevel: 0,
  };
}

export function createInitialMilestones(): Milestone[] {
  return [
    {
      id: 'first-resonance',
      title: 'Sympathetic Beat',
      description: 'Tap a Resonance Pulse [SPACE] during a constructive beat peak',
      rewardBlanks: 4,
      rewardMomentum: 40,
      completed: false,
    },
    {
      id: 'unstick-press',
      title: 'Breakaway Torque',
      description: 'Kick-start a stalled Foundry Press with a resonance surge',
      rewardBlanks: 6,
      rewardMomentum: 65,
      completed: false,
    },
    {
      id: 'mint-ten',
      title: 'Foundry Minting',
      description: 'Stamp 12 Brass Blanks from running Foundry Presses',
      rewardBlanks: 8,
      rewardMomentum: 90,
      completed: false,
    },
    {
      id: 'jewel-craft',
      title: 'Jeweled Horology',
      description: 'Install Synthetic Ruby Pivots to cut bearing friction',
      rewardBlanks: 6,
      rewardMomentum: 80,
      completed: false,
    },
    {
      id: 'vacuum-seal',
      title: 'Evacuated Bell Jar',
      description: 'Seal the movement under a Vacuum Bell Chamber',
      rewardBlanks: 10,
      rewardMomentum: 120,
      completed: false,
    },
    {
      id: 'museum-grade',
      title: 'Museum Chronometer',
      description: 'Reach 82%+ mechanical efficiency with 2+ synchronized clocks',
      rewardBlanks: 25,
      rewardMomentum: 300,
      completed: false,
    },
  ];
}

/**
 * Starter movement: A visually striking, immediately active twin-clock movement!
 * - Primary Train (left/center): Mainspring (24T) -> Anchor Escapement A (16T) -> Brass Flywheel (24T) -> Stalled Coining Press (28T)
 * - Secondary Sympathetic Clock (right): Mainspring B (24T) -> Anchor Escapement B (16T) slightly detuned so beat pulses visibly occur every ~3.5s right away!
 * This ensures on second 1 the user sees spinning brass gears, dual swinging pendulums, an active beat oscilloscope, AND a stalled press trembling for a resonance kick-start!
 */
export function createStarterPreset(): ClockNode[] {
  const r24 = getPitchRadius(24);
  const r16 = getPitchRadius(16);
  const r28 = getPitchRadius(28);

  // Train 1 (left-to-center)
  const springA = createNode({
    id: 'mainspring-1',
    kind: 'mainspring',
    label: 'Primary Barrel',
    x: -2.4,
    z: -0.9,
    teeth: 24,
    winding: 0.96,
  });

  // Mesh Escapement A directly to right-down of Spring A
  const dSpringEsc = r24 + r16;
  const ang1 = 0.25;
  const escA = createNode({
    id: 'escapement-2',
    kind: 'escapement',
    label: 'Master Pendulum A',
    x: springA.x + Math.cos(ang1) * dSpringEsc,
    z: springA.z + Math.sin(ang1) * dSpringEsc,
    teeth: 16,
    pendulumLength: 0.88,
    pendulumMass: 1.8,
  });
  escA.pendulumAngle = 0.36;

  // Mesh Flywheel to right-up of Escapement A
  const dEscFly = r16 + r24;
  const ang2 = -0.35;
  const flywheelA = createNode({
    id: 'flywheel-3',
    kind: 'flywheel',
    label: 'Momentum Flywheel',
    x: escA.x + Math.cos(ang2) * dEscFly,
    z: escA.z + Math.sin(ang2) * dEscFly,
    teeth: 24,
  });

  // Mesh Coining Press to lower-right of Flywheel (starts STALLED — ready for a Resonance Kick!)
  const dFlyPress = r24 + r28;
  const ang3 = 1.25;
  const pressA = createNode({
    id: 'press-4',
    kind: 'press',
    label: 'Coining Press I',
    x: flywheelA.x + Math.cos(ang3) * dFlyPress,
    z: flywheelA.z + Math.sin(ang3) * dFlyPress,
    teeth: 28,
    pressTier: 'coining',
    stalled: true,
  });
  // Slight initial spin on train 1? Actually since pressA is meshed & stalled, let's place pressA on Train 1
  // OR wait: if pressA is directly rigidly meshed to Escapement A, locking Train 1 would lock Escapement A's gear!
  // Let's handle presses cleanly via a slip-clutch / breakaway coupler in physics! That way the flywheel spins up
  // building torque against the stalled press until either torque exceeds breakaway OR a Resonance Pulse cracks it loose!

  // Train 2 (right side) — independent lighter sympathetic clock!
  const escB = createNode({
    id: 'escapement-5',
    kind: 'escapement',
    label: 'Sympathetic Clock B',
    x: 2.35,
    z: -1.15,
    teeth: 16,
    pendulumLength: 0.64,
    pendulumMass: 1.0,
  });
  escB.pendulumAngle = -0.32;

  const dEscBSpring = r16 + r24;
  const ang4 = 0.85;
  const springB = createNode({
    id: 'mainspring-6',
    kind: 'mainspring',
    label: 'Auxiliary Barrel',
    x: escB.x + Math.cos(ang4) * dEscBSpring,
    z: escB.z + Math.sin(ang4) * dEscBSpring,
    teeth: 24,
    winding: 0.94,
  });

  // Give starter trains a gentle initial rotational kick so they're visibly alive at frame 0
  springA.omega = 1.1;
  escA.omega = -1.65;
  flywheelA.omega = 1.1;
  escB.omega = 1.8;
  springB.omega = -1.2;

  const nodes = [springA, escA, flywheelA, pressA, escB, springB];
  syncIdCounter(nodes);
  return nodes;
}

export function createGrandMuseumPreset(): ClockNode[] {
  const r24 = getPitchRadius(24);
  const r16 = getPitchRadius(16);
  const r32 = getPitchRadius(32);
  const r28 = getPitchRadius(28);
  const r12 = getPitchRadius(12);

  const spring1 = createNode({
    id: 'mainspring-10',
    kind: 'mainspring',
    label: 'Grand Barrel I',
    x: -3.0,
    z: -0.6,
    teeth: 24,
    winding: 1,
  });

  const esc1 = createNode({
    id: 'escapement-11',
    kind: 'escapement',
    label: 'Heavy Regulator I',
    x: spring1.x + (r24 + r16),
    z: spring1.z,
    teeth: 16,
    pendulumLength: 1.12,
    pendulumMass: 2.8,
  });
  esc1.pendulumAngle = 0.35;

  const greatWheel = createNode({
    id: 'gear-12',
    kind: 'gear',
    label: '32T Reduction Wheel',
    x: esc1.x + (r16 + r32) * Math.cos(0.45),
    z: esc1.z + (r16 + r32) * Math.sin(0.45),
    teeth: 32,
  });

  const pinion = createNode({
    id: 'gear-13',
    kind: 'gear',
    label: '12T Compound Pinion',
    x: greatWheel.x,
    z: greatWheel.z,
    layer: 1,
    teeth: 12,
  });

  const fly1 = createNode({
    id: 'flywheel-14',
    kind: 'flywheel',
    label: 'Master Flywheel',
    x: greatWheel.x + (r12 + r24) * Math.cos(-0.65),
    z: greatWheel.z + (r12 + r24) * Math.sin(-0.65),
    layer: 1,
    teeth: 24,
  });

  const press1 = createNode({
    id: 'press-15',
    kind: 'press',
    label: 'Tourbillon Mill',
    x: greatWheel.x + (r32 + r28) * Math.cos(1.62),
    z: greatWheel.z + (r32 + r28) * Math.sin(1.62),
    teeth: 28,
    pressTier: 'broach',
    stalled: true,
  });

  // Second and third harmonized clocks
  const esc2 = createNode({
    id: 'escapement-16',
    kind: 'escapement',
    label: 'Harmonic Clock II',
    x: 2.6,
    z: -1.6,
    teeth: 16,
    pendulumLength: 0.72,
    pendulumMass: 1.5,
  });
  esc2.pendulumAngle = -0.35;

  const spring2 = createNode({
    id: 'mainspring-17',
    kind: 'mainspring',
    label: 'Harmonic Barrel II',
    x: esc2.x + (r16 + r24) * Math.cos(1.3),
    z: esc2.z + (r16 + r24) * Math.sin(1.3),
    teeth: 24,
    winding: 1,
  });

  const fly2 = createNode({
    id: 'flywheel-18',
    kind: 'flywheel',
    label: 'Balance Flywheel II',
    x: spring2.x + (r24 + r24) * Math.cos(2.4),
    z: spring2.z + (r24 + r24) * Math.sin(2.4),
    teeth: 24,
  });

  const nodes = [spring1, esc1, greatWheel, pinion, fly1, press1, esc2, spring2, fly2];
  syncIdCounter(nodes);
  return nodes;
}

export function createInitialFoundryState(): FoundryState {
  const nodes = createStarterPreset();
  return {
    nodes,
    links: [],
    momentum: 45,
    blanks: 2,
    time: 0,
    ambientTempC: 21.0,
    baseTempC: 20.0,
    pressureAtm: 1.0,
    totalAngularMomentum: 0,
    totalKineticEnergy: 0,
    totalBearingLoss: 0,
    totalAirLoss: 0,
    efficiencyPct: 75,
    momentumRate: 0,
    blanksPerMin: 0,
    upgrades: {
      jewelBearings: 0,
      vacuumChamber: 0,
      bimetallicComp: 0,
      autoRemontoire: 0,
      resonanceHarvester: 0,
    },
    resonance: {
      envelope: 0,
      beatHz: 0,
      activeClocks: 2,
      windowOpen: false,
      lockQuality: 0,
      lockLabel: 'SYNCING',
      streak: 0,
      surgeTimer: 0,
      surgeStrength: 1,
      lastFeedback: '',
      feedbackTimer: 0,
      history: [],
    },
    milestones: createInitialMilestones(),
    stats: {
      totalMomentumEarned: 45,
      totalBlanksMinted: 2,
      totalTicks: 0,
      perfectPulses: 0,
      pressesUnstuck: 0,
      museumCertifications: 0,
      masteryMultiplier: 1,
    },
  };
}
