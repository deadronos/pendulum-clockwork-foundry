export type ComponentKind = 'mainspring' | 'escapement' | 'gear' | 'flywheel' | 'press';

export type PressTier = 'coining' | 'broach' | 'tourbillon';

export type CameraMode = 'orbit' | 'build' | 'pendulum';

export type BuildTool =
  | 'select'
  | 'gear-12'
  | 'gear-20'
  | 'gear-32'
  | 'flywheel'
  | 'escapement'
  | 'mainspring'
  | 'press'
  | 'delete';

export interface ClockNode {
  id: string;
  kind: ComponentKind;
  label: string;
  /** Position on the horizontal movement mainplate (X, Z in world units) */
  x: number;
  z: number;
  /** Axial layer: 0 = primary plate, 1 = upper compound bridge */
  layer: 0 | 1;
  /** Number of involute teeth (determines pitch radius R = MODULE * teeth / 2) */
  teeth: number;
  /** Base moment of inertia (kg·m^2 scaled for horological readability) */
  inertia: number;
  /** Current angle (radians) */
  angle: number;
  /** Current angular velocity (rad/s) */
  omega: number;
  /** Last computed net torque on this node (N·m) */
  torque: number;
  /** Instantaneous angular momentum |I * omega| */
  angularMomentum: number;
  /** Power lost to bearing friction (W) */
  bearingLoss: number;
  /** Power lost to air drag (W) */
  airLoss: number;
  /** Kinematic train group ID assigned by solver */
  trainId: number;
  /** Kinematic ratio relative to train root */
  trainRatio: number;
  /** Whether this node is part of an over-constrained jammed gear loop */
  jammed: boolean;

  // --- Mainspring properties ---
  /** Elastic winding charge (0..1) */
  winding: number;
  /** Peak mainspring drive torque (N·m) */
  springTorque: number;

  // --- Escapement + Pendulum properties ---
  /** Pendulum angle from vertical (radians) */
  pendulumAngle: number;
  /** Pendulum angular velocity (rad/s) */
  pendulumOmega: number;
  /** Nominal rod length (meters, 0.35 .. 1.65) */
  pendulumLength: number;
  /** Bob mass (kg, 0.4 .. 4.0) */
  pendulumMass: number;
  /** Escapement pallet state: -1 left, +1 right */
  palletSide: -1 | 1;
  /** Recent escapement impulse flash timer (seconds) */
  tickFlash: number;
  /** Natural frequency in Hz (updated with temperature drift) */
  naturalHz: number;
  /** Instantaneous unwrapped phase (0..2pi) for beat analysis */
  phase: number;

  // --- Press properties ---
  pressTier: PressTier;
  /** Static breakaway torque needed to unstick a stalled press (N·m) */
  breakawayTorque: number;
  /** Running kinetic resistance torque once moving (N·m) */
  kineticTorque: number;
  /** Whether the press is currently stuck in static friction */
  stalled: boolean;
  /** Progress toward next stamped brass blank (0..1, wraps every 2pi rad) */
  strokeProgress: number;
  /** Value in minted blanks per completed stroke */
  blankYield: number;
  /** Visual stamp flash timer (seconds) */
  stampFlash: number;
  /** Strain vibration intensity when stalled under torque (0..1) */
  strainLevel: number;
}

export interface GearLink {
  a: string;
  b: string;
  type: 'mesh' | 'coaxial';
  /** Signed ratio omega_b / omega_a */
  ratio: number;
}

export interface UpgradeLevels {
  /** 0: Brass bushings, 1: Synthetic Ruby, 2: Diamond Endstones, 3: Magnetic Suspension */
  jewelBearings: number;
  /** 0: 1.00 atm, 1: 0.35 atm, 2: 0.08 atm, 3: 0.01 atm */
  vacuumChamber: number;
  /** 0: Steel rod, 1: Gridiron brass/steel, 2: Invar rod, 3: Chronometer free-sprung */
  bimetallicComp: number;
  /** 0: Manual only, 1..3: Differential remontoire auto-winding */
  autoRemontoire: number;
  /** 0: Manual only, 1..2: Passive sympathetic pulse harvesting */
  resonanceHarvester: number;
}

export interface ResonanceState {
  /** Current constructive interference envelope (0..1) */
  envelope: number;
  /** Dominant beat frequency between active pendulums (Hz) */
  beatHz: number;
  /** Number of actively oscillating pendulums */
  activeClocks: number;
  /** Whether we are currently inside a tappable resonance peak window */
  windowOpen: boolean;
  /** Harmonic lock quality (0..1) */
  lockQuality: number;
  /** Human-readable lock ratio badge, e.g. '1:1 UNISON', '3:2 FIFTH', 'FREE BEAT' */
  lockLabel: string;
  /** Consecutive successful pulse taps */
  streak: number;
  /** Active torque surge remaining (seconds) */
  surgeTimer: number;
  /** Active torque surge multiplier */
  surgeStrength: number;
  /** Last tap feedback message */
  lastFeedback: '' | 'PERFECT' | 'GOOD' | 'EARLY/LATE' | 'AUTO-PULSE';
  /** Feedback fade timer */
  feedbackTimer: number;
  /** History ring buffer for oscilloscope rendering */
  history: {
    t: number;
    envelope: number;
    waves: number[];
    peak: boolean;
  }[];
}

export interface SimEvent {
  type: 'tick' | 'tock' | 'stamp' | 'resonance' | 'unstick' | 'wind';
  nodeId?: string;
  intensity: number;
  pitch?: number;
}

export interface Milestone {
  id: string;
  title: string;
  description: string;
  rewardBlanks: number;
  rewardMomentum: number;
  completed: boolean;
}

export interface FoundryStats {
  totalMomentumEarned: number;
  totalBlanksMinted: number;
  totalTicks: number;
  perfectPulses: number;
  pressesUnstuck: number;
  museumCertifications: number;
  masteryMultiplier: number;
}

export interface FoundryState {
  nodes: ClockNode[];
  links: GearLink[];
  /** Currencies */
  momentum: number;
  blanks: number;
  /** Telemetry */
  time: number;
  ambientTempC: number;
  baseTempC: number;
  pressureAtm: number;
  totalAngularMomentum: number;
  totalKineticEnergy: number;
  totalBearingLoss: number;
  totalAirLoss: number;
  efficiencyPct: number;
  momentumRate: number;
  blanksPerMin: number;
  /** Systems */
  upgrades: UpgradeLevels;
  resonance: ResonanceState;
  milestones: Milestone[];
  stats: FoundryStats;
}

export interface SnapCandidate {
  x: number;
  z: number;
  layer: 0 | 1;
  valid: boolean;
  snapType: 'mesh' | 'coaxial' | 'free';
  anchorId?: string;
  ratioLabel?: string;
  reason?: string;
}

/** Gear module in world units: pitch radius = GEAR_MODULE * teeth / 2 */
export const GEAR_MODULE = 0.14;
export const PLATE_RADIUS = 5.4;

export function getPitchRadius(teeth: number): number {
  return (GEAR_MODULE * teeth) / 2;
}
