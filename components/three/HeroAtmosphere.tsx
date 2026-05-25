"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

// A full-bleed 3D atmosphere layer drawn over the hero sky. It adds:
//   1. A wide nebula plate that drifts very slowly behind the moon
//   2. Two layers of dust particles at different depths, drifting upward
//   3. Periodic comets that arc across the sky
//   4. A glowing thread between the two city stars (left + right panels)
//      that pulses with a traveling spark
//
// Everything is additive-blended over the existing CSS dual-sky panels so
// the day-side stays daytime and the night-side stays starry — the
// atmosphere is the connective tissue between them.

type Comet = {
  start: THREE.Vector3;
  dir: THREE.Vector3;
  total: number;
  life: number;
};

function NebulaPlate() {
  const ref = useRef<THREE.Mesh>(null!);
  const tex = useMemo(() => createNebulaTexture(), []);

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.elapsedTime;
    // A very slow lateral drift + breath.
    ref.current.position.x = Math.sin(t * 0.05) * 0.8;
    ref.current.position.y = Math.cos(t * 0.04) * 0.4;
    ref.current.rotation.z = t * 0.01;
    const s = 7 + Math.sin(t * 0.18) * 0.25;
    ref.current.scale.set(s, s * 0.7, 1);
  });

  return (
    <mesh ref={ref} position={[0, 0, -8]}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial
        map={tex}
        transparent
        opacity={0.55}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  );
}

// A procedural nebula painted onto a canvas — soft blobs in rose, peach,
// lavender, on a transparent background.
function createNebulaTexture(): THREE.Texture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return new THREE.Texture();
  }

  const blobs = [
    { x: 0.32, y: 0.42, r: 0.32, color: "rgba(244,167,185,0.55)" },
    { x: 0.62, y: 0.5, r: 0.28, color: "rgba(255,211,165,0.45)" },
    { x: 0.5, y: 0.62, r: 0.42, color: "rgba(107,91,149,0.35)" },
    { x: 0.78, y: 0.32, r: 0.22, color: "rgba(201,184,232,0.45)" },
    { x: 0.2, y: 0.68, r: 0.2, color: "rgba(58,46,110,0.5)" },
  ];

  for (const b of blobs) {
    const cx = b.x * size;
    const cy = b.y * size;
    const r = b.r * size;
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    grad.addColorStop(0, b.color);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // A faint dust texture overlay so the nebula has grain.
  const grainData = ctx.getImageData(0, 0, size, size);
  for (let i = 0; i < grainData.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 18;
    grainData.data[i] = clamp(grainData.data[i] + n);
    grainData.data[i + 1] = clamp(grainData.data[i + 1] + n);
    grainData.data[i + 2] = clamp(grainData.data[i + 2] + n);
  }
  ctx.putImageData(grainData, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

function clamp(v: number) {
  return Math.max(0, Math.min(255, v));
}

// ── Dust particles ─────────────────────────────────────────────────────────

function DustLayer({
  count,
  depth,
  color,
  size,
  speed,
  seed,
}: {
  count: number;
  depth: number;
  color: string;
  size: number;
  speed: number;
  seed: number;
}) {
  const sprite = useMemo(() => createSparkleTexture(), []);
  const ref = useRef<THREE.Points>(null!);

  const { positions, sizes, phases, lifetimes } = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const lifetimes = new Float32Array(count);
    let s = seed;
    const rand = () => {
      s = (s + 0x6d2b79f5) | 0;
      let r = Math.imul(s ^ (s >>> 15), 1 | s);
      r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rand() - 0.5) * 30;
      positions[i * 3 + 1] = (rand() - 0.5) * 18;
      positions[i * 3 + 2] = -rand() * depth;
      sizes[i] = size * (0.5 + rand());
      phases[i] = rand() * Math.PI * 2;
      lifetimes[i] = 8 + rand() * 14;
    }
    return { positions, sizes, phases, lifetimes };
  }, [count, depth, size, seed]);

  const geom = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    g.setAttribute("size", new THREE.BufferAttribute(sizes, 1));
    g.setAttribute("phase", new THREE.BufferAttribute(phases, 1));
    g.setAttribute("lifetime", new THREE.BufferAttribute(lifetimes, 1));
    return g;
  }, [positions, sizes, phases, lifetimes]);

  const mat = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uMap: { value: sprite },
        uColor: { value: new THREE.Color(color) },
        uSpeed: { value: speed },
      },
      vertexShader: /* glsl */ `
        attribute float size;
        attribute float phase;
        attribute float lifetime;
        uniform float uTime;
        uniform float uSpeed;
        varying float vTwinkle;

        void main() {
          vec3 p = position;
          // Drift upward, wrap at top.
          float driftY = mod(p.y + uTime * uSpeed, 20.0) - 10.0;
          p.y = driftY;
          // A little lateral sway driven by phase.
          p.x += sin(uTime * 0.2 + phase) * 0.3;

          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float tw = 0.6 + 0.4 * sin(uTime * 0.9 + phase * 3.0);
          vTwinkle = tw;
          gl_Position = projectionMatrix * mv;
          gl_PointSize = size * (380.0 / -mv.z) * tw;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform vec3 uColor;
        varying float vTwinkle;
        void main() {
          vec4 c = texture2D(uMap, gl_PointCoord);
          gl_FragColor = vec4(uColor, c.a * vTwinkle);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
  }, [sprite, color, speed]);

  useFrame((state) => {
    mat.uniforms.uTime.value = state.clock.elapsedTime;
  });

  return <points ref={ref} geometry={geom} material={mat} />;
}

function createSparkleTexture(): THREE.Texture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.Texture();
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.45, "rgba(255,255,255,0.5)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(canvas);
  t.minFilter = THREE.LinearFilter;
  return t;
}

// ── Comets ─────────────────────────────────────────────────────────────────

function Comets() {
  const groupRef = useRef<THREE.Group>(null!);
  const comets = useRef<Comet[]>([]);
  const tex = useMemo(() => createSparkleTexture(), []);

  useEffect(() => {
    let timer: number;
    const spawn = () => {
      // From upper-left, going down-right (a generous diagonal across the hero).
      const start = new THREE.Vector3(
        -10 + Math.random() * 6,
        5 + Math.random() * 3,
        -3 - Math.random() * 3
      );
      const dir = new THREE.Vector3(
        0.65 + Math.random() * 0.35,
        -0.35 - Math.random() * 0.2,
        0
      )
        .normalize()
        .multiplyScalar(7 + Math.random() * 3);
      const total = 2 + Math.random() * 0.6;
      comets.current.push({ start, dir, total, life: total });
    };
    const schedule = () => {
      const delay = 9000 + Math.random() * 18000;
      timer = window.setTimeout(() => {
        spawn();
        schedule();
      }, delay);
    };
    window.setTimeout(spawn, 4000);
    schedule();
    return () => window.clearTimeout(timer);
  }, []);

  useFrame((_, dt) => {
    if (!groupRef.current) return;
    // Trim expired.
    comets.current = comets.current.filter((c) => {
      c.life -= dt;
      return c.life > 0;
    });
    groupRef.current.clear();
    for (const c of comets.current) {
      const progress = 1 - c.life / c.total;
      const head = c.start.clone().add(c.dir.clone().multiplyScalar(progress));

      // Tail trail using a thin gradient mesh — six small sprites lagged behind.
      for (let i = 0; i < 7; i++) {
        const lag = i * 0.04;
        const p = c.start.clone().add(c.dir.clone().multiplyScalar(Math.max(0, progress - lag)));
        const sprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: tex,
            color: 0xfff6ec,
            transparent: true,
            opacity: (1 - i / 7) * Math.sin(progress * Math.PI) * 0.9,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          })
        );
        sprite.position.copy(p);
        sprite.scale.setScalar(0.18 + (1 - i / 7) * 0.18);
        groupRef.current.add(sprite);
      }

      // Bright head
      const head2 = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: tex,
          color: 0xffe9c6,
          transparent: true,
          opacity: Math.sin(progress * Math.PI) * 1,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      head2.position.copy(head);
      head2.scale.setScalar(0.4);
      groupRef.current.add(head2);
    }
  });

  return <group ref={groupRef} />;
}

// ── Constellation thread between the two city stars ────────────────────────

// The two city stars sit inside the CitySide CSS layout, at top-[24%] horizontally
// at "left-[28%]" / "right-[28%]" of each half. In our 3D coordinate system the
// camera is at z=2 with a 60° FOV looking at z=-8. We just approximate matching
// positions in 3D so the thread visually connects the two stars.

function CityThread({
  parallax,
}: {
  parallax: { x: number; y: number };
}) {
  const a = useMemo(() => new THREE.Vector3(-3.6, 1.7, -2), []);
  const b = useMemo(() => new THREE.Vector3(3.6, 1.7, -2), []);

  const points = useMemo(() => {
    // Light gentle arc rising above the moon center.
    const pts: THREE.Vector3[] = [];
    const steps = 80;
    for (let i = 0; i <= steps; i++) {
      const tt = i / steps;
      const x = a.x + (b.x - a.x) * tt;
      const y = a.y + (b.y - a.y) * tt + Math.sin(tt * Math.PI) * 0.6;
      const z = a.z + (b.z - a.z) * tt;
      pts.push(new THREE.Vector3(x, y, z));
    }
    return pts;
  }, [a, b]);

  const curve = useMemo(() => new THREE.CatmullRomCurve3(points), [points]);

  // Pulse traveling along the thread.
  const pulseRef = useRef<THREE.Mesh>(null!);
  useFrame((state) => {
    if (!pulseRef.current) return;
    const t = (state.clock.elapsedTime * 0.18) % 1;
    const p = curve.getPoint(t);
    pulseRef.current.position.copy(p);
    // Soft parallax — both the thread and the pulse drift slightly with mouse.
    pulseRef.current.position.x += parallax.x * 0.25;
    pulseRef.current.position.y += parallax.y * 0.25;
  });

  return (
    <group>
      {/* Soft outer glow */}
      <mesh position={[parallax.x * 0.25, parallax.y * 0.25, 0]}>
        <tubeGeometry args={[curve, 80, 0.038, 12, false]} />
        <meshBasicMaterial
          color="#F4A7B9"
          transparent
          opacity={0.18}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      {/* Bright thin core */}
      <mesh position={[parallax.x * 0.25, parallax.y * 0.25, 0]}>
        <tubeGeometry args={[curve, 80, 0.012, 8, false]} />
        <meshBasicMaterial
          color="#FFF6EC"
          transparent
          opacity={0.55}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      {/* Traveling pulse */}
      <mesh ref={pulseRef}>
        <sphereGeometry args={[0.07, 16, 16]} />
        <meshBasicMaterial
          color="#FFD3A5"
          transparent
          opacity={0.95}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

// ── Parallax ───────────────────────────────────────────────────────────────

function useParallax(amount = 0.5) {
  const target = useRef({ x: 0, y: 0 });
  const [out, setOut] = useState({ x: 0, y: 0 });
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const x = (e.clientX / window.innerWidth) * 2 - 1;
      const y = (e.clientY / window.innerHeight) * 2 - 1;
      target.current = { x: x * amount, y: -y * amount };
    };
    window.addEventListener("mousemove", onMove);
    return () => window.removeEventListener("mousemove", onMove);
  }, [amount]);
  useFrame(() => {
    setOut((prev) => ({
      x: prev.x + (target.current.x - prev.x) * 0.05,
      y: prev.y + (target.current.y - prev.y) * 0.05,
    }));
  });
  return out;
}

function CameraDrift({ parallax }: { parallax: { x: number; y: number } }) {
  const { camera } = useThree();
  useFrame(() => {
    camera.position.x += (parallax.x * 0.6 - camera.position.x) * 0.05;
    camera.position.y += (parallax.y * 0.4 - camera.position.y) * 0.05;
    camera.lookAt(0, 0, -8);
  });
  return null;
}

function Scene() {
  const parallax = useParallax();
  return (
    <>
      <NebulaPlate />
      {/* Far layer — slow, larger, more transparent */}
      <DustLayer count={140} depth={24} color="#C9B8E8" size={0.06} speed={0.05} seed={13} />
      {/* Mid layer */}
      <DustLayer count={110} depth={16} color="#FFD3A5" size={0.05} speed={0.09} seed={47} />
      {/* Near layer — small, brighter, faster */}
      <DustLayer count={80} depth={9} color="#F4A7B9" size={0.04} speed={0.14} seed={91} />
      <Comets />
      <CityThread parallax={parallax} />
      <CameraDrift parallax={parallax} />
    </>
  );
}

export function HeroAtmosphere({ className = "" }: { className?: string }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  return (
    <div className={`pointer-events-none absolute inset-0 ${className}`}>
      <Canvas
        camera={{ position: [0, 0, 2], fov: 60, near: 0.1, far: 100 }}
        dpr={[1, 1.5]}
        gl={{ alpha: true, antialias: false }}
        style={{ background: "transparent" }}
      >
        <Scene />
      </Canvas>
    </div>
  );
}
