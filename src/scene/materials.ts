import * as THREE from 'three';

export const materials = {
  brass: new THREE.MeshStandardMaterial({
    color: '#d8ad56',
    metalness: 0.88,
    roughness: 0.25,
  }),
  brightBrass: new THREE.MeshStandardMaterial({
    color: '#f0ca76',
    metalness: 0.92,
    roughness: 0.18,
  }),
  antiqueBrass: new THREE.MeshStandardMaterial({
    color: '#9c7838',
    metalness: 0.82,
    roughness: 0.38,
  }),
  copper: new THREE.MeshStandardMaterial({
    color: '#c9784f',
    metalness: 0.86,
    roughness: 0.26,
  }),
  bluedSteel: new THREE.MeshStandardMaterial({
    color: '#2b548a',
    metalness: 0.88,
    roughness: 0.22,
  }),
  darkSteel: new THREE.MeshStandardMaterial({
    color: '#323844',
    metalness: 0.82,
    roughness: 0.36,
  }),
  polishedSteel: new THREE.MeshStandardMaterial({
    color: '#cfd6e0',
    metalness: 0.92,
    roughness: 0.16,
  }),
  invarSteel: new THREE.MeshStandardMaterial({
    color: '#8ca0b8',
    metalness: 0.9,
    roughness: 0.18,
  }),
  rubyJewel: new THREE.MeshPhysicalMaterial({
    color: '#d91646',
    emissive: '#6e071f',
    emissiveIntensity: 0.65,
    metalness: 0.1,
    roughness: 0.08,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
  }),
  diamondJewel: new THREE.MeshPhysicalMaterial({
    color: '#e6f6ff',
    emissive: '#58b8ff',
    emissiveIntensity: 0.45,
    metalness: 0.15,
    roughness: 0.04,
    clearcoat: 1,
  }),
  magneticHalo: new THREE.MeshStandardMaterial({
    color: '#5de2f5',
    emissive: '#38d3ec',
    emissiveIntensity: 1.4,
    metalness: 0.4,
    roughness: 0.2,
  }),
  stalledEmber: new THREE.MeshStandardMaterial({
    color: '#f2784b',
    emissive: '#e8532a',
    emissiveIntensity: 1.15,
    metalness: 0.5,
    roughness: 0.3,
  }),
  jammedRed: new THREE.MeshStandardMaterial({
    color: '#e63946',
    emissive: '#c1121f',
    emissiveIntensity: 0.9,
    metalness: 0.4,
    roughness: 0.35,
  }),
  selectedRing: new THREE.MeshBasicMaterial({
    color: '#f7d581',
    transparent: true,
    opacity: 0.85,
  }),
  plateSurface: new THREE.MeshStandardMaterial({
    color: '#1b1f27',
    metalness: 0.65,
    roughness: 0.42,
  }),
  slateBench: new THREE.MeshStandardMaterial({
    color: '#12151b',
    metalness: 0.2,
    roughness: 0.78,
  }),
  vacuumGlass: new THREE.MeshPhysicalMaterial({
    color: '#d8f0ff',
    metalness: 0.05,
    roughness: 0.06,
    transparent: true,
    opacity: 0.14,
    transmission: 0.55,
    thickness: 0.25,
    ior: 1.48,
    depthWrite: false,
    side: THREE.DoubleSide,
  }),
};
