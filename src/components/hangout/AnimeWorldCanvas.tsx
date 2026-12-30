import React, { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Text, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { RoomPeerPresence } from '../../lib/hangoutRooms';

const TABLE_STATIONS = [
  {
    name: 'Bluff Bar',
    label: 'BLUFF BAR',
    sub: '2-4P • CARDS',
    position: [-3.9, 0, -2.5] as [number, number, number],
    feltColor: '#be123c',
    accentColor: '#ffd400',
    propType: 'cards' as const,
  },
  {
    name: 'Campus UNO',
    label: 'CAMPUS UNO',
    sub: '2-6P • UNO DECK',
    position: [3.9, 0, -2.5] as [number, number, number],
    feltColor: '#0284c7',
    accentColor: '#ff66a3',
    propType: 'uno' as const,
  },
  {
    name: 'Coup / Mafia',
    label: 'COUP / MAFIA',
    sub: '4-8P • ROLES',
    position: [-3.9, 0, 2.5] as [number, number, number],
    feltColor: '#6d28d9',
    accentColor: '#ffd400',
    propType: 'crown' as const,
  },
  {
    name: 'Quick Dice Duel',
    label: 'DICE DUEL',
    sub: '2-12P • 3D DICE',
    position: [3.9, 0, 2.5] as [number, number, number],
    feltColor: '#15803d',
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
        position={[0, 2.28, 0]}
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
      <mesh position={[0, 1.38, 0]}>
        <sphereGeometry args={[0.37, 20, 20]} />
        <meshToonMaterial color={color} />
      </mesh>

      {/* Cap / Hair Tuft + Visor */}
      <mesh position={[0, 1.63, -0.02]}>
        <sphereGeometry args={[0.39, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
        <meshToonMaterial color={hairColor} />
      </mesh>
      <mesh position={[0, 1.56, 0.27]} rotation={[0.25, 0, 0]}>
        <boxGeometry args={[0.42, 0.06, 0.24]} />
        <meshToonMaterial color="#0b0f17" />
      </mesh>

      {/* Expressive Eyes + Highlights */}
      <mesh position={[0.12, 1.38, 0.33]}>
        <boxGeometry args={[0.07, 0.11, 0.04]} />
        <meshBasicMaterial color="#0b0f17" />
      </mesh>
      <mesh position={[-0.12, 1.38, 0.33]}>
        <boxGeometry args={[0.07, 0.11, 0.04]} />
        <meshBasicMaterial color="#0b0f17" />
      </mesh>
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

      {/* Torso / Jacket */}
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

      {/* Soft Ground Shadow */}
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.42, 20]} />
        <meshBasicMaterial color="#090a14" opacity={0.45} transparent />
      </mesh>
    </group>
  );
};

// Interactive Game Table with Wood Rim, Velvet Felt, Chip Stacks & Props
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
        <ringGeometry args={[1.62, hovered ? 1.96 : 1.76, 36]} />
        <meshBasicMaterial color={hovered ? '#9eff00' : accentColor} opacity={hovered ? 0.95 : 0.45} transparent />
      </mesh>

      {/* Outer Dark Wood Padded Rim */}
      <mesh position={[0, 0.65, 0]}>
        <cylinderGeometry args={[1.44, 1.44, 0.17, 32]} />
        <meshStandardMaterial color="#3b2314" roughness={0.45} />
      </mesh>

      {/* Brass Accent Inner Trim */}
      <mesh position={[0, 0.72, 0]}>
        <cylinderGeometry args={[1.29, 1.29, 0.05, 32]} />
        <meshStandardMaterial color="#eab308" metalness={0.5} roughness={0.3} />
      </mesh>

      {/* Colored Velvet Felt Surface */}
      <mesh position={[0, 0.75, 0]}>
        <cylinderGeometry args={[1.24, 1.24, 0.04, 32]} />
        <meshStandardMaterial color={feltColor} roughness={0.85} />
      </mesh>

      {/* Center Pedestal */}
      <mesh position={[0, 0.34, 0]}>
        <cylinderGeometry args={[0.24, 0.42, 0.64, 16]} />
        <meshStandardMaterial color="#1e293b" roughness={0.6} />
      </mesh>

      {/* 4 Surrounding Rooftop Stools */}
      {stoolAngles.map((ang, i) => (
        <group key={i} position={[Math.cos(ang) * 1.72, 0, Math.sin(ang) * 1.72]}>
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

      {/* Realistic Tabletop 3D Props */}
      <group ref={propRef} position={[0, 0.81, 0]}>
        {propType === 'cards' && (
          <>
            <RoundedBox args={[0.42, 0.04, 0.58]} radius={0.02} position={[-0.22, 0.02, -0.05]} rotation={[0, 0.35, 0]}>
              <meshStandardMaterial color="#fcfbf6" />
            </RoundedBox>
            <RoundedBox args={[0.42, 0.04, 0.58]} radius={0.02} position={[0.04, 0.05, 0.02]} rotation={[0, -0.1, 0]}>
              <meshStandardMaterial color="#fcfbf6" />
            </RoundedBox>
            <RoundedBox args={[0.42, 0.07, 0.58]} radius={0.02} position={[0.3, 0.04, 0.12]} rotation={[0, -0.45, 0]}>
              <meshStandardMaterial color="#991b1b" />
            </RoundedBox>
            <mesh position={[-0.36, 0.08, 0.3]}>
              <cylinderGeometry args={[0.13, 0.13, 0.15, 16]} />
              <meshStandardMaterial color="#ffd400" metalness={0.35} roughness={0.25} />
            </mesh>
          </>
        )}
        {propType === 'uno' && (
          <>
            <RoundedBox args={[0.4, 0.12, 0.56]} radius={0.02} position={[-0.26, 0.06, -0.04]} rotation={[0, -0.18, 0]}>
              <meshStandardMaterial color="#0f172a" />
            </RoundedBox>
            <RoundedBox args={[0.38, 0.03, 0.54]} radius={0.02} position={[0.12, 0.03, 0.04]} rotation={[0, -0.25, 0]}>
              <meshStandardMaterial color="#ef4444" />
            </RoundedBox>
            <RoundedBox args={[0.38, 0.03, 0.54]} radius={0.02} position={[0.2, 0.06, 0.02]} rotation={[0, 0.12, 0]}>
              <meshStandardMaterial color="#eab308" />
            </RoundedBox>
            <RoundedBox args={[0.38, 0.03, 0.54]} radius={0.02} position={[0.28, 0.09, 0.08]} rotation={[0, 0.42, 0]}>
              <meshStandardMaterial color="#2563eb" />
            </RoundedBox>
          </>
        )}
        {propType === 'crown' && (
          <>
            <mesh position={[0, 0.12, 0]}>
              <cylinderGeometry args={[0.27, 0.2, 0.22, 6]} />
              <meshStandardMaterial color="#ffd400" metalness={0.55} roughness={0.22} />
            </mesh>
            <RoundedBox args={[0.42, 0.05, 0.6]} radius={0.02} position={[-0.4, 0.03, 0.14]} rotation={[0, 0.4, 0]}>
              <meshStandardMaterial color="#1e1b4b" />
            </RoundedBox>
            <RoundedBox args={[0.42, 0.05, 0.6]} radius={0.02} position={[0.4, 0.03, -0.1]} rotation={[0, -0.3, 0]}>
              <meshStandardMaterial color="#fcfbf6" />
            </RoundedBox>
          </>
        )}
        {propType === 'dice' && (
          <>
            <RoundedBox args={[0.52, 0.05, 0.52]} radius={0.02} position={[0, 0.02, 0]}>
              <meshStandardMaterial color="#3b2314" />
            </RoundedBox>
            <RoundedBox args={[0.3, 0.3, 0.3]} radius={0.04} position={[-0.2, 0.19, -0.05]} rotation={[0.35, 0.5, 0.2]}>
              <meshStandardMaterial color="#fcfbf6" roughness={0.2} />
            </RoundedBox>
            <RoundedBox args={[0.3, 0.3, 0.3]} radius={0.04} position={[0.22, 0.19, 0.1]} rotation={[-0.2, -0.45, 0.3]}>
              <meshStandardMaterial color="#ffd400" roughness={0.2} metalness={0.2} />
            </RoundedBox>
          </>
        )}
      </group>

      {/* Crisp Floating Table Title */}
      <Text
        position={[0, 1.62, 0]}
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
        position={[0, 1.32, 0]}
        fontSize={0.16}
        color={accentColor}
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.035}
        outlineColor="#0b0f17"
        fontWeight="bold"
      >
        {hovered ? 'SIT & PLAY →' : sub}
      </Text>
    </group>
  );
};

// Warm Twilight Rooftop Environment: Skyline Buildings, Stars, Boombox, & String Lights
const RooftopEnvironment: React.FC = () => {
  const lampBulbs = useMemo(() => {
    const items: Array<[number, number, number]> = [];
    for (let x = -7.2; x <= 7.2; x += 2.05) {
      items.push([x, 2.38, -6.7]);
    }
    return items;
  }, []);

  const skylineBuildings = useMemo(
    () => [
      { pos: [-11, 2.6, -12] as [number, number, number], size: [2.8, 6.2, 2.4] as [number, number, number], win: '#ffd400' },
      { pos: [-7.5, 3.4, -13] as [number, number, number], size: [2.5, 8.0, 2.4] as [number, number, number], win: '#1ac2ff' },
      { pos: [-3.8, 2.2, -12.5] as [number, number, number], size: [3.2, 5.2, 2.2] as [number, number, number], win: '#ff66a3' },
      { pos: [0.5, 4.1, -13.5] as [number, number, number], size: [2.9, 9.2, 2.6] as [number, number, number], win: '#ffd400' },
      { pos: [4.6, 2.7, -12.2] as [number, number, number], size: [2.7, 6.4, 2.2] as [number, number, number], win: '#9eff00' },
      { pos: [8.8, 3.3, -13] as [number, number, number], size: [3.1, 7.6, 2.5] as [number, number, number], win: '#1ac2ff' },
      { pos: [12.2, 2.3, -11.5] as [number, number, number], size: [2.4, 5.6, 2.4] as [number, number, number], win: '#ffd400' },
    ],
    []
  );

  const planters = [
    [-7.3, 0, -5.8] as [number, number, number],
    [7.3, 0, -5.8] as [number, number, number],
    [-7.3, 0, 5.4] as [number, number, number],
    [7.3, 0, 5.4] as [number, number, number],
  ];

  return (
    <group>
      {/* Campus Twilight Skyline Silhouettes */}
      {skylineBuildings.map((b, idx) => (
        <group key={idx} position={b.pos}>
          <mesh>
            <boxGeometry args={b.size} />
            <meshBasicMaterial color="#121024" />
          </mesh>
          <mesh position={[0, b.size[1] * 0.25, b.size[2] / 2 + 0.02]}>
            <planeGeometry args={[b.size[0] * 0.65, 0.22]} />
            <meshBasicMaterial color={b.win} opacity={0.75} transparent />
          </mesh>
          <mesh position={[0, b.size[1] * 0.05, b.size[2] / 2 + 0.02]}>
            <planeGeometry args={[b.size[0] * 0.45, 0.18]} />
            <meshBasicMaterial color={b.win} opacity={0.55} transparent />
          </mesh>
        </group>
      ))}

      {/* Glowing Crescent Sky Orb */}
      <mesh position={[-8.5, 8.2, -16]}>
        <sphereGeometry args={[0.9, 18, 18]} />
        <meshBasicMaterial color="#fef08a" />
      </mesh>

      {/* Main Rooftop Architectural Deck */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <planeGeometry args={[16.5, 13.5]} />
        <meshStandardMaterial color="#1f1b33" roughness={0.85} />
      </mesh>

      {/* Architectural Deck Grid */}
      <gridHelper args={[16, 16, '#4f46e5', '#2e2a4a']} position={[0, 0.004, 0]} />

      {/* Central Chill Lounge Mat + Gold Neon Rim */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <circleGeometry args={[2.15, 36]} />
        <meshStandardMaterial color="#2b2648" roughness={0.9} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <ringGeometry args={[2.02, 2.16, 36]} />
        <meshBasicMaterial color="#ffd400" />
      </mesh>

      {/* Perimeter Rooftop Parapet Walls + Wooden Top Cap */}
      <mesh position={[0, 0.35, -6.7]}>
        <boxGeometry args={[16.4, 0.7, 0.35]} />
        <meshStandardMaterial color="#161326" />
      </mesh>
      <mesh position={[0, 0.72, -6.7]}>
        <boxGeometry args={[16.45, 0.08, 0.42]} />
        <meshStandardMaterial color="#3b2314" />
      </mesh>
      <mesh position={[-8.0, 0.35, 0]}>
        <boxGeometry args={[0.35, 0.7, 13.4]} />
        <meshStandardMaterial color="#161326" />
      </mesh>
      <mesh position={[8.0, 0.35, 0]}>
        <boxGeometry args={[0.35, 0.7, 13.4]} />
        <meshStandardMaterial color="#161326" />
      </mesh>

      {/* Corner Planter Boxes & Foliage */}
      {planters.map((pos, idx) => (
        <group key={idx} position={pos}>
          <mesh position={[0, 0.25, 0]}>
            <boxGeometry args={[0.68, 0.5, 0.68]} />
            <meshStandardMaterial color="#3b2314" />
          </mesh>
          <mesh position={[0, 0.8, 0]}>
            <coneGeometry args={[0.45, 0.85, 7]} />
            <meshToonMaterial color="#22c55e" />
          </mesh>
        </group>
      ))}

      {/* Back Center Boombox / Rooftop DJ Deck */}
      <group position={[0, 0.9, -6.5]}>
        <RoundedBox args={[1.35, 0.55, 0.38]} radius={0.05}>
          <meshStandardMaterial color="#111827" />
        </RoundedBox>
        <mesh position={[-0.38, 0, 0.2]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.16, 0.16, 0.04, 16]} />
          <meshBasicMaterial color="#ffd400" />
        </mesh>
        <mesh position={[0.38, 0, 0.2]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.16, 0.16, 0.04, 16]} />
          <meshBasicMaterial color="#ff66a3" />
        </mesh>
      </group>

      {/* Light Poles + Warm Glowing String Bulbs */}
      {[-7.5, 0, 7.5].map((x) => (
        <mesh key={x} position={[x, 1.35, -6.7]}>
          <cylinderGeometry args={[0.07, 0.09, 2.7, 8]} />
          <meshStandardMaterial color="#0b0f17" />
        </mesh>
      ))}
      <mesh position={[0, 2.46, -6.7]}>
        <boxGeometry args={[15.0, 0.03, 0.03]} />
        <meshBasicMaterial color="#0b0f17" />
      </mesh>
      {lampBulbs.map((pos, idx) => (
        <group key={idx} position={pos}>
          <mesh>
            <sphereGeometry args={[0.14, 12, 12]} />
            <meshBasicMaterial color={idx % 2 === 0 ? '#ffd400' : '#ff66a3'} />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.25, 10, 10]} />
            <meshBasicMaterial color={idx % 2 === 0 ? '#ffd400' : '#ff66a3'} opacity={0.22} transparent />
          </mesh>
        </group>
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
  roomCode?: string;
  roomName?: string;
  roomPeers?: RoomPeerPresence[];
  onPlayerMove?: (x: number, z: number) => void;
}> = ({
  onSelectTable,
  userAlias,
  avatarColor = '#38bdf8',
  jacketColor = '#1e293b',
  hairColor = '#ff66a3',
  roomCode = 'UNIS-7X',
  roomName = 'Main Rooftop Commons',
  roomPeers = [],
  onPlayerMove,
}) => {
  const [playerTarget, setPlayerTarget] = useState<[number, number, number]>([0, 0, 0.6]);

  // Show live synced peers if connected; keep ambient peers when solo in room
  const displayedPeers =
    roomPeers.length > 0
      ? roomPeers
      : [
          {
            alias: 'rooftop_peer',
            avatarColor: '#f472b6',
            jacketColor: '#4f46e5',
            hairColor: '#ffd400',
            x: -1.4,
            z: -0.7,
          },
          {
            alias: 'lab_guest',
            avatarColor: '#fbbf24',
            jacketColor: '#0f172a',
            hairColor: '#1ac2ff',
            x: 1.4,
            z: -0.5,
          },
        ];

  const liveOnlineCount = 1 + roomPeers.length;

  return (
    <div className="w-full h-[410px] sm:h-[470px] rounded-2xl overflow-hidden border-[3px] border-black shadow-[8px_8px_0_#000] relative bg-[#161326]">
      <Canvas camera={{ position: [0, 6.2, 8.8], fov: 44 }} gl={{ antialias: true }}>
        <color attach="background" args={['#141126']} />
        <fog attach="fog" args={['#141126', 15, 32]} />

        {/* Stylized Twilight Lighting */}
        <ambientLight intensity={0.95} />
        <directionalLight position={[6, 14, 8]} intensity={1.35} color="#fff7ed" />
        <pointLight position={[0, 4, -5]} intensity={1.2} color="#ffd400" />
        <pointLight position={[-6, 3, 2]} intensity={0.65} color="#ff66a3" />

        {/* Clickable Floor Plane for Walking Around */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.002, 0]}
          onClick={(e) => {
            const x = THREE.MathUtils.clamp(e.point.x, -6.5, 6.5);
            const z = THREE.MathUtils.clamp(e.point.z, -5.2, 5.2);
            setPlayerTarget([x, 0, z]);
            onPlayerMove?.(x, z);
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

        {/* Current User Avatar */}
        <AnimeAvatar
          position={[0, 0, 0.6]}
          targetPosition={playerTarget}
          color={avatarColor}
          jacketColor={jacketColor}
          hairColor={hairColor}
          alias={userAlias}
          isHost={true}
        />

        {/* Room Peers (Live Realtime peers or ambient companions) */}
        {displayedPeers.map((peer, idx) => (
          <AnimeAvatar
            key={peer.alias}
            position={[peer.x, 0, peer.z]}
            targetPosition={[peer.x, 0, peer.z]}
            color={peer.avatarColor}
            jacketColor={peer.jacketColor}
            hairColor={peer.hairColor}
            alias={peer.alias}
            phaseOffset={idx * 1.3 + 0.8}
          />
        ))}

        <OrbitControls
          enablePan={false}
          maxPolarAngle={Math.PI / 2.25}
          minPolarAngle={Math.PI / 6}
          minDistance={5.5}
          maxDistance={14.5}
        />
      </Canvas>

      {/* Top-Left Neo-Brutalist Room Status Pill */}
      <div className="absolute top-3 left-3 bg-[#fcfbf6] border-2 border-black shadow-[3px_3px_0_#000] px-3 py-1.5 rounded-xl text-xs flex items-center gap-2">
        <span className="w-2.5 h-2.5 rounded-full bg-[#4ade80] border border-black animate-pulse" />
        <span className="text-black font-anime font-black">{roomName}</span>
        <span className="text-[10px] font-mono-code font-black px-1.5 py-0.5 rounded bg-[#ffd400] border border-black">
          {roomCode}
        </span>
        <span className="text-slate-700 font-mono-code font-bold text-[10px]">
          {liveOnlineCount} Live
        </span>
      </div>

      {/* Bottom-Right Interactive Controls Hint */}
      <div className="absolute bottom-3 right-3 bg-[#ffd400] border-2 border-black shadow-[3px_3px_0_#000] px-3 py-1 rounded-xl text-[10px] font-mono-code font-black text-black">
        Click Floor: Walk • Click Table: Play • Drag: Orbit
      </div>
    </div>
  );
};
