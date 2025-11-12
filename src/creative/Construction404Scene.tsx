import { Canvas, useFrame, ThreeElements } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Stacked3DText } from './CreativeTextScene';
import * as THREE from 'three';
import { memo, useEffect, useMemo, useRef, useState } from 'react';

// Simple physics-like body
type BodyState = { position: THREE.Vector3; velocity: THREE.Vector3; rotation: THREE.Euler; angular: THREE.Vector3; mass: number };

function useImpulseBody(initial: { position: any; mass?: number }) {
  const state = useRef<BodyState>({
    position: Array.isArray(initial.position)
      ? new THREE.Vector3(initial.position[0], initial.position[1], initial.position[2])
      : (initial.position as THREE.Vector3).clone(),
    velocity: new THREE.Vector3(),
    rotation: new THREE.Euler(0, 0, 0),
    angular: new THREE.Vector3(),
    mass: initial.mass ?? 1,
  });

  const api = useMemo(
    () => ({
      applyImpulse: (impulse: THREE.Vector3) => {
        state.current.velocity.add(impulse.clone().multiplyScalar(1 / state.current.mass));
      },
      applyAngularImpulse: (impulse: THREE.Vector3) => {
        state.current.angular.add(impulse.clone().multiplyScalar(1 / state.current.mass));
      },
      getState: () => state.current,
    }),
    []
  );

  return api;
}

const Ground = memo((props: ThreeElements['mesh']) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const texture = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 1024;
    const ctx = c.getContext('2d')!;
    // pure white background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, c.width, c.height);
    // draw home gradient softly over white (reduced alpha for a lighter feel)
    const grad = ctx.createLinearGradient(0, 0, c.width, 0);
    grad.addColorStop(0.0, '#AA3FFF');
    grad.addColorStop(1.0, '#F8522E');
    ctx.globalAlpha = 0.35; // mild but visible gradient
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.globalAlpha = 1.0;
    // add very subtle noise so it doesn't band
    ctx.fillStyle = 'rgba(255,255,255,0.015)';
    for (let i = 0; i < 1500; i++) {
      const x = Math.random() * c.width;
      const y = Math.random() * c.height;
      const r = Math.random() * 1.2;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.repeat.set(1, 1);
    return t;
  }, []);

  return (
    <mesh ref={meshRef} receiveShadow rotation-x={-Math.PI / 2} {...props}>
      <planeGeometry args={[200, 200, 1, 1]} />
      <meshStandardMaterial map={texture} roughness={1.0} metalness={0.0} color="#ffffff" />
    </mesh>
  );
});

// makeStripeTexture removed with CautionTape

// CautionTape removed per request

const Dust = memo(() => {
  const ref = useRef<THREE.Points>(null);
  const [positions] = useState(() => {
    const arr = new Float32Array(2000 * 3);
    for (let i = 0; i < 2000; i++) {
      arr[i * 3 + 0] = (Math.random() - 0.5) * 60;
      arr[i * 3 + 1] = Math.random() * 25 + 2;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 60;
    }
    return arr;
  });
  useFrame((_, delta) => {
    const geo = ref.current?.geometry as THREE.BufferGeometry;
    if (!geo) return;
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      let y = pos.getY(i) - delta * (0.5 + Math.random() * 0.2);
      if (y < 0) y = 25;
      pos.setY(i, y);
    }
    pos.needsUpdate = true;
  });
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={positions.length / 3} array={positions} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial size={0.06} sizeAttenuation color="#d2b48c" transparent opacity={0.25} />
    </points>
  );
});

function HazardLight({ position }: { position: [number, number, number] }) {
  const ref = useRef<THREE.PointLight>(null);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (ref.current) ref.current.intensity = Math.max(0, Math.sin(t * 6)) * 2.5;
  });
  return <pointLight ref={ref} position={position} color="#ff6a00" />;
}

// Removed unused Block component

function Debris({ initialPosition, hue, sat = 0.7, light = 0.55, isEvil = false, forceBlack = false, blastSignal = 0, onEvilClick }: { initialPosition: [number, number, number]; hue?: number; sat?: number; light?: number; isEvil?: boolean; forceBlack?: boolean; blastSignal?: number; onEvilClick?: () => void }) {
  const ref = useRef<THREE.Mesh>(null);
  const body = useImpulseBody({ position: initialPosition, mass: 0.5 });
  const pressedRef = useRef(false);
  const activeTimer = useRef(0); // seconds since activation
  const burstTime = useRef(0); // countdown for scale burst
  const hueOffset = useRef(typeof hue === 'number' ? ((hue % 1) + 1) % 1 : Math.random());
  const satRef = useRef(Math.max(0, Math.min(1, sat)));
  const lightRef = useRef(Math.max(0, Math.min(1, light)));
  const swirlDir = useRef(new THREE.Vector3((Math.random() - 0.5), (Math.random() * 0.5 + 0.2), (Math.random() - 0.5)).normalize());
  const maxSpeed = 10;
  const boundRadius = 20; // keep pebbles around a moderately sized area
  const lastBlast = useRef(0);

  useEffect(() => {
    body.applyImpulse(new THREE.Vector3((Math.random() - 0.5) * 2, Math.random() * 2, (Math.random() - 0.5) * 2));
  }, []);

  useFrame(({ clock }, delta) => {
    const s = body.getState();

    // Apply gravity and damping
    s.velocity.y -= 9.8 * delta;
    s.velocity.multiplyScalar(0.995);
    s.angular.multiplyScalar(0.99);

    // If pressed, add a creative swirl acceleration and spin-up
    if (pressedRef.current) {
      activeTimer.current += delta;
      const t = clock.getElapsedTime();
      const swirl = swirlDir.current
        .clone()
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.sin(t * 3 + hueOffset.current * Math.PI * 2) * 0.8)
        .multiplyScalar(12 * delta);
      body.applyImpulse(swirl);
      body.applyAngularImpulse(new THREE.Vector3(Math.sin(t * 5) * 0.5, Math.cos(t * 4) * 0.5, Math.sin(t * 6) * 0.5));

      // Gentle speed cap
      const speed = s.velocity.length();
      if (speed > maxSpeed) {
        s.velocity.multiplyScalar(maxSpeed / Math.max(1e-6, speed));
      }
    } else {
      // decay active timer when not pressed for emissive/scale easing
      activeTimer.current = Math.max(0, activeTimer.current - delta * 2);
    }

    // Integrate position
    s.position.addScaledVector(s.velocity, delta);

    // Ground collision
    if (s.position.y < 0.15) {
      s.position.y = 0.15;
      s.velocity.y *= -0.2;
    }

    // Keep within a soft boundary; steer back inwards instead of removing
    const dist = s.position.length();
    if (dist > boundRadius) {
      const inward = s.position.clone().normalize().multiplyScalar(-1);
      s.velocity.add(inward.multiplyScalar(4 * delta * (dist / boundRadius)));
    }

    // Global blast
    if (blastSignal !== lastBlast.current) {
      lastBlast.current = blastSignal;
      const dir = s.position.clone().normalize();
      if (dir.lengthSq() < 1e-4) dir.set(Math.random() - 0.5, 1, Math.random() - 0.5).normalize();
      body.applyImpulse(dir.multiplyScalar(12 + Math.random() * 10));
      body.applyAngularImpulse(new THREE.Vector3(Math.random(), Math.random(), Math.random()).multiplyScalar(3));
    }

    // Write transforms
    if (ref.current) {
      ref.current.position.copy(s.position);
      // Base slow tumble plus angular state
      ref.current.rotation.x += 0.01;

      // Visuals: emissive glow and scale pulse when active
      const mat = ref.current.material as THREE.MeshStandardMaterial;
      const activeT = Math.min(1, activeTimer.current);
      const pulse = 1 + Math.sin(clock.getElapsedTime() * 12) * 0.07 * activeT;
      ref.current.scale.setScalar(1 * pulse + (burstTime.current > 0 ? 0.15 : 0));

      // Color handling: global black flash vs rainbow/evil
      if (mat) {
        if (forceBlack && !isEvil) {
          mat.color.set('#111111');
          mat.emissive.set('#000000');
          mat.emissiveIntensity = 0.0;
        } else {
          mat.color.setHSL(hueOffset.current, satRef.current, lightRef.current);
          const emi = isEvil
            ? new THREE.Color('#ff1744')
            : new THREE.Color().setHSL(hueOffset.current, Math.min(1, satRef.current * 0.8), Math.max(0, lightRef.current - 0.2));
          mat.emissive.copy(emi);
          mat.emissiveIntensity = isEvil ? 0.6 : 0.1;
        }
      }
    }

    // Handle burst decay
    if (burstTime.current > 0) burstTime.current = Math.max(0, burstTime.current - delta);
  });

  return (
    <mesh
      ref={ref}
      castShadow
      frustumCulled={false}
      position={initialPosition as any}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (isEvil) {
          onEvilClick?.();
        } else {
          pressedRef.current = true;
          burstTime.current = 0.18; // quick pop
          // Kick with a strong impulse in a fun direction
          const dir = new THREE.Vector3((Math.random() - 0.5) * 2, 1.2 + Math.random() * 0.8, (Math.random() - 0.5) * 2).normalize();
          body.applyImpulse(dir.multiplyScalar(6 + Math.random() * 6));
          body.applyAngularImpulse(new THREE.Vector3(Math.random(), Math.random(), Math.random()).multiplyScalar(2));
        }
      }}
      onPointerUp={(e) => {
        e.stopPropagation();
        pressedRef.current = false;
      }}
      onPointerOut={() => {
        pressedRef.current = false;
      }}
    >
      {isEvil ? (
        <icosahedronGeometry args={[0.6 + Math.random() * 0.25]} />
      ) : (
        <tetrahedronGeometry args={[0.55 + Math.random() * 0.25]} />
      )}
      <meshStandardMaterial
        color={new THREE.Color().setHSL(hueOffset.current, satRef.current, lightRef.current)}
        roughness={0.8}
        metalness={0.15}
        emissive={new THREE.Color().setHSL(hueOffset.current, Math.min(1, satRef.current * 0.8), Math.max(0, lightRef.current - 0.2))}
        emissiveIntensity={0.1}
      />
    </mesh>
  );
}

export default function Construction404Scene({ text = 'Page Not Found' }: { text?: string }) {
  const count = 300;
  const golden = 0.61803398875; // golden angle hue distribution for even rainbow coverage
  const [debris] = useState(() => new Array(count).fill(0).map((_, i) => ({
    id: i,
    position: [ (Math.random()-0.5)*40, 0.3 + Math.random()*1, (Math.random()-0.5)*40 ] as [number, number, number],
    hue: (i * golden) % 1,
    // more vivid saturation/lightness ranges for full rainbow coverage
    sat: 0.85 + 0.15 * Math.random(),
    light: 0.5 + 0.2 * Math.random(),
    isEvil: Math.random() < 0.06,
  })));

  const [forceBlack, setForceBlack] = useState(false);
  const [blastSignal, setBlastSignal] = useState(0);

  function triggerAllBlackFlash() {
    setForceBlack(true);
    setTimeout(() => setForceBlack(false), 1200);
  }

  function triggerBlast() {
    setBlastSignal((n) => n + 1);
  }

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ fov: 45, position: [8, 6, 10] }}
      gl={{ antialias: true, alpha: true }}
      onCreated={({ gl }) => {
        gl.shadowMap.enabled = true;
        gl.shadowMap.type = THREE.PCFSoftShadowMap;
      }}
    >

      {/* Lights */}
      <directionalLight castShadow intensity={2} position={[10, 12, 6]} shadow-mapSize-width={2048} shadow-mapSize-height={2048} />
      <ambientLight intensity={0.5} />
      <HazardLight position={[0, 1.3, -3]} />
      <HazardLight position={[3, 1.3, -2]} />

      {/* Ground and tape */}
      <Ground onClick={(e: any) => { if (e.shiftKey) triggerAllBlackFlash(); }} />
      {/* Caution tapes removed per request */}

      {/* Brand-gradient 3D text */}
      <group position={[0, 1.6, 0]}>
        <Stacked3DText text={text} />
      </group>

      {/* Debris */}
      {debris.map((d) => (
        <Debris
          key={d.id}
          initialPosition={d.position}
          hue={d.hue}
          sat={d.sat}
          light={d.light}
          isEvil={d.isEvil}
          forceBlack={forceBlack}
          blastSignal={blastSignal}
          onEvilClick={triggerBlast}
        />
      ))}

      {/* Dust */}
      <Dust />

      {/* Controls from a diorama angle */}
      <OrbitControls enablePan={false} minDistance={6} maxDistance={30} target={new THREE.Vector3(0, 1.2, 0) as unknown as [number, number, number]} />
    </Canvas>
  );
}


