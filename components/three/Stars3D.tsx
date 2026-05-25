"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

// Deterministic PRNG so SSR/CSR agree on positions if ever needed.
function mulberry32(seed: number) {
  let t = seed;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

// Build a circular star sprite as a canvas texture — soft, glowing, anti-aliased.
function useStarSprite(): THREE.Texture {
  const tex = useMemo(() => {
    const size = 64;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    const gradient = ctx.createRadialGradient(
      size / 2,
      size / 2,
      0,
      size / 2,
      size / 2,
      size / 2
    );
    gradient.addColorStop(0, "rgba(255,246,236,1)");
    gradient.addColorStop(0.4, "rgba(255,246,236,0.55)");
    gradient.addColorStop(1, "rgba(255,246,236,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
    const t = new THREE.CanvasTexture(canvas);
    t.minFilter = THREE.LinearFilter;
    return t;
  }, []);
  return tex;
}

function StarPoints({ count, depth }: { count: number; depth: number }) {
  const ref = useRef<THREE.Points>(null!);
  const sprite = useStarSprite();

  // Build positions, sizes, and per-star phase offsets for twinkle.
  const { positions, sizes, phases } = useMemo(() => {
    const rand = mulberry32(11);
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      // Cylindrical volume, deeper Z than wide.
      positions[i * 3 + 0] = (rand() - 0.5) * 30;
      positions[i * 3 + 1] = (rand() - 0.5) * 18;
      positions[i * 3 + 2] = -rand() * depth;
      sizes[i] = 0.05 + rand() * 0.22;
      phases[i] = rand() * Math.PI * 2;
    }
    return { positions, sizes, phases };
  }, [count, depth]);

  const geom = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    g.setAttribute("size", new THREE.BufferAttribute(sizes, 1));
    g.setAttribute("phase", new THREE.BufferAttribute(phases, 1));
    return g;
  }, [positions, sizes, phases]);

  const mat = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uMap: { value: sprite },
      },
      vertexShader: /* glsl */ `
        attribute float size;
        attribute float phase;
        uniform float uTime;
        varying float vTwinkle;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float tw = 0.55 + 0.45 * sin(uTime * 0.8 + phase * 2.4);
          vTwinkle = tw;
          gl_Position = projectionMatrix * mv;
          gl_PointSize = size * (320.0 / -mv.z) * tw;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        varying float vTwinkle;
        void main() {
          vec4 c = texture2D(uMap, gl_PointCoord);
          gl_FragColor = vec4(c.rgb, c.a * vTwinkle);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
  }, [sprite]);

  useFrame((state) => {
    mat.uniforms.uTime.value = state.clock.elapsedTime;
  });

  return <points ref={ref} geometry={geom} material={mat} />;
}

// A simple shooting star: a small comet head that travels across the field
// and despawns. We keep a small pool and recycle.
type Shoot = {
  start: THREE.Vector3;
  dir: THREE.Vector3;
  life: number; // seconds remaining
  total: number; // seconds total
};

function ShootingStars() {
  const groupRef = useRef<THREE.Group>(null!);
  const shoots = useRef<Shoot[]>([]);
  const matRef = useRef<THREE.LineBasicMaterial>(null!);

  useEffect(() => {
    let timer: number;
    const schedule = () => {
      const delay = 8000 + Math.random() * 22000;
      timer = window.setTimeout(() => {
        spawn();
        schedule();
      }, delay);
    };
    const spawn = () => {
      const start = new THREE.Vector3(
        -12 + Math.random() * 6,
        4 + Math.random() * 4,
        -6 - Math.random() * 4
      );
      const dir = new THREE.Vector3(
        0.7 + Math.random() * 0.4,
        -0.25 - Math.random() * 0.2,
        0
      )
        .normalize()
        .multiplyScalar(6 + Math.random() * 3);
      shoots.current.push({ start, dir, life: 1.6, total: 1.6 });
    };
    // First one shortly after mount so it's noticed.
    window.setTimeout(spawn, 3500);
    schedule();
    return () => window.clearTimeout(timer);
  }, []);

  useFrame((_, dt) => {
    if (!groupRef.current) return;
    // Move and prune.
    shoots.current = shoots.current.filter((s) => {
      s.life -= dt;
      return s.life > 0;
    });
    // Rebuild children to match current shoots.
    groupRef.current.clear();
    for (const s of shoots.current) {
      const progress = 1 - s.life / s.total;
      const head = s.start.clone().add(s.dir.clone().multiplyScalar(progress));
      const tail = s.start
        .clone()
        .add(s.dir.clone().multiplyScalar(Math.max(0, progress - 0.04)));
      const geom = new THREE.BufferGeometry().setFromPoints([tail, head]);
      const mat = new THREE.LineBasicMaterial({
        color: 0xfff6ec,
        transparent: true,
        opacity: Math.sin(progress * Math.PI), // fade in/out
        depthWrite: false,
      });
      const line = new THREE.Line(geom, mat);
      groupRef.current.add(line);
    }
  });

  return <group ref={groupRef} />;
}

function Parallax({ amount = 0.4 }: { amount?: number }) {
  const { camera } = useThree();
  const target = useRef({ x: 0, y: 0 });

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
    camera.position.x += (target.current.x - camera.position.x) * 0.04;
    camera.position.y += (target.current.y - camera.position.y) * 0.04;
    camera.lookAt(0, 0, -8);
  });
  return null;
}

export function Stars3D({
  density = 700,
  depth = 28,
  shooting = true,
  parallax = true,
  className = "",
}: {
  density?: number;
  depth?: number;
  shooting?: boolean;
  parallax?: boolean;
  className?: string;
}) {
  // Avoid SSR — Canvas needs the DOM.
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
        <StarPoints count={density} depth={depth} />
        {shooting && <ShootingStars />}
        {parallax && <Parallax />}
      </Canvas>
    </div>
  );
}
