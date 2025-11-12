import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Text } from '@react-three/drei';
import { Suspense, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';

type CreativeTextSceneProps = {
  text: string;
  subtext?: string;
  fontUrl?: string;
};

function MovingLights() {
  const light1 = useRef<THREE.PointLight>(null);
  const light2 = useRef<THREE.PointLight>(null);
  const light3 = useRef<THREE.PointLight>(null);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (light1.current) light1.current.position.set(Math.sin(t) * 6, Math.cos(t * 1.5) * 2 + 2, 6);
    if (light2.current) light2.current.position.set(Math.cos(t * 0.8) * -7, Math.sin(t * 1.2) * 3, -4);
    if (light3.current) light3.current.position.set(Math.sin(t * 0.6) * 4, Math.cos(t * 0.9) * -3 - 1, 2);
  });
  return (
    <>
      <pointLight ref={light1} intensity={40} color={new THREE.Color('#aa3fff')} />
      <pointLight ref={light2} intensity={30} color={new THREE.Color('#f8522e')} />
      <pointLight ref={light3} intensity={20} color={new THREE.Color('#2196f3')} />
      <ambientLight intensity={0.25} />
    </>
  );
}

export function Stacked3DText({ text, fontUrl }: { text: string; fontUrl?: string }) {
  const layers = 20;
  const group = useRef<THREE.Group>(null);
  // Removed jiggle/idle wobble; keep the stacked text static with gradient layers
  const [exploded, setExploded] = useState(false);
  const [showStack, setShowStack] = useState(true);

  // Exploded text state
  const explodedGroup = useRef<THREE.Group>(null);
  const charPositions = useRef<THREE.Vector3[]>([]);
  const charVelocities = useRef<THREE.Vector3[]>([]);
  const targetPositions = useRef<THREE.Vector3[]>([]);
  const captured = useRef<boolean[]>([]);
  const nextCaptureIdx = useRef(0);
  const spacing = 0.75; // approximate per-character spacing in world units
  const baselineY = 0;
  const depthZ = 0.02; // slight depth offset to avoid z-fighting
  // dragPlane removed; click-to-snap behavior only
  const [rejoinProgress, setRejoinProgress] = useState(0);

  useFrame((_, delta) => {
    if (!group.current) return;
    // Exploded physics only
    if (exploded) {
      for (let i = 0; i < charPositions.current.length; i++) {
        if (captured.current[i]) {
          // ease captured char towards target
          const p = charPositions.current[i];
          const v = charVelocities.current[i];
          const target = targetPositions.current[i];
          const toTarget = target.clone().sub(p);
          v.add(toTarget.multiplyScalar(6 * delta));
          v.multiplyScalar(0.82);
          p.addScaledVector(v, delta);
          continue;
        }
        // gravity and damping
        const v = charVelocities.current[i];
        v.y -= 9.8 * delta * 0.6;
        v.multiplyScalar(0.985);
        charPositions.current[i].addScaledVector(v, delta);
        // soft bounds to keep nearby
        const p = charPositions.current[i];
        const radius = 8;
        if (p.length() > radius) {
          const pull = p.clone().normalize().multiplyScalar(-4 * delta);
          v.add(pull);
        }
        // ground collision at y = 0 (baseline)
        if (p.y < 0) {
          p.y = 0;
          v.y *= -0.35;
        }
      }
    }
    // Crossfade when rejoining
    if (rejoinProgress > 0) {
      const duration = 0.6;
      const next = Math.min(1, rejoinProgress + delta / duration);
      setRejoinProgress(next);
      const stackOpacity = next;
      const explodedOpacity = 1 - next;
      for (let i = 0; i < materialsStack.length; i++) {
        materialsStack[i].opacity = stackOpacity;
        materialsStack[i].needsUpdate = true;
      }
      for (let i = 0; i < materialsExploded.length; i++) {
        materialsExploded[i].opacity = explodedOpacity;
        materialsExploded[i].needsUpdate = true;
      }
      if (next >= 1) {
        setExploded(false);
        for (let i = 0; i < materialsExploded.length; i++) materialsExploded[i].opacity = 1;
        for (let i = 0; i < materialsStack.length; i++) materialsStack[i].opacity = 1;
        setRejoinProgress(0);
      }
    }
  });

  const materialsStack = useMemo(() => {
    const start = new THREE.Color('#aa3fff');
    const end = new THREE.Color('#f8522e');
    return new Array(layers).fill(0).map((_, i) => {
      const t = i / (layers - 1);
      const color = start.clone().lerp(end, t);
      const depthFactor = 1 - 0.15 * (i / (layers - 1));
      color.multiplyScalar(depthFactor);
      const isFront = i === 0;
      return new THREE.MeshStandardMaterial({ color, metalness: isFront ? 0.45 : 0.25, roughness: isFront ? 0.35 : 0.65, side: THREE.DoubleSide, transparent: true, opacity: 1 });
    });
  }, []);
  const materialsExploded = useMemo(() => {
    const start = new THREE.Color('#aa3fff');
    const end = new THREE.Color('#f8522e');
    return new Array(layers).fill(0).map((_, i) => {
      const t = i / (layers - 1);
      const color = start.clone().lerp(end, t);
      const depthFactor = 1 - 0.15 * (i / (layers - 1));
      color.multiplyScalar(depthFactor);
      const isFront = i === 0;
      return new THREE.MeshStandardMaterial({ color, metalness: isFront ? 0.45 : 0.25, roughness: isFront ? 0.35 : 0.65, side: THREE.DoubleSide, transparent: true, opacity: 1 });
    });
  }, []);

  const font = fontUrl || new URL('../../assets/fonts/Montserrat-Bold.ttf', import.meta.url).toString();

  function triggerExplode() {
    if (exploded) return;
    setExploded(true);
    setShowStack(false);
    charPositions.current = [];
    charVelocities.current = [];
    targetPositions.current = [];
    captured.current = [];
    nextCaptureIdx.current = 0;

    // Build targets along a baseline centered on text length (ignoring extra kerning; spaces add gap)
    const chars = Array.from(text);
    const totalWidth = chars.reduce((acc, ch) => acc + (ch === ' ' ? spacing * 0.6 : spacing), 0);
    let cursor = -totalWidth / 2;
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      const w = ch === ' ' ? spacing * 0.6 : spacing;
      const tx = cursor + w / 2;
      const ty = baselineY;
      const tz = depthZ;
      targetPositions.current.push(new THREE.Vector3(tx, ty, tz));
      cursor += w;

      // Initial scattered positions around text, kept within camera view
      const p = new THREE.Vector3((Math.random() - 0.5) * 4, 0.4 + Math.random() * 1.0, (Math.random() - 0.5) * 3);
      // Mild outward velocity on XZ plane, slight upward bias
      const dir = new THREE.Vector3((Math.random() - 0.5), Math.random() * 0.6 + 0.2, (Math.random() - 0.5)).normalize();
      const v = dir.multiplyScalar(4 + Math.random() * 4);
      charPositions.current.push(p);
      charVelocities.current.push(v);
      captured.current.push(ch === ' '); // spaces auto-captured
      if (ch === ' ') nextCaptureIdx.current += 1;
    }
  }

  function completeIfAllCaptured() {
    const all = captured.current.every((c) => c);
    if (all) {
      setTimeout(() => {
        setExploded(false);
        setShowStack(true);
      }, 250);
    }
  }

  function ExplodedChar({ i, ch }: { i: number; ch: string }) {
    const groupRef = useRef<THREE.Group>(null);
    useFrame(() => {
      const p = charPositions.current[i];
      if (groupRef.current && p) {
        groupRef.current.position.set(p.x, p.y, (p.z ?? 0) + 0.01);
      }
    });
    return (
      <group
        ref={groupRef}
        onPointerDown={(e) => {
          e.stopPropagation();
          // snap immediately on click
          const p = charPositions.current[i];
          const target = targetPositions.current[i];
          p.copy(target);
          charVelocities.current[i].set(0, 0, 0);
          captured.current[i] = true;
          completeIfAllCaptured();
        }}
      >
        {new Array(layers).fill(0).map((_, li) => (
          <Text
            key={`c-${i}-l-${li}`}
            font={font}
            fontSize={1.2}
            letterSpacing={0.01}
            anchorX="center"
            anchorY="middle"
          position={[0, 0, -li * 0.02]}
          scale={[1 - (li / (layers - 1)) * 0.1, 1 - (li / (layers - 1)) * 0.1, 1]}
            material={materialsExploded[li]}
            maxWidth={12}
            frustumCulled={false}
          castShadow={li === 0}
          outlineWidth={li === 0 ? 0.006 : 0}
          outlineColor={li === 0 ? '#111111' : undefined}
          >
            {ch}
          </Text>
        ))}
      </group>
    );
  }

  return (
    <group
      ref={group}
      position={[0, 0, 0]}
      onPointerDown={(e) => {
        e.stopPropagation();
        // Single-click explode trigger when not already exploded
        if (!exploded) {
          triggerExplode();
        }
      }}
   >
      {showStack && new Array(layers).fill(0).map((_, i) => (
        <Text
          key={i}
          font={font}
          fontSize={1.2}
          letterSpacing={0.01}
          anchorX="center"
          anchorY="middle"
          position={[0, 0, -i * 0.02]}
          scale={[1 - (i / (layers - 1)) * 0.1, 1 - (i / (layers - 1)) * 0.1, 1]}
          material={materialsStack[i]}
          maxWidth={12}
          frustumCulled={false}
          castShadow={i === 0}
          outlineWidth={i === 0 ? 0.006 : 0}
          outlineColor={i === 0 ? '#111111' : undefined}
        >
          {text}
        </Text>
      ))}

      {exploded && (
        <group ref={explodedGroup}>
          {Array.from(text).map((ch, i) => (
            <ExplodedChar key={`char-${i}`} i={i} ch={ch} />
          ))}
        </group>
      )}
    </group>
  );
}

export default function CreativeTextScene({ text, subtext, fontUrl }: CreativeTextSceneProps) {
  return (
    <Canvas camera={{ position: [0, 0, 8], fov: 50 }} gl={{ antialias: true }}>
      <color attach="background" args={[new THREE.Color('#0e0e11')]} />
      {/* Fog for depth */}
      <fog attach="fog" args={[new THREE.Color('#0e0e11'), 8, 18]} />

      <Suspense fallback={null}>
        <MovingLights />
        <Stacked3DText text={text} fontUrl={fontUrl} />
        {subtext && (
          <Text
            font={fontUrl || new URL('../../assets/fonts/Montserrat-Regular.ttf', import.meta.url).toString()}
            position={[0, -1.7, 0]}
            fontSize={0.34}
            anchorX="center"
            anchorY="middle"
            color="#cccccc"
            maxWidth={10}
            outlineWidth={0.005}
            outlineColor="#000000"
          >
            {subtext}
          </Text>
        )}
      </Suspense>
      <OrbitControls enableDamping dampingFactor={0.06} minDistance={5} maxDistance={12} />
    </Canvas>
  );
}


