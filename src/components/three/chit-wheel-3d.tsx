"use client";

import { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, ContactShadows } from "@react-three/drei";
import type { Group, Mesh } from "three";

export interface ChitWheelMonth {
  month: number;
  status: "lifted" | "current" | "upcoming";
  payoutAmount: number;
  liftedMemberName: string | null;
  collected: number;
  expected: number;
}

function CoinMesh({
  item,
  angle,
  radius,
  isSelected,
  onSelect,
}: {
  item: ChitWheelMonth;
  angle: number;
  radius: number;
  isSelected: boolean;
  onSelect: (m: ChitWheelMonth) => void;
}) {
  const meshRef = useRef<Mesh>(null);
  const x = Math.cos(angle) * radius;
  const z = Math.sin(angle) * radius;

  useFrame((state, delta) => {
    if (!meshRef.current) return;
    if (item.status === "current") {
      meshRef.current.position.y = 0.25 + Math.sin(state.clock.elapsedTime * 2.5) * 0.12;
      meshRef.current.rotation.y += delta * 1.1;
    } else if (isSelected) {
      meshRef.current.position.y = 0.35;
      meshRef.current.rotation.y += delta * 1.8;
    } else {
      meshRef.current.position.y = item.status === "lifted" ? 0.08 : -0.04;
    }
  });

  const color =
    item.status === "lifted"
      ? "#F2B522"
      : item.status === "current"
        ? "#118A5B"
        : "#40527A";

  const emissive =
    item.status === "current"
      ? "#118A5B"
      : isSelected
        ? "#F2B522"
        : item.status === "lifted"
          ? "#8A5E00"
          : "#000000";

  const emissiveIntensity =
    item.status === "current" ? 0.65 : isSelected ? 0.5 : item.status === "lifted" ? 0.2 : 0;

  return (
    <mesh
      ref={meshRef}
      position={[x, 0, z]}
      rotation={[Math.PI / 2, 0, -angle]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(item);
      }}
      scale={isSelected ? 1.24 : item.status === "current" ? 1.14 : 1}
    >
      <cylinderGeometry args={[0.34, 0.34, 0.11, 28]} />
      <meshStandardMaterial
        color={color}
        metalness={item.status === "upcoming" ? 0.35 : 0.85}
        roughness={item.status === "upcoming" ? 0.55 : 0.2}
        emissive={emissive}
        emissiveIntensity={emissiveIntensity}
      />
    </mesh>
  );
}

function RingGroup({
  months,
  selectedMonth,
  onSelect,
}: {
  months: ChitWheelMonth[];
  selectedMonth: number;
  onSelect: (m: ChitWheelMonth) => void;
}) {
  const groupRef = useRef<Group>(null);
  const radius = 2.9;

  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.08;
    }
  });

  return (
    <group ref={groupRef}>
      {/* Central decorative royal navy ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.18, 0]}>
        <torusGeometry args={[radius, 0.06, 16, 64]} />
        <meshStandardMaterial color="#0B2259" metalness={0.5} roughness={0.4} />
      </mesh>
      {/* Inner gold mandala core */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.2, 0]}>
        <cylinderGeometry args={[0.9, 1.0, 0.12, 32]} />
        <meshStandardMaterial color="#F2B522" metalness={0.8} roughness={0.25} />
      </mesh>

      {months.map((item, idx) => {
        const angle = (idx / Math.max(1, months.length)) * Math.PI * 2 - Math.PI / 2;
        return (
          <CoinMesh
            key={item.month}
            item={item}
            angle={angle}
            radius={radius}
            isSelected={item.month === selectedMonth}
            onSelect={onSelect}
          />
        );
      })}
    </group>
  );
}

export default function ChitWheel3D({
  months,
  selectedMonth,
  onSelect,
}: {
  months: ChitWheelMonth[];
  selectedMonth: number;
  onSelect: (m: ChitWheelMonth) => void;
}) {
  return (
    <div className="h-[260px] sm:h-[300px] w-full rounded-2xl overflow-hidden bg-gradient-to-b from-[#0B2259]/5 to-[#F2B522]/10 dark:from-[#050D21] dark:to-[#0E1F47]">
      <Canvas camera={{ position: [0, 4.4, 5.8], fov: 42 }} dpr={[1, 1.5]}>
        <ambientLight intensity={0.75} />
        <directionalLight position={[5, 8, 5]} intensity={1.4} color="#FFF4D6" />
        <pointLight position={[-4, 3, -3]} intensity={0.7} color="#6C4CD3" />
        <RingGroup months={months} selectedMonth={selectedMonth} onSelect={onSelect} />
        <ContactShadows position={[0, -0.5, 0]} opacity={0.35} scale={9} blur={2} />
        <OrbitControls enableZoom={false} enablePan={false} maxPolarAngle={Math.PI / 2.2} minPolarAngle={Math.PI / 5} />
      </Canvas>
    </div>
  );
}
