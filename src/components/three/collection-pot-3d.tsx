"use client";

import { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import type { Group } from "three";

function PotMesh({ fillRatio }: { fillRatio: number }) {
  const grp = useRef<Group>(null);
  const clamped = Math.max(0, Math.min(1, fillRatio));
  const coinLayers = Math.round(clamped * 10);

  useFrame((state) => {
    if (grp.current) {
      grp.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.5) * 0.28;
    }
  });

  return (
    <group ref={grp} position={[0, -0.35, 0]}>
      {/* Treasury Money Bag / Kalash Base */}
      <mesh position={[0, -0.35, 0]}>
        <sphereGeometry args={[1.05, 32, 24, 0, Math.PI * 2, 0.45, Math.PI * 0.72]} />
        <meshStandardMaterial color="#0B2259" metalness={0.35} roughness={0.4} side={2} />
      </mesh>
      {/* Gold decorative rim */}
      <mesh position={[0, 0.48, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.92, 0.08, 16, 48]} />
        <meshStandardMaterial color="#F2B522" metalness={0.9} roughness={0.2} />
      </mesh>
      {/* Dynamic gold coins filling upward with collections! */}
      {Array.from({ length: coinLayers }, (_, i) => {
        const y = -0.85 + i * 0.14;
        const spread = 0.25 + (i % 2) * 0.15;
        return (
          <group key={i}>
            <mesh position={[Math.cos(i * 1.9) * spread, y, Math.sin(i * 1.9) * spread]}>
              <cylinderGeometry args={[0.26, 0.26, 0.07, 20]} />
              <meshStandardMaterial color="#F2B522" metalness={0.92} roughness={0.18} emissive="#7A5300" emissiveIntensity={0.2} />
            </mesh>
            <mesh position={[-Math.cos(i * 1.4) * spread * 0.85, y + 0.04, -Math.sin(i * 1.4) * spread * 0.85]}>
              <cylinderGeometry args={[0.23, 0.23, 0.06, 20]} />
              <meshStandardMaterial color="#FFD86B" metalness={0.9} roughness={0.2} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

export default function CollectionPot3D({ fillRatio }: { fillRatio: number }) {
  return (
    <div className="h-[190px] w-full rounded-2xl overflow-hidden bg-gradient-to-b from-[#0B2259]/5 to-[#F2B522]/15 dark:from-[#050D21] dark:to-[#0E1F47]">
      <Canvas camera={{ position: [0, 1.35, 3.6], fov: 42 }} dpr={[1, 1.5]}>
        <ambientLight intensity={0.85} />
        <directionalLight position={[4, 6, 4]} intensity={1.5} color="#FFF4D6" />
        <pointLight position={[-3, 2, -2]} intensity={0.6} color="#118A5B" />
        <PotMesh fillRatio={fillRatio} />
      </Canvas>
    </div>
  );
}
