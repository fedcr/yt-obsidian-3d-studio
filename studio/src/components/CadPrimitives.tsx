import React, {useMemo, useLayoutEffect, useRef} from 'react';
import * as THREE from 'three';

export type HeroProps = {
  progress: number;
  explode: number;
  accent: string;
  accentAlt: string;
  highlight: string;
};

export const useBeveledPlate = (w: number, h: number, d: number, r = 0.14) => {
  return useMemo(() => {
    const s = new THREE.Shape();
    const x = -w / 2;
    const y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h);
    s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r);
    s.quadraticCurveTo(x, y, x + r, y);
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: d,
      bevelEnabled: true,
      bevelThickness: Math.min(0.03, d * 0.2),
      bevelSize: Math.min(0.03, d * 0.2),
      bevelSegments: 4,
      curveSegments: 18,
    });
    geo.rotateX(-Math.PI / 2);
    geo.center();
    return geo;
  }, [w, h, d, r]);
};

export const LatheCapacitor: React.FC<{
  position: [number, number, number];
  radius?: number;
  height?: number;
  accent: string;
}> = ({position, radius = 0.18, height = 0.56, accent}) => {
  const bodyGeo = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const y = t * height;
      let x = radius;
      if (t < 0.08) x = radius * (0.4 + t * 7.5);
      else if (t > 0.85 && t < 0.91) x = radius * 0.88;
      else if (t >= 0.95) x = radius * (1 - (t - 0.95) * 14);
      pts.push(new THREE.Vector2(Math.max(0.01, x), y));
    }
    return new THREE.LatheGeometry(pts, 48);
  }, [radius, height]);

  return (
    <group position={position}>
      <mesh geometry={bodyGeo}>
        <meshPhysicalMaterial color="#182233" metalness={0.72} roughness={0.28} clearcoat={0.5} />
      </mesh>
      <mesh position={[0, height * 0.55, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[radius * 1.01, 0.012, 12, 48]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.6} />
      </mesh>
      <mesh position={[0, height + 0.005, 0]}>
        <cylinderGeometry args={[radius * 0.72, radius * 0.72, 0.025, 36]} />
        <meshStandardMaterial color="#CBD5E1" metalness={0.95} roughness={0.18} />
      </mesh>
    </group>
  );
};

export const FinHeatSink: React.FC<{
  position: [number, number, number];
  count?: number;
  width?: number;
  depth?: number;
  height?: number;
  accent?: string;
}> = ({position, count = 16, width = 1.8, depth = 1.1, height = 0.48, accent = '#00E5FF'}) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const finGeo = useMemo(() => new THREE.BoxGeometry(0.045, height, depth), [height, depth]);

  useLayoutEffect(() => {
    if (!meshRef.current) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const x = -width / 2 + (i / Math.max(1, count - 1)) * width;
      dummy.position.set(x, height / 2, 0);
      dummy.updateMatrix();
      if (typeof meshRef.current?.setMatrixAt === 'function') { meshRef.current.setMatrixAt(i, dummy.matrix); }
    }
    if (meshRef.current?.instanceMatrix) { meshRef.current.instanceMatrix.needsUpdate = true; }
  }, [count, width, height]);

  return (
    <group position={position}>
      <mesh position={[0, 0.04, 0]}>
        <boxGeometry args={[width + 0.16, 0.08, depth + 0.12]} />
        <meshStandardMaterial color="#273449" metalness={0.88} roughness={0.26} />
      </mesh>
      <instancedMesh ref={meshRef} args={[finGeo, undefined, count]}>
        <meshStandardMaterial color="#64748B" metalness={0.92} roughness={0.22} />
      </instancedMesh>
      <mesh position={[0, height + 0.015, 0]}>
        <boxGeometry args={[width, 0.018, 0.05]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.5} />
      </mesh>
    </group>
  );
};

export const TraceBus: React.FC<{
  points: [number, number, number][];
  radius?: number;
  color: string;
  progress: number;
}> = ({points, radius = 0.022, color, progress}) => {
  const {tubeGeo, curve} = useMemo(() => {
    const vecs = points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
    const c = new THREE.CatmullRomCurve3(vecs);
    return {tubeGeo: new THREE.TubeGeometry(c, 56, radius, 12, false), curve: c};
  }, [points, radius]);

  const pulsePos = useMemo(() => curve.getPoint((progress * 3.5) % 1), [curve, progress]);

  return (
    <group>
      <mesh geometry={tubeGeo}>
        <meshStandardMaterial color="#1E293B" metalness={0.8} roughness={0.35} emissive={color} emissiveIntensity={0.35} />
      </mesh>
      <mesh position={[pulsePos.x, pulsePos.y, pulsePos.z]}>
        <sphereGeometry args={[radius * 2.2, 16, 16]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={2.8} />
      </mesh>
    </group>
  );
};

export const PinArray: React.FC<{
  position: [number, number, number];
  rows: number;
  cols: number;
  spacing?: number;
  color?: string;
}> = ({position, rows, cols, spacing = 0.14, color = '#FFAB00'}) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const total = rows * cols;
  useLayoutEffect(() => {
    if (!ref.current || typeof ref.current.setMatrixAt !== 'function') return;
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        dummy.position.set(
          (c - (cols - 1) / 2) * spacing,
          0,
          (r - (rows - 1) / 2) * spacing
        );
        dummy.updateMatrix();
        if (typeof ref.current?.setMatrixAt === 'function') { ref.current.setMatrixAt(idx++, dummy.matrix); }
      }
    }
    if (ref.current?.instanceMatrix) if (ref.current?.instanceMatrix) { ref.current.instanceMatrix.needsUpdate = true; }
  }, [rows, cols, spacing]);

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, total]} position={position}>
      <cylinderGeometry args={[0.022, 0.022, 0.12, 12]} />
      <meshStandardMaterial color={color} metalness={0.95} roughness={0.18} />
    </instancedMesh>
  );
};

export const ExplodedCadFallback: React.FC<HeroProps> = ({progress, explode, accent, accentAlt, highlight}) => {
  const pcbGeo = useBeveledPlate(3.6, 2.5, 0.16, 0.2);
  const shieldGeo = useBeveledPlate(1.5, 1.35, 0.12, 0.12);
  const dieGeo = useBeveledPlate(1.05, 1.05, 0.08, 0.06);
  const glassGeo = useBeveledPlate(3.7, 2.6, 0.09, 0.22);
  const rotY = progress * Math.PI * 1.4;
  const ex = explode;

  const traces: [number, number, number][][] = useMemo(() => [
    [[-1.35, 0.12, 0.6], [-0.8, 0.12, 0.6], [-0.45, 0.12, 0.25], [0.0, 0.12, 0.25]],
    [[-1.35, 0.12, -0.5], [-0.7, 0.12, -0.5], [-0.3, 0.12, -0.2], [0.0, 0.12, -0.2]],
    [[0.4, 0.12, 0.0], [0.95, 0.12, 0.0], [1.25, 0.12, 0.45], [1.55, 0.12, 0.45]],
    [[0.4, 0.12, -0.25], [0.9, 0.12, -0.25], [1.15, 0.12, -0.65], [1.55, 0.12, -0.65]],
    [[-0.2, 0.12, 0.95], [0.35, 0.12, 0.95], [0.85, 0.12, 0.72], [1.45, 0.12, 0.72]],
  ], []);

  return (
    <group rotation={[0, rotY, 0]}>
      <mesh geometry={pcbGeo} position={[0, -0.45 - ex * 0.35, 0]}>
        <meshPhysicalMaterial color="#0F2029" metalness={0.45} roughness={0.42} clearcoat={0.35} />
      </mesh>
      <PinArray position={[0, -0.22 - ex * 0.18, 0]} rows={8} cols={8} spacing={0.14} color={accentAlt} />
      <mesh geometry={dieGeo} position={[0, -0.02 + ex * 0.12, 0]}>
        <meshPhysicalMaterial color="#1A2639" metalness={0.92} roughness={0.15} emissive={accent} emissiveIntensity={0.22} />
      </mesh>
      <mesh geometry={shieldGeo} position={[0, 0.18 + ex * 0.52, 0]}>
        <meshPhysicalMaterial color="#334155" metalness={0.9} roughness={0.22} />
      </mesh>
      <FinHeatSink position={[0, 0.34 + ex * 0.98, 0]} count={18} width={1.45} depth={1.2} height={0.5} accent={accent} />
      <LatheCapacitor position={[-1.25, -0.35 - ex * 0.28, -0.7]} radius={0.2} height={0.68} accent={accent} />
      <LatheCapacitor position={[-1.25, -0.35 - ex * 0.28, 0.0]} radius={0.17} height={0.56} accent={accentAlt} />
      <LatheCapacitor position={[-1.25, -0.35 - ex * 0.28, 0.68]} radius={0.2} height={0.68} accent={highlight} />
      <LatheCapacitor position={[1.25, -0.35 - ex * 0.28, -0.65]} radius={0.19} height={0.62} accent={accent} />
      <LatheCapacitor position={[1.25, -0.35 - ex * 0.28, 0.65]} radius={0.19} height={0.62} accent={accentAlt} />
      {traces.map((pts, i) => (
        <group key={i} position={[0, -0.42 - ex * 0.35, 0]}>
          <TraceBus points={pts} color={i % 2 === 0 ? accent : accentAlt} progress={progress + i * 0.17} />
        </group>
      ))}
      <mesh geometry={glassGeo} position={[0, 1.15 + ex * 1.18, 0]}>
        <meshPhysicalMaterial color={accent} transparent opacity={0.14} roughness={0.1} metalness={0.2} />
      </mesh>
    </group>
  );
};
