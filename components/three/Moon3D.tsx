"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import type { MoonPhase } from "@/lib/sky";

// A real 3D moon, lit by a "sun" positioned so the camera-visible illumination
// matches the actual current phase. This is the same geometry that gives the
// real moon its phases — light, sphere, observer. Physics, not a trick.
//
// Phase math (camera at +Z looking at origin):
//   sun position = (sin(2π·phase) * X, 0, -cos(2π·phase) * X)
//   phase 0   → sun at (0,0,-X)  → camera sees dark side    (new moon)
//   phase .25 → sun at (X,0,0)   → right half lit          (first quarter)
//   phase .5  → sun at (0,0,+X)  → camera sees fully lit    (full moon)
//   phase .75 → sun at (-X,0,0)  → left half lit           (last quarter)

function createMoonMaps() {
  const size = 512;
  const color = new Uint8Array(size * size * 4);
  const bump = new Uint8Array(size * size);

  let s = 4919;
  const rand = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };

  const maria = [
    { u: 0.32, v: 0.58, r: 0.18, depth: 0.38 },
    { u: 0.55, v: 0.42, r: 0.14, depth: 0.28 },
    { u: 0.68, v: 0.62, r: 0.1, depth: 0.22 },
    { u: 0.45, v: 0.72, r: 0.08, depth: 0.16 },
  ];

  const craters = [
    { u: 0.38, v: 0.35, r: 0.045, depth: 0.55 },
    { u: 0.62, v: 0.48, r: 0.065, depth: 0.48 },
    { u: 0.72, v: 0.68, r: 0.032, depth: 0.42 },
    { u: 0.28, v: 0.45, r: 0.028, depth: 0.36 },
    { u: 0.5, v: 0.25, r: 0.038, depth: 0.4 },
    { u: 0.58, v: 0.78, r: 0.022, depth: 0.3 },
  ];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const i = y * size + x;
      const ci = i * 4;

      const grain =
        Math.sin(u * 20 + v * 13) * 0.15 +
        Math.sin(u * 47 + v * 31) * 0.08 +
        rand() * 0.04;

      let mariaShade = 0;
      for (const m of maria) {
        const d = Math.hypot(u - m.u, v - m.v);
        if (d < m.r) {
          const t = 1 - d / m.r;
          mariaShade = Math.max(mariaShade, t * t * m.depth);
        }
      }

      let craterDepth = 0;
      for (const c of craters) {
        const d = Math.hypot(u - c.u, v - c.v);
        if (d < c.r) {
          const t = 1 - d / c.r;
          craterDepth = Math.max(craterDepth, t * t * c.depth);
        }
      }

      const baseR = 232 + grain * 20;
      const baseG = 224 + grain * 18;
      const baseB = 208 + grain * 15;
      const darkR = 107;
      const darkG = 91;
      const darkB = 149;

      color[ci] = Math.round(baseR * (1 - mariaShade) + darkR * mariaShade);
      color[ci + 1] = Math.round(baseG * (1 - mariaShade) + darkG * mariaShade);
      color[ci + 2] = Math.round(baseB * (1 - mariaShade) + darkB * mariaShade);
      color[ci + 3] = 255;

      bump[i] = Math.max(
        0,
        Math.min(255, 128 + grain * 45 - craterDepth * 95)
      );
    }
  }

  const colorMap = new THREE.DataTexture(color, size, size, THREE.RGBAFormat);
  colorMap.needsUpdate = true;
  colorMap.wrapS = colorMap.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.DataTexture(bump, size, size, THREE.RedFormat);
  bumpMap.needsUpdate = true;
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

  return { colorMap, bumpMap };
}

function MoonSphere({ phase }: { phase: MoonPhase }) {
  const groupRef = useRef<THREE.Group>(null!);
  const sunRef = useRef<THREE.DirectionalLight>(null!);
  const meshRef = useRef<THREE.Mesh>(null!);

  const { colorMap, bumpMap } = useMemo(() => createMoonMaps(), []);

  const haloColor = phase.illumination > 0.7 ? "#FFE9C6" : "#C9B8E8";
  const emissiveIntensity = 0.04 + phase.illumination * 0.42;

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;

    if (groupRef.current) {
      groupRef.current.position.y = Math.sin(t * 0.65) * 0.035;
    }
    if (meshRef.current) {
      meshRef.current.rotation.y += dt * 0.025;
    }
    if (sunRef.current) {
      const angle = phase.fraction * Math.PI * 2;
      const dist = 10;
      sunRef.current.position.set(
        Math.sin(angle) * dist,
        0.12,
        -Math.cos(angle) * dist
      );
    }
  });

  return (
    <group ref={groupRef}>
      <ambientLight intensity={0.03} color="#1B1438" />
      <directionalLight ref={sunRef} intensity={2.9} color="#FFF6EC" />
      {/* Soft rim so the dark side still reads as a sphere, not a hole. */}
      <directionalLight position={[0, 0.4, 6]} intensity={0.18} color="#C9B8E8" />

      <mesh ref={meshRef}>
        <sphereGeometry args={[1, 128, 128]} />
        <meshStandardMaterial
          map={colorMap}
          color="#FFF6EC"
          roughness={0.94}
          metalness={0.01}
          bumpMap={bumpMap}
          bumpScale={0.055}
          emissive={phase.illumination > 0.55 ? "#2a2048" : "#0d0a26"}
          emissiveIntensity={emissiveIntensity}
        />
      </mesh>

      {/* Layered atmospheric glow — stronger near full moon. */}
      {[1.22, 1.36, 1.52].map((scale, i) => (
        <mesh key={scale} scale={scale}>
          <sphereGeometry args={[1, 48, 48]} />
          <meshBasicMaterial
            color={haloColor}
            transparent
            opacity={
              (0.055 - i * 0.012) * (0.45 + phase.illumination * 0.55)
            }
            depthWrite={false}
            side={THREE.BackSide}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      ))}
    </group>
  );
}

function moonGlowFilter(illumination: number) {
  const inner = 24 + illumination * 14;
  const outer = 58 + illumination * 36;
  const innerAlpha = 0.32 + illumination * 0.28;
  const outerAlpha = 0.12 + illumination * 0.22;
  return `drop-shadow(0 0 ${inner}px rgba(255,246,236,${innerAlpha})) drop-shadow(0 0 ${outer}px rgba(242,199,92,${outerAlpha}))`;
}

export function Moon3D({
  phase,
  size = 200,
}: {
  phase: MoonPhase;
  size?: number;
}) {
  return (
    <div
      className="relative animate-breathe rounded-full"
      style={{
        width: size,
        height: size,
        filter: moonGlowFilter(phase.illumination),
      }}
      aria-label={`tonight's moon: ${phase.name}`}
    >
      <div
        className="pointer-events-none absolute inset-[-18%] rounded-full"
        style={{
          background: `radial-gradient(circle, rgba(255,246,236,${
            0.06 + phase.illumination * 0.14
          }) 0%, rgba(201,184,232,0.04) 45%, transparent 72%)`,
        }}
      />
      <Canvas
        camera={{ position: [0, 0, 2.75], fov: 32 }}
        dpr={[1, 2]}
        gl={{
          alpha: true,
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
        style={{ background: "transparent" }}
      >
        <MoonSphere phase={phase} />
      </Canvas>
    </div>
  );
}
