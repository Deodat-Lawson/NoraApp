"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { Memory } from "@/lib/store";

// Deterministic positioning: each memory's id hashes to a fixed 3D position
// on a shell around the camera. Reordering memories or re-rendering does not
// move stars — they keep their place in the sky.

function hashSeed(id: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < id.length; i++) {
    h = (h ^ id.charCodeAt(i)) >>> 0;
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

function rngFor(id: string) {
  let s = hashSeed(id);
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let r = Math.imul(s ^ (s >>> 15), 1 | s);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function positionFor(memory: Memory): THREE.Vector3 {
  const rand = rngFor(memory.id);
  // Spherical coordinates so stars wrap around the camera.
  const u = rand();
  const v = rand();
  // Bias towards in-front-of-camera so we always see plenty of stars.
  const theta = u * Math.PI * 2; // azimuth
  const phi = Math.acos(2 * v - 1); // polar (uniform on sphere)
  const r = 5 + rand() * 2.5;
  return new THREE.Vector3(
    r * Math.sin(phi) * Math.cos(theta),
    r * Math.cos(phi) * 0.6, // squish vertically a bit
    r * Math.sin(phi) * Math.sin(theta)
  );
}

function colorFor(memory: Memory): string {
  if (memory.fromDream) return "#F2C75C"; // warm gold — dreams realised
  return memory.author === "you" ? "#FFD3A5" : "#F4A7B9";
}

function MemoryStar({
  memory,
  onSelect,
  hovered,
  setHovered,
}: {
  memory: Memory;
  onSelect: (m: Memory) => void;
  hovered: string | null;
  setHovered: (id: string | null) => void;
}) {
  const ref = useRef<THREE.Mesh>(null!);
  const haloRef = useRef<THREE.Mesh>(null!);
  const pos = useMemo(() => positionFor(memory), [memory]);
  const color = useMemo(() => colorFor(memory), [memory]);
  const isHovered = hovered === memory.id;

  const phase = useMemo(() => rngFor(memory.id)() * Math.PI * 2, [memory.id]);

  useFrame((state) => {
    if (!ref.current || !haloRef.current) return;
    const t = state.clock.elapsedTime;
    const tw = 0.7 + Math.sin(t * 0.9 + phase) * 0.3;
    ref.current.scale.setScalar(isHovered ? 0.08 : 0.04 * tw);
    haloRef.current.scale.setScalar(isHovered ? 0.32 : 0.18 * tw);
    (haloRef.current.material as THREE.MeshBasicMaterial).opacity = isHovered ? 0.65 : 0.22;
  });

  return (
    <group position={pos}>
      <mesh
        ref={ref}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(memory.id);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          setHovered(null);
          document.body.style.cursor = "";
        }}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(memory);
        }}
      >
        <sphereGeometry args={[1, 16, 16]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      <mesh ref={haloRef}>
        <sphereGeometry args={[1, 16, 16]} />
        <meshBasicMaterial color={color} transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

// Slow camera drift — gives the constellation life without disorienting.
function DriftCamera() {
  const angleRef = useRef(0);
  useFrame((state, dt) => {
    angleRef.current += dt * 0.04;
    const a = angleRef.current;
    const cam = state.camera;
    cam.position.x = Math.sin(a) * 0.4;
    cam.position.y = Math.cos(a * 0.7) * 0.2;
    cam.lookAt(0, 0, 0);
  });
  return null;
}

// A faint distant starfield behind the memory-stars, so the constellation
// always feels like it sits inside a wider sky.
function BackgroundStars({ count = 400 }: { count?: number }) {
  const points = useMemo(() => {
    const positions = new Float32Array(count * 3);
    let s = 9173;
    const rand = () => {
      s = (s + 0x6d2b79f5) | 0;
      let r = Math.imul(s ^ (s >>> 15), 1 | s);
      r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
    for (let i = 0; i < count; i++) {
      const phi = Math.acos(2 * rand() - 1);
      const theta = rand() * Math.PI * 2;
      const r = 14 + rand() * 6;
      positions[i * 3 + 0] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return g;
  }, [count]);

  return (
    <points geometry={points}>
      <pointsMaterial
        color="#C9B8E8"
        size={0.025}
        transparent
        opacity={0.55}
        depthWrite={false}
        sizeAttenuation
      />
    </points>
  );
}

function Scene({
  memories,
  onSelect,
}: {
  memories: Memory[];
  onSelect: (m: Memory) => void;
}) {
  const [hovered, setHovered] = useState<string | null>(null);

  return (
    <>
      <BackgroundStars />
      {memories.map((m) => (
        <MemoryStar
          key={m.id}
          memory={m}
          onSelect={onSelect}
          hovered={hovered}
          setHovered={setHovered}
        />
      ))}
      <DriftCamera />
    </>
  );
}

export function MemoryConstellation({
  memories,
  onSelect,
  height = 520,
}: {
  memories: Memory[];
  onSelect: (m: Memory) => void;
  height?: number;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <div
      style={{ height, width: "100%" }}
      className="relative rounded-2xl overflow-hidden"
    >
      {/* Soft gradient backing — deep night with a hint of warmth near the floor. */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at 50% 80%, rgba(244,167,185,0.08) 0%, rgba(27,20,56,0) 60%), linear-gradient(to bottom, #0a0820 0%, #1B1438 100%)",
        }}
      />
      {mounted && (
        <Canvas
          camera={{ position: [0, 0, 0.01], fov: 70, near: 0.01, far: 100 }}
          dpr={[1, 1.75]}
          gl={{ alpha: true, antialias: true }}
        >
          <Scene memories={memories} onSelect={onSelect} />
        </Canvas>
      )}

      {memories.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="text-center text-cream/60 font-serif italic max-w-sm px-6">
            your sky is empty for now. add a memory and the first star will
            appear.
          </div>
        </div>
      )}

      <div className="absolute bottom-3 left-3 text-[10px] tracking-[0.3em] uppercase text-cream/40 pointer-events-none">
        tap any star to relive that moment
      </div>
    </div>
  );
}
