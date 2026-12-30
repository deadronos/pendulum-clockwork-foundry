import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { type ComponentRef, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { simState, useFoundryStore } from '../store/foundryStore';
import { ClockNodeMesh } from './ClockNodeMesh';
import { WorkbenchChassis } from './WorkbenchChassis';

const CAMERA_PRESETS = {
  orbit: { pos: new THREE.Vector3(0.4, 7.6, 8.8), target: new THREE.Vector3(0, -0.55, 0.1) },
  build: { pos: new THREE.Vector3(0, 13.8, 0.01), target: new THREE.Vector3(0, 0, 0) },
  pendulum: { pos: new THREE.Vector3(0.3, -0.8, 8.6), target: new THREE.Vector3(0, -1.65, 0) },
};

function SimulationAndCameraRig() {
  const tickSimulation = useFoundryStore((s) => s.tickSimulation);
  const cameraMode = useFoundryStore((s) => s.cameraMode);
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const { camera } = useThree();

  const transitioning = useRef(false);
  const goalPos = useRef(CAMERA_PRESETS.orbit.pos.clone());
  const goalTarget = useRef(CAMERA_PRESETS.orbit.target.clone());

  useEffect(() => {
    const preset = CAMERA_PRESETS[cameraMode];
    goalPos.current.copy(preset.pos);
    goalTarget.current.copy(preset.target);
    transitioning.current = true;
  }, [cameraMode]);

  useFrame((_, delta) => {
    tickSimulation(delta);

    if (transitioning.current && controlsRef.current) {
      camera.position.lerp(goalPos.current, 0.1);
      controlsRef.current.target.lerp(goalTarget.current, 0.1);
      controlsRef.current.update();
      if (
        camera.position.distanceTo(goalPos.current) < 0.06 &&
        controlsRef.current.target.distanceTo(goalTarget.current) < 0.04
      ) {
        transitioning.current = false;
      }
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      minDistance={3.8}
      maxDistance={21}
      maxPolarAngle={Math.PI * 0.62}
      onStart={() => {
        transitioning.current = false;
      }}
    />
  );
}

function ClockworkNodesLayer() {
  // Re-read node list only when topologyVersion changes (add/remove/preset)
  const topologyVersion = useFoundryStore((s) => s.topologyVersion);
  const nodes = simState.nodes;

  return (
    <group key={topologyVersion}>
      {nodes.map((node) => (
        <ClockNodeMesh key={node.id} nodeId={node.id} initialNode={node} />
      ))}
    </group>
  );
}

export function ClockworkCanvas() {
  return (
    <div className="canvas-viewport">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [0.4, 7.6, 8.8], fov: 40, near: 0.1, far: 80 }}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.12,
        }}
      >
        <color attach="background" args={['#0d1015']} />
        <fog attach="fog" args={['#0d1015', 18, 36]} />

        {/* Studio Horology Lighting Rig */}
        <ambientLight intensity={0.32} color="#e8dcc8" />
        <directionalLight
          position={[6.5, 11, 7]}
          intensity={2.4}
          color="#fff1d6"
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-camera-near={1}
          shadow-camera-far={26}
          shadow-camera-left={-8}
          shadow-camera-right={8}
          shadow-camera-top={8}
          shadow-camera-bottom={-8}
          shadow-bias={-0.0005}
        />
        <pointLight position={[-6, 4.5, -5]} intensity={1.25} color="#7ab8e8" distance={22} />
        <pointLight position={[0, -1.8, 5.8]} intensity={1.55} color="#f5bd6e" distance={18} />
        <pointLight position={[0, -2.2, -4.5]} intensity={0.75} color="#8abde8" distance={16} />

        {/* Procedural Studio Environment Reflections (no external HDRI fetches) */}
        <Environment resolution={256}>
          <Lightformer
            form="rect"
            intensity={2.4}
            color="#fff0d4"
            scale={[12, 4, 1]}
            position={[0, 8, 4]}
            rotation={[Math.PI / 2.5, 0, 0]}
          />
          <Lightformer
            form="ring"
            intensity={1.6}
            color="#ffdca0"
            scale={7}
            position={[-6, 5, -4]}
            rotation={[0, Math.PI / 3, 0]}
          />
          <Lightformer
            form="rect"
            intensity={1.4}
            color="#8bc4f0"
            scale={[8, 6, 1]}
            position={[8, 3, -6]}
            rotation={[0, -Math.PI / 3, 0]}
          />
          <Lightformer
            form="rect"
            intensity={0.9}
            color="#c78c3e"
            scale={[10, 4, 1]}
            position={[0, -5, 3]}
            rotation={[-Math.PI / 2, 0, 0]}
          />
        </Environment>

        <SimulationAndCameraRig />
        <WorkbenchChassis />
        <ClockworkNodesLayer />

        <ContactShadows
          position={[0, -3.96, 0]}
          opacity={0.55}
          scale={15}
          blur={2.4}
          far={5.5}
          color="#050608"
        />
      </Canvas>
    </div>
  );
}
