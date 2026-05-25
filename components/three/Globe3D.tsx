"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

// Convert lat/lon (degrees) to a unit-sphere position with Y up.
// At lat=0, lon=0 → (0, 0, R). +lon goes east.
function latLonToVec3(latDeg: number, lonDeg: number, radius = 1): THREE.Vector3 {
  const lat = (latDeg * Math.PI) / 180;
  const lon = (lonDeg * Math.PI) / 180;
  return new THREE.Vector3(
    radius * Math.cos(lat) * Math.sin(lon),
    radius * Math.sin(lat),
    radius * Math.cos(lat) * Math.cos(lon)
  );
}

// Slerp between two unit vectors with a vertical lift so the arc rises above the surface.
function greatCircleArc(
  a: THREE.Vector3,
  b: THREE.Vector3,
  steps = 96,
  lift = 0.22
): THREE.Vector3[] {
  const omega = Math.acos(THREE.MathUtils.clamp(a.dot(b), -1, 1));
  const sinOmega = Math.sin(omega);
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const s1 = Math.sin((1 - t) * omega) / sinOmega;
    const s2 = Math.sin(t * omega) / sinOmega;
    const p = a.clone().multiplyScalar(s1).add(b.clone().multiplyScalar(s2));
    // Push outward by a bump that peaks at t=0.5.
    const bump = 1 + Math.sin(t * Math.PI) * lift;
    pts.push(p.multiplyScalar(bump));
  }
  return pts;
}

// Build dotted-line stippled continents from the latitude/longitude grid.
// We keep the planet stylised (no texture asset) — a deep indigo sphere with a
// subtle wireframe, glowing cities, and a glowing great-circle arc.

function GlobeBody() {
  const wireGeom = useMemo(() => {
    // Build latitude rings + longitude meridians as line segments.
    const segs: number[] = [];
    const R = 1.001;
    // Latitudes every 15°
    for (let lat = -75; lat <= 75; lat += 15) {
      const phi = (lat * Math.PI) / 180;
      for (let lonD = 0; lonD < 360; lonD += 4) {
        const lon1 = (lonD * Math.PI) / 180;
        const lon2 = ((lonD + 4) * Math.PI) / 180;
        const v1 = new THREE.Vector3(
          R * Math.cos(phi) * Math.sin(lon1),
          R * Math.sin(phi),
          R * Math.cos(phi) * Math.cos(lon1)
        );
        const v2 = new THREE.Vector3(
          R * Math.cos(phi) * Math.sin(lon2),
          R * Math.sin(phi),
          R * Math.cos(phi) * Math.cos(lon2)
        );
        segs.push(v1.x, v1.y, v1.z, v2.x, v2.y, v2.z);
      }
    }
    // Meridians every 15°
    for (let lonD = 0; lonD < 360; lonD += 15) {
      const lon = (lonD * Math.PI) / 180;
      for (let latD = -90; latD < 90; latD += 4) {
        const lat1 = (latD * Math.PI) / 180;
        const lat2 = ((latD + 4) * Math.PI) / 180;
        const v1 = new THREE.Vector3(
          R * Math.cos(lat1) * Math.sin(lon),
          R * Math.sin(lat1),
          R * Math.cos(lat1) * Math.cos(lon)
        );
        const v2 = new THREE.Vector3(
          R * Math.cos(lat2) * Math.sin(lon),
          R * Math.sin(lat2),
          R * Math.cos(lat2) * Math.cos(lon)
        );
        segs.push(v1.x, v1.y, v1.z, v2.x, v2.y, v2.z);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(segs, 3));
    return g;
  }, []);

  return (
    <group>
      {/* The planet body itself — deep indigo. */}
      <mesh>
        <sphereGeometry args={[1, 64, 64]} />
        <meshStandardMaterial
          color="#1B1438"
          roughness={1}
          metalness={0}
          emissive="#3A2E6E"
          emissiveIntensity={0.25}
        />
      </mesh>

      {/* Latitude/longitude wireframe. */}
      <lineSegments geometry={wireGeom}>
        <lineBasicMaterial
          color="#C9B8E8"
          transparent
          opacity={0.18}
          depthWrite={false}
        />
      </lineSegments>

      {/* Soft outer atmosphere glow. */}
      <mesh scale={1.08}>
        <sphereGeometry args={[1, 64, 64]} />
        <shaderMaterial
          transparent
          depthWrite={false}
          side={THREE.BackSide}
          uniforms={{}}
          vertexShader={/* glsl */ `
            varying vec3 vNormal;
            void main() {
              vNormal = normalize(normalMatrix * normal);
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `}
          fragmentShader={/* glsl */ `
            varying vec3 vNormal;
            void main() {
              float i = pow(1.0 - abs(vNormal.z), 2.2);
              gl_FragColor = vec4(0.78, 0.72, 0.91, i * 0.55);
            }
          `}
        />
      </mesh>
    </group>
  );
}

function CityMarker({
  position,
  color,
}: {
  position: THREE.Vector3;
  color: string;
}) {
  // The marker is a small glowing sphere sitting just above the surface.
  // The pulse halo grows + fades on a loop.
  const haloRef = useRef<THREE.Mesh>(null!);
  useFrame((state) => {
    if (!haloRef.current) return;
    const t = state.clock.elapsedTime;
    const pulse = Math.sin(t * 1.5) * 0.5 + 0.5;
    haloRef.current.scale.setScalar(0.04 + pulse * 0.06);
    (haloRef.current.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - pulse);
  });
  const lifted = position.clone().multiplyScalar(1.012);
  return (
    <group position={lifted}>
      <mesh>
        <sphereGeometry args={[0.018, 16, 16]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      <mesh ref={haloRef}>
        <sphereGeometry args={[1, 16, 16]} />
        <meshBasicMaterial color={color} transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

function ArcLine({ a, b }: { a: THREE.Vector3; b: THREE.Vector3 }) {
  // A glowing great-circle path between two cities. Two passes: a wide soft
  // tube for the glow, a thin bright tube for the core.
  const path = useMemo(() => greatCircleArc(a, b, 128, 0.22), [a, b]);
  const curve = useMemo(() => new THREE.CatmullRomCurve3(path), [path]);

  return (
    <group>
      {/* Soft outer glow tube */}
      <mesh>
        <tubeGeometry args={[curve, 128, 0.012, 12, false]} />
        <meshBasicMaterial
          color="#F4A7B9"
          transparent
          opacity={0.25}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      {/* Thin bright core */}
      <mesh>
        <tubeGeometry args={[curve, 128, 0.0035, 8, false]} />
        <meshBasicMaterial color="#FFD3A5" toneMapped={false} />
      </mesh>
    </group>
  );
}

// A small subtle traveling pulse along the arc — like a love-letter in transit.
function ArcPulse({ a, b }: { a: THREE.Vector3; b: THREE.Vector3 }) {
  const ref = useRef<THREE.Mesh>(null!);
  const path = useMemo(() => greatCircleArc(a, b, 200, 0.22), [a, b]);
  useFrame((state) => {
    if (!ref.current) return;
    const t = (state.clock.elapsedTime * 0.18) % 1;
    const idx = Math.floor(t * (path.length - 1));
    const p = path[idx];
    ref.current.position.copy(p);
  });
  return (
    <mesh ref={ref}>
      <sphereGeometry args={[0.022, 16, 16]} />
      <meshBasicMaterial color="#FFF6EC" toneMapped={false} />
    </mesh>
  );
}

function Scene({
  youLat,
  youLon,
  herLat,
  herLon,
}: {
  youLat: number;
  youLon: number;
  herLat: number;
  herLon: number;
}) {
  const youPos = useMemo(() => latLonToVec3(youLat, youLon), [youLat, youLon]);
  const herPos = useMemo(() => latLonToVec3(herLat, herLon), [herLat, herLon]);

  return (
    <>
      <ambientLight intensity={0.4} color="#C9B8E8" />
      <directionalLight position={[5, 3, 5]} intensity={0.6} color="#FFD3A5" />
      <directionalLight position={[-4, -2, -3]} intensity={0.2} color="#F4A7B9" />

      {/* The whole globe — body, wireframe, atmosphere, cities, arc — rotates
       *  together so the cities stay locked to their lat/lon as the planet spins. */}
      <RotatingGroup>
        <GlobeBody />
        <ArcLine a={youPos} b={herPos} />
        <ArcPulse a={youPos} b={herPos} />
        <CityMarker position={youPos} color="#FFD3A5" />
        <CityMarker position={herPos} color="#F4A7B9" />
      </RotatingGroup>
    </>
  );
}

function RotatingGroup({ children }: { children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null!);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * 0.06;
  });
  return <group ref={ref}>{children}</group>;
}

export function Globe3D({
  youLat,
  youLon,
  herLat,
  herLon,
  height = 460,
}: {
  youLat: number;
  youLon: number;
  herLat: number;
  herLon: number;
  height?: number;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) {
    return <div style={{ height }} />;
  }

  return (
    <div style={{ height, width: "100%" }}>
      <Canvas
        camera={{ position: [0, 0.4, 3.2], fov: 38, near: 0.1, far: 100 }}
        dpr={[1, 2]}
        gl={{ alpha: true, antialias: true }}
        style={{ background: "transparent" }}
      >
        <Scene
          youLat={youLat}
          youLon={youLon}
          herLat={herLat}
          herLon={herLon}
        />
      </Canvas>
    </div>
  );
}
