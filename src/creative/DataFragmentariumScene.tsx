import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { OrbitControls, Text } from '@react-three/drei';
import { MeshSurfaceSampler } from 'three-stdlib';

type FragmentariumProps = {
  durationChaos?: number; // seconds of explosion
  durationRebuild?: number; // seconds of reconstruction
  instances?: number;
  targets?: Float32Array | null; // optional precomputed target positions
};

function generateTargets(count: number) {
  // Sample positions on a torus knot
  const curve = new THREE.TorusKnotGeometry(2.2, 0.6, 200, 36);
  const positions: number[] = [];
  const normals: number[] = [];
  for (let i = 0; i < count; i++) {
    const idx = Math.floor(Math.random() * curve.attributes.position.count);
    const px = (curve.attributes.position as THREE.BufferAttribute).getX(idx);
    const py = (curve.attributes.position as THREE.BufferAttribute).getY(idx);
    const pz = (curve.attributes.position as THREE.BufferAttribute).getZ(idx);
    positions.push(px, py, pz);
    const nx = (curve.attributes.normal as THREE.BufferAttribute).getX(idx);
    const ny = (curve.attributes.normal as THREE.BufferAttribute).getY(idx);
    const nz = (curve.attributes.normal as THREE.BufferAttribute).getZ(idx);
    normals.push(nx, ny, nz);
  }
  curve.dispose();
  return { positions, normals };
}

const Fragments = memo(({ durationChaos = 5.5, durationRebuild = 2.5, instances = 2000, targets = null }: FragmentariumProps) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const { positions, normals } = useMemo(() => (targets ? { positions: Array.from(targets), normals: new Array(targets.length).fill(0) } : generateTargets(instances)), [instances, targets]);
  const startPos = useMemo(() => new Float32Array(instances * 3), [instances]);
  const velocity = useMemo(() => new Float32Array(instances * 3), [instances]);
  const targetPos = useMemo(() => new Float32Array(positions), [positions]);

  // palette function from brand purple->tomato
  const getColor = (i: number) => new THREE.Color('#aa3fff').lerp(new THREE.Color('#f8522e'), i / Math.max(1, instances - 1));

  useLayoutEffect(() => {
    // Initialize start positions at center and give random velocity for chaos
    for (let i = 0; i < instances; i++) {
      const i3 = i * 3;
      startPos[i3 + 0] = 0;
      startPos[i3 + 1] = 0;
      startPos[i3 + 2] = 0;
      const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      const speed = 14 + Math.random() * 12;
      velocity[i3 + 0] = dir.x * speed;
      velocity[i3 + 1] = dir.y * speed;
      velocity[i3 + 2] = dir.z * speed;
    }
    // setup matrices
    for (let i = 0; i < instances; i++) {
      const i3 = i * 3;
      dummy.position.set(startPos[i3], startPos[i3 + 1], startPos[i3 + 2]);
      dummy.scale.setScalar(0.08 + Math.random() * 0.12);
      dummy.updateMatrix();
      meshRef.current!.setMatrixAt(i, dummy.matrix);
      meshRef.current!.setColorAt(i, getColor(i));
    }
    meshRef.current!.instanceMatrix.needsUpdate = true;
    if (meshRef.current!.instanceColor) meshRef.current!.instanceColor.needsUpdate = true;
  }, [instances, dummy, startPos, velocity]);

  const t0 = useRef<number | null>(null);
  const phase = useRef<'chaos' | 'recon' | 'settled'>('chaos');

  useFrame(({ clock }, delta) => {
    if (!meshRef.current) return;
    if (t0.current === null) t0.current = clock.getElapsedTime();
    const elapsed = clock.getElapsedTime() - t0.current;

    if (elapsed >= durationChaos && phase.current === 'chaos') {
      phase.current = 'recon';
    } else if (elapsed >= durationChaos + durationRebuild && phase.current === 'recon') {
      phase.current = 'settled';
    }

    for (let i = 0; i < instances; i++) {
      const i3 = i * 3;
      if (phase.current === 'chaos') {
        // ballistic motion with slight drag
        startPos[i3 + 0] += velocity[i3 + 0] * delta;
        startPos[i3 + 1] += velocity[i3 + 1] * delta;
        startPos[i3 + 2] += velocity[i3 + 2] * delta;
        velocity[i3 + 0] *= 0.985;
        velocity[i3 + 1] *= 0.985;
        velocity[i3 + 2] *= 0.985;
        dummy.position.set(startPos[i3 + 0], startPos[i3 + 1], startPos[i3 + 2]);
      } else if (phase.current === 'recon') {
        // lerp back to target positions
        const t = Math.min(1, (elapsed - durationChaos) / durationRebuild);
        const ease = t * t * (3 - 2 * t); // smoothstep
        const tx = targetPos[i3 + 0];
        const ty = targetPos[i3 + 1];
        const tz = targetPos[i3 + 2];
        const x = THREE.MathUtils.lerp(startPos[i3 + 0], tx, ease);
        const y = THREE.MathUtils.lerp(startPos[i3 + 1], ty, ease);
        const z = THREE.MathUtils.lerp(startPos[i3 + 2], tz, ease);
        dummy.position.set(x, y, z);
      } else {
        // settled on targets with subtle breathing
        const n = new THREE.Vector3(normals[i3 + 0], normals[i3 + 1], normals[i3 + 2]);
        const wobble = Math.sin(clock.getElapsedTime() * 1.5 + i) * 0.02;
        dummy.position.set(targetPos[i3 + 0] + n.x * wobble, targetPos[i3 + 1] + n.y * wobble, targetPos[i3 + 2] + n.z * wobble);
      }
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined as any, undefined as any, instances]}>
      <tetrahedronGeometry args={[1, 0]} />
      {/* Use Basic material so brand colors pop regardless of lighting */}
      <meshBasicMaterial vertexColors />
    </instancedMesh>
  );
});

function FlashLight() {
  const [flash, setFlash] = useState(0);
  const light = useRef<THREE.PointLight>(null);
  useFrame(() => {
    if (flash > 0 && light.current) {
      const next = Math.max(0, flash - 0.05);
      setFlash(next);
      light.current.intensity = next * 10;
    }
  });
  return <pointLight ref={light} position={[0, 0, 0]} intensity={0} color="#ffffff" />;
}

export default function DataFragmentariumScene() {
  const textRef = useRef<THREE.Mesh>(null);
  const [targets, setTargets] = useState<Float32Array | null>(null);

  useEffect(() => {
    if (!textRef.current) return;
    const geom = textRef.current.geometry as THREE.BufferGeometry | undefined;
    if (!geom || !geom.attributes.position) return;
    const mesh = new THREE.Mesh(geom, undefined);
    const sampler = new MeshSurfaceSampler(mesh).build();
    const count = 2000;
    const arr = new Float32Array(count * 3);
    const p = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      sampler.sample(p);
      arr[i * 3 + 0] = p.x;
      arr[i * 3 + 1] = p.y;
      arr[i * 3 + 2] = p.z;
    }
    setTargets(arr);
  }, [textRef.current]);

  return (
    <Canvas camera={{ position: [0, 0, 9], fov: 50 }} gl={{ antialias: true, alpha: true }}>
      {/* Lights */}
      <ambientLight intensity={0.5} />
      <pointLight position={[0, 0, 0]} intensity={1.2} color="#aa3fff" />
      <pointLight position={[3, 1.5, 2]} intensity={1} color="#f8522e" />
      <FlashLight />

      {/* Grid context */}
      <gridHelper args={[40, 40, '#ffffff', '#ffffff']} position={[0, -4, 0]} />

      {/* Hidden text to sample target positions from */}
      <group position={[0, 0, 0]}>
        <Text
          ref={textRef as any}
          font={new URL('../../assets/fonts/Montserrat-Bold.ttf', import.meta.url).toString()}
          fontSize={0.8}
          maxWidth={8}
          textAlign="center"
          anchorX="center"
          anchorY="middle"
          fillOpacity={0}
          outlineWidth={0}
          color="#000000"
        >
          {`Something went wrong`}
        </Text>
      </group>

      {/* Animated instanced fragments that reconstruct into the text */}
      <Fragments targets={targets} />

      <OrbitControls enablePan={false} enableZoom={false} />
    </Canvas>
  );
}


