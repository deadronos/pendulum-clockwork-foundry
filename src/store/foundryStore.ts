import { create } from 'zustand';
import { horologyAudio } from '../audio/horologyAudio';
import {
  computeSnapCandidate,
  rebuildTopology,
  stepFoundry,
  triggerResonancePulse,
  windMainsprings,
} from '../sim/physics';
import {
  BUILD_COSTS,
  UPGRADE_DEFS,
  createGrandMuseumPreset,
  createInitialFoundryState,
  createNode,
  syncIdCounter,
} from '../sim/presets';
import type {
  BuildTool,
  CameraMode,
  ClockNode,
  FoundryState,
  Milestone,
  PressTier,
  ResonanceState,
  SnapCandidate,
  UpgradeLevels,
} from '../sim/types';

const STORAGE_KEY = 'pendulum-clockwork-foundry-v1';
const HUD_MODE_KEY = 'pendulum-clockwork-foundry-hud-mode-v1';

export type RightTab = 'inspector' | 'upgrades' | 'contracts';
export type HudMode = 'minimal' | 'compact' | 'full';

function loadSavedHudMode(): HudMode {
  if (typeof window === 'undefined') return 'compact';
  try {
    const raw = window.localStorage.getItem(HUD_MODE_KEY);
    if (raw === 'minimal' || raw === 'compact' || raw === 'full') return raw;
  } catch {
    // Ignore storage access errors
  }
  return 'compact';
}

function saveHudMode(mode: HudMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(HUD_MODE_KEY, mode);
  } catch {
    // Ignore storage quota errors
  }
}

export interface HudSnapshot {
  momentum: number;
  blanks: number;
  momentumRate: number;
  blanksPerMin: number;
  ambientTempC: number;
  pressureAtm: number;
  totalAngularMomentum: number;
  totalBearingLoss: number;
  totalAirLoss: number;
  efficiencyPct: number;
  upgrades: UpgradeLevels;
  resonance: Omit<ResonanceState, 'history'>;
  milestones: Milestone[];
  stats: FoundryState['stats'];
  stalledPressCount: number;
  minWinding: number;
  nodeCount: number;
  selectedNode: ClockNode | null;
  jammedCount: number;
}

function loadSavedState(): FoundryState {
  const fresh = createInitialFoundryState();
  fresh.links = rebuildTopology(fresh.nodes);
  if (typeof window === 'undefined') return fresh;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fresh;
    const parsed = JSON.parse(raw) as Partial<FoundryState> & { savedAt?: number };
    if (!Array.isArray(parsed.nodes) || parsed.nodes.length === 0) return fresh;

    const restored: FoundryState = {
      ...fresh,
      nodes: parsed.nodes,
      momentum: typeof parsed.momentum === 'number' ? parsed.momentum : fresh.momentum,
      blanks: typeof parsed.blanks === 'number' ? parsed.blanks : fresh.blanks,
      upgrades: { ...fresh.upgrades, ...parsed.upgrades },
      milestones: Array.isArray(parsed.milestones) ? parsed.milestones : fresh.milestones,
      stats: { ...fresh.stats, ...parsed.stats },
    };
    syncIdCounter(restored.nodes);
    restored.links = rebuildTopology(restored.nodes);

    // Gentle offline idle earnings if auto-remontoire or vacuum chamber is upgraded
    if (typeof parsed.savedAt === 'number') {
      const elapsedSec = Math.min(3600 * 4, Math.max(0, (Date.now() - parsed.savedAt) / 1000));
      if (elapsedSec > 20 && restored.upgrades.autoRemontoire > 0) {
        const idleL =
          elapsedSec *
          (0.4 + restored.upgrades.autoRemontoire * 0.5) *
          restored.stats.masteryMultiplier;
        restored.momentum += idleL;
        restored.stats.totalMomentumEarned += idleL;
      }
    }
    return restored;
  } catch {
    return fresh;
  }
}

/** Singleton mutable physics state stepped at 60 FPS inside R3F useFrame */
export const simState: FoundryState = loadSavedState();

function makeHudSnapshot(selectedId: string | null): HudSnapshot {
  const selected = selectedId ? (simState.nodes.find((n) => n.id === selectedId) ?? null) : null;
  const mainsprings = simState.nodes.filter((n) => n.kind === 'mainspring');
  const minWinding = mainsprings.length > 0 ? Math.min(...mainsprings.map((m) => m.winding)) : 1;

  return {
    momentum: simState.momentum,
    blanks: simState.blanks,
    momentumRate: simState.momentumRate,
    blanksPerMin: simState.blanksPerMin,
    ambientTempC: simState.ambientTempC,
    pressureAtm: simState.pressureAtm,
    totalAngularMomentum: simState.totalAngularMomentum,
    totalBearingLoss: simState.totalBearingLoss,
    totalAirLoss: simState.totalAirLoss,
    efficiencyPct: simState.efficiencyPct,
    upgrades: { ...simState.upgrades },
    resonance: {
      envelope: simState.resonance.envelope,
      beatHz: simState.resonance.beatHz,
      activeClocks: simState.resonance.activeClocks,
      windowOpen: simState.resonance.windowOpen,
      lockQuality: simState.resonance.lockQuality,
      lockLabel: simState.resonance.lockLabel,
      streak: simState.resonance.streak,
      surgeTimer: simState.resonance.surgeTimer,
      surgeStrength: simState.resonance.surgeStrength,
      lastFeedback: simState.resonance.lastFeedback,
      feedbackTimer: simState.resonance.feedbackTimer,
    },
    milestones: simState.milestones.map((m) => ({ ...m })),
    stats: { ...simState.stats },
    stalledPressCount: simState.nodes.filter((n) => n.kind === 'press' && n.stalled).length,
    minWinding,
    nodeCount: simState.nodes.length,
    selectedNode: selected ? { ...selected } : null,
    jammedCount: simState.nodes.filter((n) => n.jammed).length,
  };
}

let lastSaveTime = 0;

export function saveFoundryState(): void {
  if (typeof window === 'undefined') return;
  try {
    const payload = {
      nodes: simState.nodes,
      momentum: simState.momentum,
      blanks: simState.blanks,
      upgrades: simState.upgrades,
      milestones: simState.milestones,
      stats: simState.stats,
      savedAt: Date.now(),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota issues
  }
}

interface FoundryUIStore {
  hudMode: HudMode;
  leftExpanded: boolean;
  rightDrawerOpen: boolean;
  scopeExpanded: boolean;
  cameraMode: CameraMode;
  activeTool: BuildTool;
  selectedNodeId: string | null;
  paused: boolean;
  simSpeed: 1 | 2;
  muted: boolean;
  volume: number;
  rightTab: RightTab;
  manualOpen: boolean;
  hoverSnap: SnapCandidate | null;
  toast: string | null;
  /** Incremented whenever nodes are added/removed so 3D scene remounts node list cleanly */
  topologyVersion: number;
  hud: HudSnapshot;

  setHudMode: (mode: HudMode) => void;
  cycleHudMode: () => void;
  setLeftExpanded: (open: boolean) => void;
  setRightDrawerOpen: (open: boolean) => void;
  openRightTab: (tab: RightTab) => void;
  setScopeExpanded: (open: boolean) => void;
  setCameraMode: (mode: CameraMode) => void;
  setActiveTool: (tool: BuildTool) => void;
  selectNode: (id: string | null) => void;
  togglePaused: () => void;
  cycleSimSpeed: () => void;
  toggleMuted: () => void;
  setVolume: (v: number) => void;
  setRightTab: (tab: RightTab) => void;
  setManualOpen: (open: boolean) => void;
  setHoverSnap: (snap: SnapCandidate | null) => void;
  showToast: (msg: string) => void;

  /** Simulation & gameplay actions */
  tickSimulation: (dt: number) => void;
  syncHud: () => void;
  tapResonance: () => void;
  windAll: (targetId?: string) => void;
  placeComponentAt: (rawX: number, rawZ: number) => void;
  removeNode: (id: string) => void;
  tuneNode: (
    id: string,
    patch: Partial<Pick<ClockNode, 'pendulumLength' | 'pendulumMass' | 'pressTier'>>,
  ) => void;
  buyUpgrade: (key: keyof UpgradeLevels) => void;
  certifyMuseumEngine: () => void;
  loadPreset: (preset: 'starter' | 'museum') => void;
}

let hudAccum = 0;
let toastTimer: ReturnType<typeof setTimeout> | null = null;

export const useFoundryStore = create<FoundryUIStore>((set, get) => ({
  hudMode: loadSavedHudMode(),
  leftExpanded: false,
  rightDrawerOpen: false,
  scopeExpanded: false,
  cameraMode: 'orbit',
  activeTool: 'select',
  selectedNodeId: simState.nodes[1]?.id ?? null,
  paused: false,
  simSpeed: 1,
  muted: false,
  volume: 0.55,
  rightTab: 'inspector',
  manualOpen: false,
  hoverSnap: null,
  toast: null,
  topologyVersion: 1,
  hud: makeHudSnapshot(simState.nodes[1]?.id ?? null),

  setHudMode: (mode) => {
    saveHudMode(mode);
    set({
      hudMode: mode,
      leftExpanded: false,
      rightDrawerOpen: false,
      scopeExpanded: false,
    });
  },
  cycleHudMode: () => {
    const order: HudMode[] = ['minimal', 'compact', 'full'];
    const current = get().hudMode;
    const next = order[(order.indexOf(current) + 1) % order.length] ?? 'compact';
    get().setHudMode(next);
    const label = next === 'minimal' ? 'Minimal' : next === 'compact' ? 'Compact' : 'Full';
    get().showToast(`HUD Mode: ${label}`);
  },
  setLeftExpanded: (open) => set({ leftExpanded: open }),
  setRightDrawerOpen: (open) => set({ rightDrawerOpen: open }),
  openRightTab: (tab) =>
    set((s) => {
      if (s.hudMode === 'full') {
        return { rightTab: tab };
      }
      if (s.rightDrawerOpen && s.rightTab === tab) {
        return { rightDrawerOpen: false };
      }
      return { rightTab: tab, rightDrawerOpen: true };
    }),
  setScopeExpanded: (open) => set({ scopeExpanded: open }),
  setCameraMode: (mode) => set({ cameraMode: mode }),
  setActiveTool: (tool) =>
    set((s) => ({
      activeTool: tool,
      hoverSnap: null,
      // Auto-switch to build top-down only if user prefers; keep current view smooth and let user toggle!
      selectedNodeId: tool === 'select' ? s.selectedNodeId : null,
    })),
  selectNode: (id) =>
    set({
      selectedNodeId: id,
      rightTab: id ? 'inspector' : get().rightTab,
      hud: makeHudSnapshot(id),
    }),
  togglePaused: () => set((s) => ({ paused: !s.paused })),
  cycleSimSpeed: () => set((s) => ({ simSpeed: s.simSpeed === 1 ? 2 : 1 })),
  toggleMuted: () =>
    set((s) => {
      const next = !s.muted;
      horologyAudio.setMuted(next);
      return { muted: next };
    }),
  setVolume: (v) => {
    horologyAudio.setVolume(v);
    set({ volume: v });
  },
  setRightTab: (tab) => set({ rightTab: tab }),
  setManualOpen: (open) => set({ manualOpen: open }),
  setHoverSnap: (snap) => set({ hoverSnap: snap }),
  showToast: (msg) => {
    if (toastTimer) clearTimeout(toastTimer);
    set({ toast: msg });
    toastTimer = setTimeout(() => {
      set({ toast: null });
    }, 3200);
  },

  tickSimulation: (dt) => {
    const { paused, simSpeed, selectedNodeId } = get();
    if (paused) return;

    const events = stepFoundry(simState, dt * simSpeed);
    if (events.length > 0) {
      horologyAudio.playEvents(events);
      const unstuck = events.find((e) => e.type === 'unstick');
      if (unstuck) {
        get().showToast('Breakaway achieved! Foundry Press is now minting brass blanks.');
      }
    }

    hudAccum += dt;
    if (hudAccum >= 0.08) {
      hudAccum = 0;
      set({ hud: makeHudSnapshot(selectedNodeId) });
    }

    const now = performance.now();
    if (now - lastSaveTime > 5000) {
      lastSaveTime = now;
      saveFoundryState();
    }
  },

  syncHud: () => {
    set({ hud: makeHudSnapshot(get().selectedNodeId) });
  },

  tapResonance: () => {
    horologyAudio.unlock();
    const ev = triggerResonancePulse(simState);
    horologyAudio.playEvents([ev]);
    set({ hud: makeHudSnapshot(get().selectedNodeId) });
  },

  windAll: (targetId) => {
    horologyAudio.unlock();
    const ev = windMainsprings(simState, targetId);
    horologyAudio.playEvents([ev]);
    set({ hud: makeHudSnapshot(get().selectedNodeId) });
  },

  placeComponentAt: (rawX, rawZ) => {
    horologyAudio.unlock();
    const { activeTool, showToast } = get();
    if (activeTool === 'select' || activeTool === 'delete') return;

    const spec = BUILD_COSTS[activeTool];
    if (simState.momentum < spec.momentum || simState.blanks < spec.blanks) {
      showToast(`Need ${spec.momentum} L and ${spec.blanks} ¤ to forge ${spec.label}`);
      return;
    }

    const snap = computeSnapCandidate(simState.nodes, rawX, rawZ, spec.teeth);
    if (!snap.valid) {
      showToast(snap.reason ?? 'Cannot place component here');
      return;
    }

    simState.momentum -= spec.momentum;
    simState.blanks -= spec.blanks;

    // Slight natural frequency variety when placing additional escapements for instant beat frequency!
    const existingEscCount = simState.nodes.filter((n) => n.kind === 'escapement').length;
    const defaultLength =
      spec.kind === 'escapement' ? 0.62 + (existingEscCount % 4) * 0.22 : undefined;

    const created = createNode({
      kind: spec.kind,
      teeth: spec.teeth,
      x: snap.x,
      z: snap.z,
      layer: snap.layer,
      pendulumLength: defaultLength,
      stalled: spec.kind === 'press',
    });

    simState.nodes.push(created);
    simState.links = rebuildTopology(simState.nodes);
    horologyAudio.playGearSnap();
    saveFoundryState();

    set((s) => ({
      topologyVersion: s.topologyVersion + 1,
      selectedNodeId: created.id,
      rightTab: 'inspector',
      hud: makeHudSnapshot(created.id),
    }));
    showToast(`Mounted ${created.label} (${snap.ratioLabel ?? 'FREE'})`);
  },

  removeNode: (id) => {
    const idx = simState.nodes.findIndex((n) => n.id === id);
    if (idx === -1) return;
    if (simState.nodes.length <= 1) {
      get().showToast('Keep at least one horological component on the plate.');
      return;
    }
    const removed = simState.nodes[idx]!;
    simState.nodes.splice(idx, 1);
    // Refund 65% of base angular momentum cost
    simState.momentum += 12;
    simState.links = rebuildTopology(simState.nodes);
    saveFoundryState();

    set((s) => ({
      topologyVersion: s.topologyVersion + 1,
      selectedNodeId: s.selectedNodeId === id ? null : s.selectedNodeId,
      hud: makeHudSnapshot(s.selectedNodeId === id ? null : s.selectedNodeId),
    }));
    get().showToast(`Salvaged ${removed.label} (+12 L)`);
  },

  tuneNode: (id, patch) => {
    const node = simState.nodes.find((n) => n.id === id);
    if (!node) return;
    if (typeof patch.pendulumLength === 'number') {
      node.pendulumLength = Math.max(0.38, Math.min(1.55, patch.pendulumLength));
    }
    if (typeof patch.pendulumMass === 'number') {
      node.pendulumMass = Math.max(0.4, Math.min(3.8, patch.pendulumMass));
    }
    if (patch.pressTier) {
      const tier: PressTier = patch.pressTier;
      node.pressTier = tier;
      if (tier === 'tourbillon') {
        node.breakawayTorque = 44;
        node.kineticTorque = 6.2;
        node.blankYield = 6;
        node.label = 'Tourbillon Mill';
      } else if (tier === 'broach') {
        node.breakawayTorque = 28;
        node.kineticTorque = 3.8;
        node.blankYield = 3;
        node.label = 'Escapement Broach';
      } else {
        node.breakawayTorque = 18.5;
        node.kineticTorque = 2.1;
        node.blankYield = 1.5;
        node.label = 'Coining Press';
      }
      node.stalled = true;
    }
    saveFoundryState();
    set({ hud: makeHudSnapshot(get().selectedNodeId) });
  },

  buyUpgrade: (key) => {
    horologyAudio.unlock();
    const def = UPGRADE_DEFS.find((u) => u.key === key);
    if (!def) return;
    const currentLvl = simState.upgrades[key];
    if (currentLvl >= def.maxLevel) return;
    const tier = def.tiers[currentLvl];
    if (!tier) return;

    if (simState.blanks < tier.costBlanks || simState.momentum < tier.costMomentum) {
      get().showToast(`Requires ${tier.costMomentum} L and ${tier.costBlanks} ¤`);
      return;
    }

    simState.blanks -= tier.costBlanks;
    simState.momentum -= tier.costMomentum;
    simState.upgrades[key] = currentLvl + 1;
    horologyAudio.playEvents([{ type: 'resonance', intensity: 0.9, pitch: 1.2 }]);
    saveFoundryState();
    set({ hud: makeHudSnapshot(get().selectedNodeId) });
    get().showToast(`Installed ${tier.label}!`);
  },

  certifyMuseumEngine: () => {
    if (simState.efficiencyPct < 80 || simState.resonance.activeClocks < 2) {
      get().showToast('Requires >= 80% mechanical efficiency and 2+ active clocks to certify.');
      return;
    }
    simState.stats.museumCertifications += 1;
    simState.stats.masteryMultiplier = Number(
      (1 + simState.stats.museumCertifications * 0.5).toFixed(2),
    );
    // Reset plate to starter with a generous momentum grant & permanent mastery boost
    const fresh = createInitialFoundryState();
    simState.nodes = fresh.nodes;
    simState.links = rebuildTopology(simState.nodes);
    simState.momentum = 90 * simState.stats.masteryMultiplier;
    simState.blanks = 5;
    simState.upgrades = {
      jewelBearings: 0,
      vacuumChamber: 0,
      bimetallicComp: 0,
      autoRemontoire: 0,
      resonanceHarvester: 0,
    };
    horologyAudio.playEvents([{ type: 'resonance', intensity: 1.0, pitch: 1.35 }]);
    saveFoundryState();
    set((s) => ({
      topologyVersion: s.topologyVersion + 1,
      selectedNodeId: simState.nodes[1]?.id ?? null,
      hud: makeHudSnapshot(simState.nodes[1]?.id ?? null),
    }));
    get().showToast(
      `Certified Museum Chronometer #${simState.stats.museumCertifications}! Permanent ${simState.stats.masteryMultiplier}x output.`,
    );
  },

  loadPreset: (preset) => {
    horologyAudio.unlock();
    const nodes =
      preset === 'museum' ? createGrandMuseumPreset() : createInitialFoundryState().nodes;
    simState.nodes = nodes;
    simState.links = rebuildTopology(simState.nodes);
    if (preset === 'museum') {
      simState.upgrades.jewelBearings = Math.max(simState.upgrades.jewelBearings, 1);
      simState.upgrades.vacuumChamber = Math.max(simState.upgrades.vacuumChamber, 1);
      simState.upgrades.bimetallicComp = Math.max(simState.upgrades.bimetallicComp, 1);
      simState.momentum = Math.max(simState.momentum, 120);
      simState.blanks = Math.max(simState.blanks, 10);
    }
    saveFoundryState();
    set((s) => ({
      topologyVersion: s.topologyVersion + 1,
      selectedNodeId: simState.nodes[1]?.id ?? null,
      hud: makeHudSnapshot(simState.nodes[1]?.id ?? null),
    }));
    get().showToast(
      preset === 'museum'
        ? 'Loaded Grand Horological Exhibition movement'
        : 'Reset to Twin-Clock Starter movement',
    );
  },
}));
