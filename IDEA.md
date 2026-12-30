# Pendulum Clockwork Foundry

## Original Concept

> **Pendulum Clockwork Foundry (Constraint Physics + Timing Economy)**
>
> **The core:** Build escapements, gear trains, and flywheels where angular momentum itself is the currency. Energy leaks through bearing drag and air resistance; you balance heavier pendulums (high torque, slow response) against lighter escapements.
>
> **Emergent twist:** Phase-locking multiple clocks creates beat frequencies you can tap as resonance pulses to kick-start stalled presses.
>
> **Incremental/Idle hook:** Jeweling bearings, vacuum chambers, and bimetallic temperature compensation turn fragile prototypes into museum-grade perpetual-ish engines.

## Chosen Direction & Architecture

- **Presentation:** Hybrid 3D Horological Workbench (Three.js / React Three Fiber) with procedural PBR brass, blued steel, ruby jewels, and glass vacuum dome, plus a one-click top-down Build view and Pendulum Gallery view.
- **Physics:** Substepped RK4 rotational constraint solver with pitch-circle tangent & coaxial gear snapping, exact reflected inertia/torque propagation, odd-loop jam detection, Coulomb/viscous bearing friction, quadratic aerodynamic drag, thermal period drift, breakaway-clutch presses, and Huygens multi-clock phase-locking beat waves.
- **Audio:** Procedural Web Audio horology synth (mass-scaled escapement tick-tocks, harmonic resonance bell chimes, press stamp thuds, and winding ratchets).
- **Stack:** TypeScript 7, Vite 8, oxlint, oxfmt, React 19, Three.js / R3F / Drei, Zustand, and Vitest.
