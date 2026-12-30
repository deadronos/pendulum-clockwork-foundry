import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { type ClockNode, getPitchRadius } from '../sim/types';
import { simState, useFoundryStore } from '../store/foundryStore';
import {
  getEscapeWheelGeometry,
  getInvoluteGearGeometry,
  getSpiralSpringGeometry,
} from './geometries';
import { materials } from './materials';

interface ClockNodeMeshProps {
  nodeId: string;
  initialNode: ClockNode;
}

export function ClockNodeMesh({ nodeId, initialNode }: ClockNodeMeshProps) {
  const rootRef = useRef<THREE.Group>(null);
  const wheelRef = useRef<THREE.Group>(null);
  const pendulumPivotRef = useRef<THREE.Group>(null);
  const palletForkRef = useRef<THREE.Group>(null);
  const pressRamRef = useRef<THREE.Group>(null);
  const coinBlankRef = useRef<THREE.Mesh>(null);
  const spiralRef = useRef<THREE.Mesh>(null);
  const tickHaloRef = useRef<THREE.Mesh>(null);
  const stallRingRef = useRef<THREE.Mesh>(null);
  const bobRef = useRef<THREE.Group>(null);
  const rodRef = useRef<THREE.Group>(null);

  const selectedNodeId = useFoundryStore((s) => s.selectedNodeId);
  const activeTool = useFoundryStore((s) => s.activeTool);
  const selectNode = useFoundryStore((s) => s.selectNode);
  const removeNode = useFoundryStore((s) => s.removeNode);
  const windAll = useFoundryStore((s) => s.windAll);
  const jewelLevel = useFoundryStore((s) => s.hud.upgrades.jewelBearings);
  const bimetallicLevel = useFoundryStore((s) => s.hud.upgrades.bimetallicComp);

  const isSelected = selectedNodeId === nodeId;
  const pitchR = getPitchRadius(initialNode.teeth);
  const yBase = initialNode.layer === 1 ? 0.42 : 0.14;

  const gearGeo = useMemo(() => {
    if (initialNode.kind === 'escapement') {
      return getEscapeWheelGeometry(initialNode.teeth, 0.12);
    }
    return getInvoluteGearGeometry(
      initialNode.teeth,
      initialNode.kind === 'flywheel' ? 0.16 : 0.14,
      initialNode.kind !== 'mainspring',
    );
  }, [initialNode.kind, initialNode.teeth]);

  const spiralGeo = useMemo(
    () => (initialNode.kind === 'mainspring' ? getSpiralSpringGeometry(pitchR * 0.72) : null),
    [initialNode.kind, pitchR],
  );

  // Sync live physics state at 60 FPS without React re-renders
  useFrame(({ clock }) => {
    const node = simState.nodes.find((n) => n.id === nodeId);
    if (!node) return;

    if (wheelRef.current) {
      // Negative Y rotation matches standard CCW mathematical angle when looking down from +Y
      wheelRef.current.rotation.y = -node.angle;
    }

    if (rootRef.current) {
      // Subtle high-frequency mechanical tremor when a Foundry Press is straining against static friction
      if (node.kind === 'press' && node.stalled && node.strainLevel > 0.15) {
        const amp = 0.018 * node.strainLevel;
        const t = clock.elapsedTime * 55;
        rootRef.current.position.x = node.x + Math.sin(t) * amp;
        rootRef.current.position.z = node.z + Math.cos(t * 1.3) * amp;
      } else {
        rootRef.current.position.x = node.x;
        rootRef.current.position.z = node.z;
      }
    }

    if (node.kind === 'escapement') {
      if (pendulumPivotRef.current) {
        pendulumPivotRef.current.rotation.z = node.pendulumAngle;
      }
      if (palletForkRef.current) {
        palletForkRef.current.rotation.y = node.pendulumAngle * 0.85;
      }
      if (rodRef.current && bobRef.current) {
        // Visually scale pendulum length and bob mass live as the player tunes sliders!
        const visualLen = 1.15 + node.pendulumLength * 1.45;
        rodRef.current.scale.y = visualLen;
        bobRef.current.position.y = -visualLen;
        const bobScale = 0.65 + Math.cbrt(node.pendulumMass) * 0.42;
        bobRef.current.scale.set(bobScale, bobScale * 0.9, bobScale * 0.45);
      }
      if (tickHaloRef.current) {
        const flash = node.tickFlash / 0.24;
        tickHaloRef.current.visible = flash > 0.02;
        const s = 1 + (1 - flash) * 0.5;
        tickHaloRef.current.scale.set(s, s, 1);
        (tickHaloRef.current.material as THREE.MeshBasicMaterial).opacity = flash * 0.75;
      }
    }

    if (node.kind === 'mainspring' && spiralRef.current) {
      // Tighten spiral coil visually as mainspring winds up!
      const tighten = 0.72 + (1 - node.winding) * 0.32;
      spiralRef.current.scale.set(tighten, 1, tighten);
      spiralRef.current.rotation.y = node.winding * Math.PI * 1.6;
    }

    if (node.kind === 'press') {
      if (pressRamRef.current) {
        // Reciprocating eccentric stamping motion
        const strokePhase = (node.strokeProgress % 1) * Math.PI * 2;
        const lift = node.stalled ? 0.55 : 0.3 + 0.28 * Math.cos(strokePhase);
        pressRamRef.current.position.y = lift;
      }
      if (coinBlankRef.current) {
        const flash = node.stampFlash / 0.35;
        coinBlankRef.current.visible = flash > 0.02;
        coinBlankRef.current.position.y = 0.22 + (1 - flash) * 0.45;
        coinBlankRef.current.scale.setScalar(0.8 + flash * 0.4);
      }
      if (stallRingRef.current) {
        stallRingRef.current.visible = node.stalled;
        if (node.stalled) {
          const pulse = 0.65 + 0.35 * Math.sin(clock.elapsedTime * 6.5);
          (stallRingRef.current.material as THREE.MeshBasicMaterial).opacity = 0.35 + pulse * 0.5;
        }
      }
    }
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (activeTool === 'delete') {
      removeNode(nodeId);
      return;
    }
    if (activeTool !== 'select') return;
    selectNode(nodeId);
    if (initialNode.kind === 'mainspring') {
      windAll(nodeId);
    }
  };

  const primaryMaterial = initialNode.jammed
    ? materials.jammedRed
    : initialNode.kind === 'flywheel'
      ? materials.brightBrass
      : initialNode.kind === 'mainspring'
        ? materials.antiqueBrass
        : initialNode.kind === 'press'
          ? materials.copper
          : initialNode.teeth <= 12
            ? materials.polishedSteel
            : materials.brass;

  return (
    <group
      ref={rootRef}
      position={[initialNode.x, 0, initialNode.z]}
      onClick={handleClick}
      onPointerOver={() => {
        document.body.style.cursor = activeTool === 'delete' ? 'crosshair' : 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Vertical Steel Arbor Shaft seated into the mainplate */}
      <mesh
        position={[0, yBase * 0.5 + 0.05, 0]}
        material={materials.polishedSteel}
        castShadow
        receiveShadow
      >
        <cylinderGeometry args={[0.1, 0.12, yBase + 0.24, 16]} />
      </mesh>

      {/* Upgraded Bearing Jewel Cap & Gold Chaton */}
      <group position={[0, yBase + 0.13, 0]}>
        <mesh material={materials.brightBrass}>
          <cylinderGeometry args={[0.19, 0.22, 0.05, 20]} />
        </mesh>
        {jewelLevel >= 1 && (
          <mesh
            position={[0, 0.035, 0]}
            material={jewelLevel >= 2 ? materials.diamondJewel : materials.rubyJewel}
          >
            <cylinderGeometry args={[0.11, 0.13, 0.045, 18]} />
          </mesh>
        )}
        {jewelLevel >= 3 && (
          <mesh
            position={[0, 0.07, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            material={materials.magneticHalo}
          >
            <torusGeometry args={[0.2, 0.018, 10, 24]} />
          </mesh>
        )}
      </group>

      {/* Rotating Wheel Group */}
      <group ref={wheelRef} position={[0, yBase, 0]}>
        <mesh geometry={gearGeo} material={primaryMaterial} castShadow receiveShadow />

        {/* Central brass hub collet */}
        <mesh material={materials.brightBrass} castShadow>
          <cylinderGeometry
            args={[Math.min(0.28, pitchR * 0.36), Math.min(0.32, pitchR * 0.4), 0.2, 20]}
          />
        </mesh>

        {/* Flywheel Heavy Balance Rim & Peripheral Weights */}
        {initialNode.kind === 'flywheel' && (
          <group>
            <mesh
              position={[0, 0.11, 0]}
              rotation={[Math.PI / 2, 0, 0]}
              material={materials.brightBrass}
              castShadow
            >
              <torusGeometry args={[pitchR * 0.86, 0.12, 14, 42]} />
            </mesh>
            <mesh position={[0, 0.05, 0]} material={materials.darkSteel}>
              <cylinderGeometry args={[pitchR * 0.72, pitchR * 0.72, 0.05, 32]} />
            </mesh>
            {[0, 1, 2, 3, 4, 5].map((i) => {
              const a = (i / 6) * Math.PI * 2;
              return (
                <mesh
                  key={i}
                  position={[Math.cos(a) * pitchR * 0.86, 0.15, Math.sin(a) * pitchR * 0.86]}
                  material={materials.bluedSteel}
                >
                  <cylinderGeometry args={[0.07, 0.07, 0.16, 12]} />
                </mesh>
              );
            })}
          </group>
        )}

        {/* Mainspring Barrel Open Drum & Visible Blued-Steel Spiral Coil */}
        {initialNode.kind === 'mainspring' && (
          <group position={[0, 0.12, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.antiqueBrass} castShadow>
              <torusGeometry args={[pitchR * 0.82, 0.09, 12, 36]} />
            </mesh>
            <mesh position={[0, -0.02, 0]} material={materials.darkSteel}>
              <cylinderGeometry args={[pitchR * 0.78, pitchR * 0.78, 0.04, 32]} />
            </mesh>
            {spiralGeo && (
              <mesh
                ref={spiralRef}
                position={[0, 0.03, 0]}
                geometry={spiralGeo}
                material={materials.bluedSteel}
              />
            )}
            {/* Winding Crown Knob */}
            <mesh position={[0, 0.14, 0]} material={materials.brightBrass} castShadow>
              <cylinderGeometry args={[0.2, 0.16, 0.14, 12]} />
            </mesh>
          </group>
        )}
      </group>

      {/* Escapement Anchor Pallet Fork + Hanging Swinging Pendulum */}
      {initialNode.kind === 'escapement' && (
        <group>
          {/* Rocking Blued-Steel Anchor Pallet Fork on the movement plane */}
          <group ref={palletForkRef} position={[0, yBase + 0.14, -pitchR * 0.92]}>
            <mesh position={[0, 0, 0.15]} material={materials.bluedSteel} castShadow>
              <boxGeometry args={[0.08, 0.06, 0.45]} />
            </mesh>
            <mesh
              position={[-0.24, 0, 0.34]}
              rotation={[0, 0.45, 0]}
              material={materials.bluedSteel}
            >
              <boxGeometry args={[0.42, 0.055, 0.075]} />
            </mesh>
            <mesh
              position={[0.24, 0, 0.34]}
              rotation={[0, -0.45, 0]}
              material={materials.bluedSteel}
            >
              <boxGeometry args={[0.42, 0.055, 0.075]} />
            </mesh>
            {/* Ruby impulse pallet stones */}
            <mesh position={[-0.4, 0, 0.45]} material={materials.rubyJewel}>
              <boxGeometry args={[0.08, 0.07, 0.08]} />
            </mesh>
            <mesh position={[0.4, 0, 0.45]} material={materials.rubyJewel}>
              <boxGeometry args={[0.08, 0.07, 0.08]} />
            </mesh>
          </group>

          {/* Tick Pulse Flash Ring */}
          <mesh
            ref={tickHaloRef}
            position={[0, yBase + 0.18, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            visible={false}
          >
            <ringGeometry args={[pitchR * 0.85, pitchR * 1.08, 32]} />
            <meshBasicMaterial color="#ffd87d" transparent opacity={0.7} side={THREE.DoubleSide} />
          </mesh>

          {/* Suspended Pendulum Assembly hanging cleanly underneath the open-frame mainplate */}
          <group ref={pendulumPivotRef} position={[0, -0.14, 0]}>
            {/* Pivot Suspension Bracket */}
            <mesh material={materials.brightBrass}>
              <cylinderGeometry args={[0.14, 0.14, 0.16, 16]} />
            </mesh>

            {/* Pendulum Rod (Single Steel vs Multi-Bar Bimetallic Brass-Invar Gridiron!) */}
            <group ref={rodRef}>
              <mesh
                position={[0, -0.5, 0]}
                material={bimetallicLevel >= 2 ? materials.invarSteel : materials.polishedSteel}
                castShadow
              >
                <cylinderGeometry args={[0.026, 0.026, 1, 10]} />
              </mesh>
              {bimetallicLevel >= 1 && (
                <>
                  <mesh position={[-0.08, -0.48, 0]} material={materials.brightBrass}>
                    <cylinderGeometry args={[0.02, 0.02, 0.84, 8]} />
                  </mesh>
                  <mesh position={[0.08, -0.48, 0]} material={materials.brightBrass}>
                    <cylinderGeometry args={[0.02, 0.02, 0.84, 8]} />
                  </mesh>
                  <mesh position={[0, -0.14, 0]} material={materials.bluedSteel}>
                    <boxGeometry args={[0.24, 0.04, 0.05]} />
                  </mesh>
                  <mesh position={[0, -0.82, 0]} material={materials.bluedSteel}>
                    <boxGeometry args={[0.24, 0.04, 0.05]} />
                  </mesh>
                </>
              )}
            </group>

            {/* Heavy Lenticular Brass Pendulum Bob */}
            <group ref={bobRef} position={[0, -2.2, 0]}>
              <mesh material={materials.brightBrass} castShadow receiveShadow>
                <sphereGeometry args={[0.42, 28, 20]} />
              </mesh>
              <mesh rotation={[0, 0, 0]} material={materials.antiqueBrass}>
                <torusGeometry args={[0.4, 0.045, 12, 32]} />
              </mesh>
              {/* Rating nut at bottom of bob */}
              <mesh position={[0, -0.48, 0]} material={materials.bluedSteel}>
                <cylinderGeometry args={[0.09, 0.09, 0.14, 8]} />
              </mesh>
            </group>
          </group>
        </group>
      )}

      {/* Foundry Press Arched Gantry & Reciprocating Stamping Ram */}
      {initialNode.kind === 'press' && (
        <group position={[0, yBase, 0]}>
          {/* Left & Right Gantry Columns */}
          <mesh position={[-pitchR * 0.72, 0.55, 0]} material={materials.darkSteel} castShadow>
            <boxGeometry args={[0.18, 1.1, 0.24]} />
          </mesh>
          <mesh position={[pitchR * 0.72, 0.55, 0]} material={materials.darkSteel} castShadow>
            <boxGeometry args={[0.18, 1.1, 0.24]} />
          </mesh>
          {/* Press Crosshead Arch */}
          <mesh position={[0, 1.08, 0]} material={materials.copper} castShadow>
            <boxGeometry args={[pitchR * 1.65, 0.22, 0.34]} />
          </mesh>
          {/* Reciprocating Vertical Stamp Ram */}
          <group ref={pressRamRef} position={[0, 0.5, 0]}>
            <mesh material={materials.polishedSteel} castShadow>
              <cylinderGeometry args={[0.14, 0.14, 0.65, 16]} />
            </mesh>
            <mesh position={[0, -0.32, 0]} material={materials.brightBrass} castShadow>
              <cylinderGeometry args={[0.38, 0.42, 0.16, 20]} />
            </mesh>
          </group>
          {/* Freshly Stamped Minted Brass Blank Flash */}
          <mesh
            ref={coinBlankRef}
            position={[0, 0.3, 0]}
            visible={false}
            material={materials.brightBrass}
          >
            <cylinderGeometry args={[0.26, 0.26, 0.06, 20]} />
          </mesh>
          {/* Stalled Ember Alert Ring */}
          <mesh
            ref={stallRingRef}
            position={[0, 0.14, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            visible={initialNode.stalled}
          >
            <ringGeometry args={[pitchR * 0.98, pitchR * 1.18, 36]} />
            <meshBasicMaterial color="#ff6b3d" transparent opacity={0.7} side={THREE.DoubleSide} />
          </mesh>
        </group>
      )}

      {/* Selection Ring */}
      {isSelected && (
        <mesh
          position={[0, yBase + 0.02, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          material={materials.selectedRing}
        >
          <ringGeometry args={[pitchR + 0.08, pitchR + 0.18, 40]} />
        </mesh>
      )}
    </group>
  );
}
