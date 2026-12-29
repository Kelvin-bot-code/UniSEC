import React, { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Text, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

const TABLE_STATIONS = [
  {
    name: 'Bluff Bar',
    label: 'BLUFF BAR',
    sub: '2-4P',
    position: [-3.8, 0, -2.6] as [number, number, number],
    feltColor: '#ff4d6d',
    accentColor: '#ffd400',
    propType: 'cards' as const,
  },
  {
    name: 'Campus UNO',
    label: 'CAMPUS UNO',
    sub: '2-6P',
    position: [3.8, 0, -2.6] as [number, number, number],
    feltColor: '#1ac2ff',
    accentColor: '#ff66a3',
    propType: 'uno' as const,
  },
  {
    name: 'Coup / Mafia',
    label: 'COUP / MAFIA',
    sub: '4-8P',
    position: [-3.8, 0, 2.6] as [number, number, number],
    feltColor: '#8b5cf6',
    accentColor: '#ffd400',
    propType: 'crown' as const,
  },
  {
    name: 'Quick Dice Duel',
    label: 'DICE DUEL',
    sub: '2-12P',
    position: [3.8, 0, 2.6] as [number, number, number],
    feltColor: '#4ade80',
    accentColor: '#9eff00',
    propType: 'dice' as const,
  },
];

// Stylized Toon Rooftop Avatar with Walking Support & Accessories
const AnimeAvatar: React.FC<{
  position: [number, number, number];
  targetPosition?: [number, number, number];
  color: string;
  jacketColor?: string;
  hairColor?: string;
  alias: string;
  isHost?: boolean;
  phaseOffset?: number;
}> = ({
  position,
  targetPosition,
  color,
  jacketColor = '#1e293b',
  hairColor = '#6366f1',
  alias,
  isHost,
  phaseOffset = 0,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const currentPos = useRef(new THREE.Vector3(...position));

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    let moving = false;

    if (targetPosition) {
      const target = new THREE.Vector3(...targetPosition);
      const dist = currentPos.current.distanceTo(target);
      if (dist > 0.04) {
        moving = true;
        const step = Math.min(1, delta * 5.2);
        currentPos.current.lerp(target, step);
        const angle = Math.atan2(target.x - currentPos.current.x, target.z - currentPos.current.z);
        groupRef.current.rotation.y = angle;
      }
    }

    const bobSpeed = moving ? 12 : 2.6;
    const bobAmp = moving ? 0.11 : 0.045;
    groupRef.current.position.set(
      currentPos.current.x,
      currentPos.current.y + Math.abs(Math.sin(state.clock.elapsedTime * bobSpeed + phaseOffset)) * bobAmp,
      currentPos.current.z
    );
  });

  return (
    <group ref={groupRef} position={position}>
      {/* Name Tag */}
      <Text
        position={[0, 2.25, 0]}
        fontSize={0.21}
        color={isHost ? '#9eff00' : '#fcfbf6'}
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.045}
        outlineColor="#0b0f17"
        fontWeight="bold"
      >
        {isHost ? `★ @${alias}` : `@${alias}`}
      </Text>

      {/* Head */}
      <mesh position={[0, 1.38, 0]} castShadow>
        <sphereGeometry args={[0.37, 20, 20]} />
        <meshToonMaterial color={color} />
      </mesh>

      {/* Stylized Cap / Hair Tuft + Visor */}
      <mesh position={[0, 1.63, -0.02]}>
        <sphereGeometry args={[0.39, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
        <meshToonMaterial color={hairColor} />
      </mesh>
      <mesh position={[0, 1.56, 0.27]} rotation={[0.25, 0, 0]}>
        <boxGeometry args={[0.42, 0.06, 0.24]} />
        <meshToonMaterial color="#0b0f17" />
      </mesh>

      {/* Expressive Eyes */}
      <mesh position={[0.12, 1.38, 0.33]}>
        <boxGeometry args={[0.07, 0.11, 0.04]} />
        <meshBasicMaterial color="#0b0f17" />
      </mesh>
      <mesh position={[-0.12, 1.38, 0.33]}>
        <boxGeometry args={[0.07, 0.11, 0.04]} />
        <meshBasicMaterial color="#0b0f17" />
      </mesh>
      {/* Eye Sparkles */}
      <mesh position={[0.13, 1.41, 0.355]}>
        <boxGeometry args={[0.025, 0.03, 0.01]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
      <mesh position={[-0.11, 1.41, 0.355]}>
        <boxGeometry args={[0.025, 0.03, 0.01]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>

      {/* Hoodie Collar */}
      <mesh position={[0, 1.03, 0]}>
        <torusGeometry args={[0.24, 0.07, 10, 18]} />
        <meshToonMaterial color={hairColor} />
      </mesh>

      {/* Stylized Torso / Jacket */}
      <RoundedBox args={[0.58, 0.68, 0.38]} radius={0.12} position={[0, 0.68, 0]}>
        <meshToonMaterial color={jacketColor} />
      </RoundedBox>

      {/* Legs */}
      <mesh position={[-0.14, 0.22, 0]}>
        <cylinderGeometry args={[0.09, 0.08, 0.42, 10]} />
        <meshToonMaterial color="#111827" />
      </mesh>
      <mesh position={[0.14, 0.22, 0]}>
        <cylinderGeometry args={[0.09, 0.08, 0.42, 10]} />
        <meshToonMaterial color="#111827" />
      </mesh>

      {/* Contact Shadow */}
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.42, 20]} />
        <meshBasicMaterial color="#090a14" opacity={0.45} transparent />
      </mesh>
    </group>
  );
};

// Interactive Game Table with Chairs & Tabletop Props
const GameTable3D: React.FC<{
  position: [number, number, number];
  label: string;
  sub: string;
  feltColor: string;
  accentColor: string;
  propType: 'cards' | 'uno' | 'crown' | 'dice';
  onClick: () => void;
}> = ({ position, label, sub, feltColor, accentColor, propType, onClick }) => {
  const [hovered, setHovered] = useState(false);
  const groupRef = useRef<THREE.Group>(null);
  const propRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    if (groupRef.current) {
      const targetScale = hovered ? 1.07 : 1;
      groupRef.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), delta * 10);
    }
    if (propRef.current) {
      propRef.current.rotation.y = state.clock.elapsedTime * 0.55;
    }
  });

  const stoolAngles = [0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2];

  return (
    <group
      ref={groupRef}
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Glowing Base Floor Ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[1.55, hovered ? 1.88 : 1.72, 36]} />
        <meshBasicMaterial color={hovered ? '#9eff00' : accentColor} opacity={hovered ? 0.95 : 0.45} transparent />
      </mesh>

      {/* Outer Dark Neo-Brutalist Rim */}
      <mesh position={[0, 0.66, 0]}>
        <cylinderGeometry args={[1.38, 1.38, 0.16, 28]} />
        <meshToonMaterial color="#111827" />
      </mesh>

      {/* Colored Velvet Felt Top */}
      <mesh position={[0, 0.75, 0]}>
        <cylinderGeometry args={[1.22, 1.22, 0.04, 28]} />
        <meshToonMaterial color={feltColor} />
      </mesh>

      {/* Center Pedestal */}
      <mesh position={[0, 0.34, 0]}>
        <cylinderGeometry args={[0.22, 0.36, 0.64, 16]} />
        <meshToonMaterial color="#1e293b" />
      </mesh>

      {/* 4 Surrounding Rooftop Stools */}
      {stoolAngles.map((ang, i) => (
        <group key={i} position={[Math.cos(ang) * 1.68, 0, Math.sin(ang) * 1.68]}>
          <mesh position={[0, 0.36, 0]}>
            <cylinderGeometry args={[0.24, 0.22, 0.08, 14]} />
            <meshToonMaterial color={i % 2 === 0 ? '#fcfbf6' : accentColor} />
          </mesh>
          <mesh position={[0, 0.18, 0]}>
            <cylinderGeometry args={[0.07, 0.1, 0.34, 10]} />
            <meshToonMaterial color="#0f172a" />
          </mesh>
        </group>
      ))}

      {/* Tabletop 3D Props */}
      <group ref={propRef} position={[0, 0.84, 0]}>
        {propType === 'cards' && (
          <>
            <RoundedBox args={[0.42, 0.08, 0.56]} radius={0.02} position={[-0.18, 0.04, 0]} rotation={[0, 0.2, 0]}>
              <meshToonMaterial color="#fcfbf6" />
            </RoundedBox>
            <RoundedBox args={[0.42, 0.06, 0.56]} radius={0.02} position={[0.22, 0.03, 0.08]} rotation={[0, -0.35, 0]}>
              <meshToonMaterial color="#111827" />
            </RoundedBox>
            <mesh position={[0, 0.06, -0.32]}>
              <cylinderGeometry args={[0.14, 0.14, 0.12, 14]} />
              <meshToonMaterial color="#ffd400" />
            </mesh>
          </>
        )}
        {propType === 'uno' && (
          <>
            <RoundedBox args={[0.38, 0.04, 0.54]} radius={0.02} position={[-0.14, 0.02, 0]} rotation={[0, -0.3, 0]}>
              <meshToonMaterial color="#ef4444" />
            </RoundedBox>
            <RoundedBox args={[0.38, 0.04, 0.54]} radius={0.02} position={[0.02, 0.06, 0]} rotation={[0, 0.1, 0]}>
              <meshToonMaterial color="#ffd400" />
            </RoundedBox>
            <RoundedBox args={[0.38, 0.04, 0.54]} radius={0.02} position={[0.16, 0.1, 0.04]} rotation={[0, 0.45, 0]}>
              <meshToonMaterial color="#22c55e" />
            </RoundedBox>
          </>
        )}
        {propType === 'crown' && (
          <>
            <mesh position={[0, 0.1, 0]}>
              <cylinderGeometry args={[0.26, 0.2, 0.2, 6]} />
              <meshToonMaterial color="#ffd400" />
            </mesh>
            <RoundedBox args={[0.44, 0.06, 0.34]} radius={0.02} position={[0.36, 0.03, 0.15]} rotation={[0, 0.4, 0]}>
              <meshToonMaterial color="#fcfbf6" />
            </RoundedBox>
          </>
        )}
        {propType === 'dice' && (
          <>
            <RoundedBox args={[0.32, 0.32, 0.32]} radius={0.04} position={[-0.22, 0.16, 0]} rotation={[0.3, 0.5, 0.2]}>
              <meshToonMaterial color="#fcfbf6" />
            </RoundedBox>
            <RoundedBox args={[0.32, 0.32, 0.32]} radius={0.04} position={[0.24, 0.16, 0.08]} rotation={[-0.2, -0.4, 0.3]}>
              <meshToonMaterial color="#ffd400" />
            </RoundedBox>
          </>
        )}
      </group>

      {/* Crisp Floating Table Title */}
      <Text
        position={[0, 1.56, 0]}
        fontSize={0.27}
        color={hovered ? '#9eff00' : '#fcfbf6'}
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.05}
        outlineColor="#0b0f17"
        fontWeight="bold"
      >
        {label}
      </Text>
      <Text
        position={[0, 1.28, 0]}
        fontSize={0.16}
        color={accentColor}
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.035}
        outlineColor="#0b0f17"
        fontWeight="bold"
      >
        {hovered ? 'CLICK TO PLAY →' : sub}
      </Text>
    </group>
  );
};

// Warm Evening Rooftop Perimeter Pillars & Festival String Lights
const RooftopEnvironment: React.FC = () => {
  const lampBulbs = useMemo(() => {
    const items: Array<[number, number, number]> = [];
    for (let x = -7; x <= 7; x += 2.3) {
      items.push([x, 2.35, -7.2]);
    }
    return items;
  }, []);

  return (
    <group>
      {/* Main Rooftop Terrace Deck */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
        <planeGeometry args={[16, 13]} />
        <meshToonMaterial color="#242038" />
      </mesh>

      {/* Crisp Architectural Grid Lines */}
      <gridHelper args={[16, 16, '#4f46e5', '#312e54']} position={[0, 0.005, 0]} />

      {/* Central Chill Lounge Mat */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <circleGeometry args={[2.15, 36]} />
        <meshToonMaterial color="#312e54" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <ringGeometry args={[2.0, 2.15, 36]} />
        <meshBasicMaterial color="#ffd400" />
      </mesh>

      {/* Low Perimeter Rooftop Parapet Wall */}
      <mesh position={[0, 0.35, -6.7]}>
        <boxGeometry args={[16.2, 0.7, 0.35]} />
        <meshToonMaterial color="#181528" />
      </mesh>
      <mesh position={[-8.0, 0.35, 0]}>
        <boxGeometry args={[0.35, 0.7, 13.4]} />
        <meshToonMaterial color="#181528" />
      </mesh>
      <mesh position={[8.0, 0.35, 0]}>
        <boxGeometry args={[0.35, 0.7, 13.4]} />
        <meshToonMaterial color="#181528" />
      </mesh>

      {/* Light Poles + Warm Glowing String Bulbs */}
      {[-7.5, 0, 7.5].map((x) => (
        <mesh key={x} position={[x, 1.25, -6.7]}>
          <cylinderGeometry args={[0.07, 0.09, 2.5, 8]} />
          <meshToonMaterial color="#0b0f17" />
        </mesh>
      ))}
      {lampBulbs.map((pos, idx) => (
        <mesh key={idx} position={pos}>
          <sphereGeometry args={[0.13, 10, 10]} />
          <meshBasicMaterial color={idx % 2 === 0 ? '#ffd400' : '#ff66a3'} />
        </mesh>
      ))}
    </group>
  );
};

// Campus Rooftop Lounge Canvas
export const AnimeWorldCanvas: React.FC<{
  onSelectTable: (tableName: string) => void;
  userAlias: string;
  avatarColor?: string;
  jacketColor?: string;
  hairColor?: string;
}> = ({ onSelectTable, userAlias, avatarColor = '#38bdf8', jacketColor = '#1e293b', hairColor = '#ff66a3' }) => {
  const [playerTarget, setPlayerTarget] = useState<[number, number, number]>([0, 0, 0.6]);

  return (
    <div className="w-full h-[400px] sm:h-[460px] rounded-2xl overflow-hidden border-[3px] border-black shadow-[8px_8px_0_#000] relative bg-[#161326]">
      <Canvas
        camera={{ position: [0, 6.2, 8.8], fov: 44 }}
        gl={{ antialias: true }}
      >
        <color attach="background" args={['#19162b']} />
        <fog attach="fog" args={['#19162b', 14, 28]} />

        {/* Stylized Twilight Lighting */}
        <ambientLight intensity={0.95} />
        <directionalLight position={[6, 14, 8]} intensity={1.35} color="#fff7ed" />
        <pointLight position={[0, 4, -5]} intensity={1.1} color="#ffd400" />
        <pointLight position={[-6, 3, 2]} intensity={0.65} color="#ff66a3" />

        {/* Clickable Floor Plane for Walking Around */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.002, 0]}
          onClick={(e) => {
            const x = THREE.MathUtils.clamp(e.point.x, -6.5, 6.5);
            const z = THREE.MathUtils.clamp(e.point.z, -5.2, 5.2);
            setPlayerTarget([x, 0, z]);
          }}
        >
          <planeGeometry args={[16, 13]} />
          <meshBasicMaterial transparent opacity={0} />
        </mesh>

        <RooftopEnvironment />

        {/* 4 Interactive Game Tables */}
        {TABLE_STATIONS.map((station) => (
          <GameTable3D
            key={station.name}
            position={station.position}
            label={station.label}
            sub={station.sub}
            feltColor={station.feltColor}
            accentColor={station.accentColor}
            propType={station.propType}
            onClick={() => onSelectTable(station.name)}
          />
        ))}

        {/* Current User Avatar (Click floor to walk) */}
        <AnimeAvatar
          position={[0, 0, 0.6]}
          targetPosition={playerTarget}
          color={avatarColor}
          jacketColor={jacketColor}
          hairColor={hairColor}
          alias={userAlias}
          isHost={true}
        />

        {/* Rooftop Lounge Peers */}
        <AnimeAvatar
          position={[-1.4, 0, -0.7]}
          color="#f472b6"
          jacketColor="#4f46e5"
          hairColor="#ffd400"
          alias="rooftop_peer"
          phaseOffset={1.2}
        />
        <AnimeAvatar
          position={[1.4, 0, -0.5]}
          color="#fbbf24"
          jacketColor="#0f172a"
          hairColor="#1ac2ff"
          alias="lab_guest"
          phaseOffset={2.4}
        />

        <OrbitControls
          enablePan={false}
          maxPolarAngle={Math.PI / 2.25}
          minPolarAngle={Math.PI / 6}
          minDistance={5.5}
          maxDistance={14.5}
        />
      </Canvas>

      {/* Top-Left Neo-Brutalist Status Pill */}
      <div className="absolute top-3 left-3 bg-[#fcfbf6] border-2 border-black shadow-[3px_3px_0_#000] px-3 py-1.5 rounded-xl text-xs flex items-center gap-2">
        <span className="w-2.5 h-2.5 rounded-full bg-[#4ade80] border border-black animate-pulse" />
        <span className="text-black font-anime font-black">Rooftop Lounge</span>
        <span className="text-slate-700 font-mono-code font-bold text-[10px]">3 Online</span>
      </div>

      {/* Bottom-Right Interactive Controls Hint */}
      <div className="absolute bottom-3 right-3 bg-[#ffd400] border-2 border-black shadow-[3px_3px_0_#000] px-3 py-1 rounded-xl text-[10px] font-mono-code font-black text-black">
        Click Floor: Walk • Click Table: Play • Drag: Orbit
      </div>
    </div>
  );
};
