import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { computeSnapCandidate } from '../sim/physics';
import { BUILD_COSTS } from '../sim/presets';
import { PLATE_RADIUS, getPitchRadius } from '../sim/types';
import { simState, useFoundryStore } from '../store/foundryStore';
import { getInvoluteGearGeometry } from './geometries';
import { materials } from './materials';

/**
 * Machined Horological Mainplate, Pillars, Workbench Plinth,
 * Vacuum Bell Dome, Sympathetic Resonance Wave Rings, and Placement Ghost.
 */
export function WorkbenchChassis() {
  const activeTool = useFoundryStore((s) => s.activeTool);
  const hoverSnap = useFoundryStore((s) => s.hoverSnap);
  const setHoverSnap = useFoundryStore((s) => s.setHoverSnap);
  const placeComponentAt = useFoundryStore((s) => s.placeComponentAt);
  const vacuumLevel = useFoundryStore((s) => s.hud.upgrades.vacuumChamber);
  const cameraMode = useFoundryStore((s) => s.cameraMode);

  const surgeRingRef = useRef<THREE.Mesh>(null);
  const beatRingRef = useRef<THREE.Mesh>(null);
  const bellJarRef = useRef<THREE.Group>(null);
  const ghostWheelRef = useRef<THREE.Mesh>(null);
  const arcLineRef = useRef<THREE.Mesh>(null);

  const isBuildTool = activeTool !== 'select' && activeTool !== 'delete';
  const buildSpec = isBuildTool ? BUILD_COSTS[activeTool] : null;
  const ghostGeo = useMemo(
    () => (buildSpec ? getInvoluteGearGeometry(buildSpec.teeth, 0.14, true) : null),
    [buildSpec],
  );

  // Subtle deterministic floating workshop brass motes
  const dustPoints = useMemo(() => {
    const count = 90;
    const positions = new Float32Array(count * 3);
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < count; i += 1) {
      const r = 1.5 + rand() * 7.5;
      const a = rand() * Math.PI * 2;
      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = -3.2 + rand() * 7.5;
      positions[i * 3 + 2] = Math.sin(a) * r;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, []);

  useFrame(({ clock }) => {
    const { resonance } = simState;

    // 1. Constructive Beat Envelope Halo around the brass bezel
    if (beatRingRef.current) {
      const active = resonance.activeClocks >= 2;
      beatRingRef.current.visible = active;
      if (active) {
        const mat = beatRingRef.current.material as THREE.MeshBasicMaterial;
        const glow = resonance.windowOpen ? 0.85 : resonance.envelope * 0.35;
        mat.opacity = glow;
        mat.color.set(resonance.windowOpen ? '#6be8ff' : '#e6b85c');
        const scale = 1 + (resonance.windowOpen ? Math.sin(clock.elapsedTime * 18) * 0.012 : 0);
        beatRingRef.current.scale.set(scale, scale, 1);
      }
    }

    // 2. Expanding Golden Shockwave when a Resonance Surge is firing!
    if (surgeRingRef.current) {
      const firing = resonance.surgeTimer > 0.05;
      surgeRingRef.current.visible = firing;
      if (firing) {
        const progress = 1 - Math.min(1, resonance.surgeTimer / 2.6);
        const s = 0.25 + progress * 1.15;
        surgeRingRef.current.scale.set(s, s, 1);
        (surgeRingRef.current.material as THREE.MeshBasicMaterial).opacity = (1 - progress) * 0.72;
      }
    }

    // 3. Sympathetic Phase-Lock Arc connecting the first two active escapements
    if (arcLineRef.current) {
      const escs = simState.nodes.filter((n) => n.kind === 'escapement');
      if (escs.length >= 2) {
        const a = escs[0]!;
        const b = escs[1]!;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dist = Math.hypot(dx, dz);
        arcLineRef.current.visible = true;
        arcLineRef.current.position.set((a.x + b.x) / 2, 0.32, (a.z + b.z) / 2);
        arcLineRef.current.rotation.y = -Math.atan2(dz, dx);
        arcLineRef.current.scale.set(dist, 1, 1);
        const mat = arcLineRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = resonance.windowOpen ? 0.85 : 0.14 + resonance.envelope * 0.32;
        mat.color.set(resonance.windowOpen ? '#6be8ff' : '#f2c76e');
      } else {
        arcLineRef.current.visible = false;
      }
    }

    // 4. Smoothly lower the borosilicate Vacuum Bell Jar over the movement when unlocked!
    if (bellJarRef.current) {
      const targetY = vacuumLevel >= 1 ? 0 : 8.5;
      bellJarRef.current.position.y += (targetY - bellJarRef.current.position.y) * 0.08;
      bellJarRef.current.visible = bellJarRef.current.position.y < 8.0;
    }

    // 5. Gently spin placement ghost so player sees tooth meshing
    if (ghostWheelRef.current) {
      ghostWheelRef.current.rotation.y = clock.elapsedTime * 0.8;
    }
  });

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (!isBuildTool || !buildSpec) return;
    e.stopPropagation();
    const snap = computeSnapCandidate(simState.nodes, e.point.x, e.point.z, buildSpec.teeth);
    setHoverSnap(snap);
  };

  const handlePointerOut = () => {
    if (hoverSnap) setHoverSnap(null);
  };

  const handlePlateClick = (e: ThreeEvent<MouseEvent>) => {
    if (!isBuildTool) return;
    e.stopPropagation();
    placeComponentAt(e.point.x, e.point.z);
  };

  // 4 turned brass pillars supporting the skeleton movement frame above the slate bench
  const pillarPositions: [number, number][] = [
    [-4.1, -3.5],
    [4.1, -3.5],
    [-4.1, 3.5],
    [4.1, 3.5],
  ];

  return (
    <group>
      {/* Main Horological Skeleton Movement Plate (sits at Y = 0, elevated above the bench so pendulums swing freely below!) */}
      <mesh
        position={[0, -0.07, 0]}
        material={materials.plateSurface}
        receiveShadow
        onPointerMove={handlePointerMove}
        onPointerOut={handlePointerOut}
        onClick={handlePlateClick}
      >
        <cylinderGeometry args={[PLATE_RADIUS, PLATE_RADIUS + 0.14, 0.14, 64]} />
      </mesh>

      {/* Outer Machined Brass Bezel Ring */}
      <mesh
        position={[0, 0.01, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        material={materials.brass}
        castShadow
        receiveShadow
      >
        <torusGeometry args={[PLATE_RADIUS + 0.08, 0.14, 16, 72]} />
      </mesh>

      {/* Engraved Brass Calibration Rings on the Mainplate */}
      {[1.8, 3.4, 4.9].map((r) => (
        <mesh key={r} position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[r - 0.014, r + 0.014, 64]} />
          <meshBasicMaterial
            color="#c59c4d"
            transparent
            opacity={cameraMode === 'build' ? 0.42 : 0.2}
          />
        </mesh>
      ))}

      {/* Subtle Build Mode Radial Crosshairs */}
      {cameraMode === 'build' &&
        [0, 1, 2, 3].map((i) => (
          <mesh key={i} position={[0, 0.006, 0]} rotation={[0, (i * Math.PI) / 4, 0]}>
            <boxGeometry args={[PLATE_RADIUS * 1.96, 0.004, 0.016]} />
            <meshBasicMaterial color="#d8ad56" transparent opacity={0.22} />
          </mesh>
        ))}

      {/* Sympathetic Beat Envelope Ring on Bezel */}
      <mesh ref={beatRingRef} position={[0, 0.09, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[PLATE_RADIUS + 0.2, PLATE_RADIUS + 0.34, 64]} />
        <meshBasicMaterial color="#e6b85c" transparent opacity={0.25} side={THREE.DoubleSide} />
      </mesh>

      {/* Expanding Resonance Shockwave Ring */}
      <mesh
        ref={surgeRingRef}
        position={[0, 0.16, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        visible={false}
      >
        <ringGeometry args={[PLATE_RADIUS * 0.85, PLATE_RADIUS * 0.96, 64]} />
        <meshBasicMaterial color="#78eeff" transparent opacity={0.65} side={THREE.DoubleSide} />
      </mesh>

      {/* Sympathetic Coupling Beam between Twin Escapements */}
      <mesh ref={arcLineRef} position={[0, 0.32, 0]} visible={false}>
        <boxGeometry args={[1, 0.025, 0.05]} />
        <meshBasicMaterial color="#6be8ff" transparent opacity={0.4} />
      </mesh>

      {/* Four Turned Brass Skeleton Pillars holding the movement above the foundry bench */}
      {pillarPositions.map(([px, pz], idx) => (
        <group key={idx} position={[px, -2.05, pz]}>
          <mesh material={materials.antiqueBrass} castShadow receiveShadow>
            <cylinderGeometry args={[0.16, 0.22, 3.95, 16]} />
          </mesh>
          <mesh position={[0, 1.88, 0]} material={materials.brightBrass}>
            <cylinderGeometry args={[0.28, 0.24, 0.18, 16]} />
          </mesh>
          <mesh position={[0, -1.88, 0]} material={materials.brightBrass}>
            <cylinderGeometry args={[0.32, 0.36, 0.22, 16]} />
          </mesh>
        </group>
      ))}

      {/* Dark Slate Horological Workbench Table below the hanging pendulums */}
      <mesh position={[0, -4.15, 0]} material={materials.slateBench} receiveShadow>
        <cylinderGeometry args={[11.5, 12.2, 0.32, 48]} />
      </mesh>
      <mesh position={[0, -3.98, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[5.4, 5.52, 64]} />
        <meshBasicMaterial color="#6e5832" transparent opacity={0.35} />
      </mesh>

      {/* Borosilicate Glass Vacuum Bell Jar (non-raycasted so gears stay 100% clickable!) */}
      <group ref={bellJarRef} position={[0, vacuumLevel >= 1 ? 0 : 8.5, 0]}>
        {/* Glass cylinder wall */}
        <mesh position={[0, 1.35, 0]} material={materials.vacuumGlass} raycast={() => null}>
          <cylinderGeometry args={[PLATE_RADIUS + 0.38, PLATE_RADIUS + 0.38, 2.7, 48, 1, true]} />
        </mesh>
        {/* Domed top hemisphere */}
        <mesh position={[0, 2.7, 0]} material={materials.vacuumGlass} raycast={() => null}>
          <sphereGeometry args={[PLATE_RADIUS + 0.38, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
        {/* Brass top vacuum finial valve */}
        <mesh
          position={[0, 2.7 + PLATE_RADIUS + 0.38, 0]}
          material={materials.brightBrass}
          raycast={() => null}
        >
          <cylinderGeometry args={[0.25, 0.42, 0.35, 20]} />
        </mesh>
        {/* Heavy brass base vacuum flange */}
        <mesh
          position={[0, 0.02, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          material={materials.antiqueBrass}
          raycast={() => null}
        >
          <torusGeometry args={[PLATE_RADIUS + 0.4, 0.12, 12, 64]} />
        </mesh>
      </group>

      {/* Build Placement Ghost & Pitch-Circle Snap Preview */}
      {isBuildTool && buildSpec && hoverSnap && ghostGeo && (
        <group position={[hoverSnap.x, hoverSnap.layer === 1 ? 0.42 : 0.14, hoverSnap.z]}>
          <mesh ref={ghostWheelRef} geometry={ghostGeo} raycast={() => null}>
            <meshStandardMaterial
              color={hoverSnap.valid ? '#f5d27a' : '#ff4d4d'}
              emissive={hoverSnap.valid ? '#d9a43d' : '#b81c1c'}
              emissiveIntensity={0.65}
              transparent
              opacity={0.62}
            />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.1, 0]} raycast={() => null}>
            <ringGeometry
              args={[
                getPitchRadius(buildSpec.teeth) - 0.03,
                getPitchRadius(buildSpec.teeth) + 0.03,
                40,
              ]}
            />
            <meshBasicMaterial
              color={hoverSnap.valid ? '#6be8ff' : '#ff5252'}
              transparent
              opacity={0.9}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      )}

      {/* Warm Ambient Workshop Dust Motes */}
      <points geometry={dustPoints} raycast={() => null}>
        <pointsMaterial color="#f5d593" size={0.045} transparent opacity={0.35} sizeAttenuation />
      </points>
    </group>
  );
}
