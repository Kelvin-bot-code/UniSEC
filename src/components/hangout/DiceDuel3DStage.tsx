import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { RoundedBox, Text } from '@react-three/drei';
import * as THREE from 'three';

const PIP_COORDS: Record<number, Array<[number, number]>> = {
  1: [[0.5, 0.5]],
  2: [
    [0.26, 0.26],
    [0.74, 0.74],
  ],
  3: [
    [0.25, 0.25],
    [0.5, 0.5],
    [0.75, 0.75],
  ],
  4: [
    [0.26, 0.26],
    [0.74, 0.26],
    [0.26, 0.74],
    [0.74, 0.74],
  ],
  5: [
    [0.25, 0.25],
    [0.75, 0.25],
    [0.5, 0.5],
    [0.25, 0.75],
    [0.75, 0.75],
  ],
  6: [
    [0.27, 0.23],
    [0.73, 0.23],
    [0.27, 0.5],
    [0.73, 0.5],
    [0.27, 0.77],
    [0.73, 0.77],
  ],
};

// Rotations that orient face value N onto +Y (pointing straight up to the viewer)
// Box material order: [+X(3), -X(4), +Y(1), -Y(6), +Z(2), -Z(5)]
const VALUE_TO_TOP_EULER: Record<number, [number, number, number]> = {
  1: [0, 0, 0],
  2: [-Math.PI / 2, 0, 0],
  3: [0, 0, Math.PI / 2],
  4: [0, 0, -Math.PI / 2],
  5: [Math.PI / 2, 0, 0],
  6: [Math.PI, 0, 0],
};

function makeDieFaceTexture(val: number, bg: string, pipColor: string, borderColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 192, 192);

  // Subtle recessed rounded inset border
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 176, 176);

  const pips = PIP_COORDS[val] || PIP_COORDS[1];
  for (const [nx, ny] of pips) {
    const cx = nx * 192;
    const cy = ny * 192;
    ctx.beginPath();
    ctx.arc(cx, cy, val === 1 ? 22 : 16, 0, Math.PI * 2);
    ctx.fillStyle = val === 1 && bg === '#fcfbf6' ? '#dc2626' : pipColor;
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildDieMaterials(theme: 'gold' | 'ivory'): THREE.MeshStandardMaterial[] {
  const bg = theme === 'gold' ? '#ffd400' : '#fcfbf6';
  const pip = '#0b0f17';
  const border = theme === 'gold' ? '#ca8a04' : '#cbd5e1';
  const faceValues = [3, 4, 1, 6, 2, 5]; // +X, -X, +Y, -Y, +Z, -Z

  return faceValues.map(
    (v) =>
      new THREE.MeshStandardMaterial({
        map: makeDieFaceTexture(v, bg, pip, border),
        roughness: 0.25,
        metalness: theme === 'gold' ? 0.15 : 0.05,
      })
  );
}

const TumblingDieMesh: React.FC<{
  value: number;
  basePosition: [number, number, number];
  yawTwist: number;
  isRolling: boolean;
  theme: 'gold' | 'ivory';
  spinSeed: number;
}> = ({ value, basePosition, yawTwist, isRolling, theme, spinSeed }) => {
  const groupRef = useRef<THREE.Group>(null);
  const innerRef = useRef<THREE.Mesh>(null);
  const shadowRef = useRef<THREE.Mesh>(null);

  const materials = useMemo(() => buildDieMaterials(theme), [theme]);

  useEffect(() => {
    return () => {
      materials.forEach((m) => {
        m.map?.dispose();
        m.dispose();
      });
    };
  }, [materials]);

  const targetQuat = useMemo(() => {
    const [rx, ry, rz] = VALUE_TO_TOP_EULER[value] || [0, 0, 0];
    const innerQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'XYZ'));
    const yawQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yawTwist, 0, 'YXZ'));
    return yawQ.multiply(innerQ);
  }, [value, yawTwist]);

  const rollStartTime = useRef(0);

  useEffect(() => {
    if (isRolling) {
      rollStartTime.current = performance.now();
    }
  }, [isRolling]);

  useFrame((state, delta) => {
    if (!groupRef.current || !innerRef.current) return;

    if (isRolling) {
      const elapsed = Math.min(1, (performance.now() - rollStartTime.current) / 360);
      const arcHeight = Math.sin(elapsed * Math.PI) * 1.15;
      groupRef.current.position.set(
        basePosition[0] + Math.sin(state.clock.elapsedTime * 18 + spinSeed) * 0.12,
        basePosition[1] + arcHeight,
        basePosition[2] + Math.cos(state.clock.elapsedTime * 16 + spinSeed) * 0.12
      );
      innerRef.current.rotation.x += delta * (14 + spinSeed * 2.5);
      innerRef.current.rotation.y += delta * (12 + spinSeed * 1.9);
      innerRef.current.rotation.z += delta * (11 + spinSeed * 2.1);

      if (shadowRef.current) {
        const s = Math.max(0.45, 1 - arcHeight * 0.35);
        shadowRef.current.scale.set(s, s, 1);
      }
    } else {
      groupRef.current.position.lerp(new THREE.Vector3(...basePosition), Math.min(1, delta * 14));
      innerRef.current.quaternion.slerp(targetQuat, Math.min(1, delta * 14));
      if (shadowRef.current) {
        shadowRef.current.scale.lerp(new THREE.Vector3(1, 1, 1), Math.min(1, delta * 14));
      }
    }
  });

  return (
    <group>
      <group ref={groupRef} position={basePosition}>
        <mesh ref={innerRef} material={materials} castShadow>
          <boxGeometry args={[0.68, 0.68, 0.68]} />
        </mesh>
      </group>
      <mesh
        ref={shadowRef}
        position={[basePosition[0], 0.03, basePosition[2]]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <circleGeometry args={[0.45, 20]} />
        <meshBasicMaterial color="#04180f" opacity={0.5} transparent />
      </mesh>
    </group>
  );
};

interface DiceDuel3DStageProps {
  myDice: [number, number];
  rivalDice: [number, number];
  isRolling: boolean;
  onTrayClick?: () => void;
}

export const DiceDuel3DStage: React.FC<DiceDuel3DStageProps> = ({
  myDice,
  rivalDice,
  isRolling,
  onTrayClick,
}) => {
  return (
    <div
      onClick={onTrayClick}
      className="w-full h-56 sm:h-64 rounded-2xl overflow-hidden border-[3px] border-black shadow-[4px_4px_0_#000] relative cursor-pointer bg-[#072e1c]"
      title="Click felt tray to roll dice"
    >
      <Canvas camera={{ position: [0, 4.35, 3.35], fov: 40 }} dpr={[1, 2]}>
        <color attach="background" args={['#09261b']} />
        <ambientLight intensity={0.95} />
        <directionalLight position={[4, 9, 5]} intensity={1.35} color="#fff7ed" />
        <pointLight position={[-3, 4, -2]} intensity={0.75} color="#ffd400" />

        {/* Wooden Octagonal Craps Rail + Emerald Baize Felt */}
        <mesh position={[0, -0.14, 0]}>
          <boxGeometry args={[5.8, 0.24, 3.9]} />
          <meshStandardMaterial color="#3f2314" roughness={0.55} />
        </mesh>
        <RoundedBox args={[5.3, 0.06, 3.4]} radius={0.02} position={[0, -0.01, 0]}>
          <meshStandardMaterial color="#146c43" roughness={0.85} />
        </RoundedBox>

        {/* Gold Center Divider Strip */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}>
          <planeGeometry args={[0.045, 3.1]} />
          <meshBasicMaterial color="#ffd400" opacity={0.65} transparent />
        </mesh>

        {/* Player Side Labels */}
        <Text
          position={[-1.4, 0.04, 1.32]}
          rotation={[-Math.PI / 2, 0, 0]}
          fontSize={0.22}
          color="#ffd400"
          fontWeight="bold"
        >
          YOUR THROW
        </Text>
        <Text
          position={[1.4, 0.04, 1.32]}
          rotation={[-Math.PI / 2, 0, 0]}
          fontSize={0.22}
          color="#fca5a5"
          fontWeight="bold"
        >
          RIVAL THROW
        </Text>

        {/* Your 2 Gold 3D Dice */}
        <TumblingDieMesh
          value={myDice[0]}
          basePosition={[-1.9, 0.37, -0.15]}
          yawTwist={0.24}
          isRolling={isRolling}
          theme="gold"
          spinSeed={1}
        />
        <TumblingDieMesh
          value={myDice[1]}
          basePosition={[-0.9, 0.37, 0.25]}
          yawTwist={-0.31}
          isRolling={isRolling}
          theme="gold"
          spinSeed={2}
        />

        {/* Rival 2 Ivory 3D Dice */}
        <TumblingDieMesh
          value={rivalDice[0]}
          basePosition={[0.9, 0.37, -0.22]}
          yawTwist={0.19}
          isRolling={isRolling}
          theme="ivory"
          spinSeed={3}
        />
        <TumblingDieMesh
          value={rivalDice[1]}
          basePosition={[1.9, 0.37, 0.18]}
          yawTwist={-0.25}
          isRolling={isRolling}
          theme="ivory"
          spinSeed={4}
        />
      </Canvas>

      {/* Live Numeric Readout Pills Over Felt Corners */}
      <div className="pointer-events-none absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-[#ffd400] border-2 border-black text-[11px] font-mono-code font-black text-black shadow-[2px_2px_0_#000]">
        YOU: {myDice[0]} + {myDice[1]} = {myDice[0] + myDice[1]}
      </div>
      <div className="pointer-events-none absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-white border-2 border-black text-[11px] font-mono-code font-black text-black shadow-[2px_2px_0_#000]">
        RIVAL: {rivalDice[0]} + {rivalDice[1]} = {rivalDice[0] + rivalDice[1]}
      </div>
      <div className="pointer-events-none absolute bottom-2 right-2.5 px-2 py-0.5 rounded bg-black/80 text-[#9eff00] text-[10px] font-mono-code font-bold">
        {isRolling ? 'Tumbling 3D Dice...' : 'Tap 3D Tray to Roll'}
      </div>
    </div>
  );
};
