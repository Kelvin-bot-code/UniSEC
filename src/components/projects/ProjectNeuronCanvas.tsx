import React, { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Line, OrbitControls, Text } from '@react-three/drei';
import * as THREE from 'three';
import { MiniProject, ProjectNeuron } from '../../types';

interface ProjectNeuronCanvasProps {
  project: MiniProject;
  selectedNeuronId: string;
  onSelectNeuron: (neuronId: string) => void;
}

function progressToColor(pct: number): string {
  if (pct >= 80) return '#9eff00';
  if (pct >= 50) return '#38bdf8';
  if (pct >= 20) return '#ffd400';
  return '#ff66a3';
}

function getFibonacciSpherePoint(index: number, total: number, radius: number): [number, number, number] {
  if (total <= 1) return [radius, 0, 0];
  const phi = Math.acos(1 - (2 * (index + 0.5)) / total);
  const theta = Math.PI * (1 + Math.sqrt(5)) * index;
  return [
    radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi) * 0.88,
    radius * Math.sin(phi) * Math.sin(theta),
  ];
}

function createCircleGlowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.32, 'rgba(255,255,255,0.8)');
    grad.addColorStop(0.7, 'rgba(255,255,255,0.18)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

// Volumetric spherical particle membrane + ambient micro-dust
const NeuralParticleCloud: React.FC<{ overallProgress: number; glowTexture: THREE.Texture }> = ({
  overallProgress,
  glowTexture,
}) => {
  const shellRef = useRef<THREE.Points>(null);
  const haloRef = useRef<THREE.Points>(null);

  const { shellGeo, haloGeo } = useMemo(() => {
    const count = 460;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);

    const cDone = new THREE.Color('#9eff00');
    const cMid = new THREE.Color('#38bdf8');
    const cPink = new THREE.Color('#ff66a3');
    const goldRatio = Math.PI * (1 + Math.sqrt(5));

    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const phi = Math.acos(1 - 2 * t);
      const theta = goldRatio * i;
      const r = 2.15 + Math.sin(i * 0.7) * 0.12;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const activeThreshold = (i / count) * 100;
      const col = activeThreshold <= overallProgress ? (overallProgress >= 75 ? cDone : cMid) : cPink;
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }

    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    sGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const dustCount = 180;
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      const rad = 2.6 + Math.random() * 2.1;
      const a = Math.random() * Math.PI * 2;
      const b = Math.acos(2 * Math.random() - 1);
      dustPos[i * 3] = rad * Math.sin(b) * Math.cos(a);
      dustPos[i * 3 + 1] = rad * Math.cos(b);
      dustPos[i * 3 + 2] = rad * Math.sin(b) * Math.sin(a);
    }
    const hGeo = new THREE.BufferGeometry();
    hGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));

    return { shellGeo: sGeo, haloGeo: hGeo };
  }, [overallProgress]);

  useFrame((state, delta) => {
    if (shellRef.current) {
      shellRef.current.rotation.y += delta * 0.08;
      shellRef.current.rotation.z = Math.sin(state.clock.elapsedTime * 0.25) * 0.05;
    }
    if (haloRef.current) {
      haloRef.current.rotation.y -= delta * 0.04;
    }
  });

  return (
    <>
      <points ref={shellRef} geometry={shellGeo}>
        <pointsMaterial
          size={0.11}
          map={glowTexture}
          vertexColors
          transparent
          opacity={0.78}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
      <points ref={haloRef} geometry={haloGeo}>
        <pointsMaterial
          size={0.075}
          map={glowTexture}
          color="#a5b4fc"
          transparent
          opacity={0.35}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </>
  );
};

// Curved Bezier Axon + Traveling Light Sparks
const CurvedSynapticAxon: React.FC<{
  neuronPos: [number, number, number];
  progress: number;
  isSelected: boolean;
  index: number;
  glowTexture: THREE.Texture;
}> = ({ neuronPos, progress, isSelected, index, glowTexture }) => {
  const sparkRef = useRef<THREE.Sprite>(null);
  const spark2Ref = useRef<THREE.Sprite>(null);
  const color = progressToColor(progress);

  const { curve, linePoints } = useMemo(() => {
    const start = new THREE.Vector3(...neuronPos);
    const end = new THREE.Vector3(0, 0, 0);
    const mid = start.clone().lerp(end, 0.5);
    // Subtle perpendicular bow for organic curved synapse feel
    const up = new THREE.Vector3(index % 2 === 0 ? 0.3 : -0.3, 0.45, index % 3 === 0 ? 0.25 : -0.25);
    mid.add(up);
    const c = new THREE.QuadraticBezierCurve3(start, mid, end);
    return { curve: c, linePoints: c.getPoints(20).map((p) => [p.x, p.y, p.z] as [number, number, number]) };
  }, [neuronPos, index]);

  useFrame((state) => {
    if (progress <= 0) return;
    const speed = 0.28 + (progress / 100) * 0.42;
    const t1 = (state.clock.elapsedTime * speed + index * 0.23) % 1;
    const t2 = (t1 + 0.5) % 1;
    if (sparkRef.current) {
      sparkRef.current.position.copy(curve.getPoint(t1));
    }
    if (spark2Ref.current) {
      spark2Ref.current.position.copy(curve.getPoint(t2));
    }
  });

  return (
    <group>
      <Line
        points={linePoints}
        color={isSelected ? '#ffffff' : color}
        lineWidth={isSelected ? 2 : 1.15}
        transparent
        opacity={progress > 0 ? 0.65 : 0.22}
      />
      {progress > 0 && (
        <>
          <sprite ref={sparkRef} scale={[0.24, 0.24, 1]}>
            <spriteMaterial map={glowTexture} color={color} transparent opacity={0.95} blending={THREE.AdditiveBlending} />
          </sprite>
          {progress >= 50 && (
            <sprite ref={spark2Ref} scale={[0.18, 0.18, 1]}>
              <spriteMaterial map={glowTexture} color="#ffffff" transparent opacity={0.85} blending={THREE.AdditiveBlending} />
            </sprite>
          )}
        </>
      )}
    </group>
  );
};

// Sleek Plasma Neuron Orb (no chunky wireframe cages!)
const NeuronOrbNode: React.FC<{
  neuron: ProjectNeuron;
  position: [number, number, number];
  isSelected: boolean;
  onSelect: () => void;
  glowTexture: THREE.Texture;
}> = ({ neuron, position, isSelected, onSelect, glowTexture }) => {
  const [hovered, setHovered] = useState(false);
  const groupRef = useRef<THREE.Group>(null);
  const satRef = useRef<THREE.Group>(null);

  const color = progressToColor(neuron.progress);
  const orbRadius = 0.22 + (neuron.progress / 100) * 0.12;

  useFrame((_, delta) => {
    if (groupRef.current) {
      const targetScale = isSelected ? 1.25 : hovered ? 1.14 : 1;
      groupRef.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), delta * 10);
    }
    if (satRef.current) {
      satRef.current.rotation.y += delta * 1.3;
    }
  });

  const contributorCount = Math.min(5, neuron.contributors.length);

  return (
    <group
      ref={groupRef}
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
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
      {/* Soft Glow Sprite Halo */}
      <sprite scale={[orbRadius * 3.8, orbRadius * 3.8, 1]}>
        <spriteMaterial
          map={glowTexture}
          color={color}
          transparent
          opacity={isSelected ? 0.72 : 0.42}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>

      {/* Smooth Core Orb */}
      <mesh>
        <sphereGeometry args={[orbRadius, 28, 28]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={isSelected ? 1.1 : 0.55}
          roughness={0.18}
          metalness={0.1}
        />
      </mesh>

      {/* Subtle Crisp Rim Ring only when selected/hovered */}
      {(isSelected || hovered) && (
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[orbRadius + 0.08, orbRadius + 0.115, 36]} />
          <meshBasicMaterial color="#ffffff" side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* Contributor Satellite Micro-Orbs */}
      {contributorCount > 0 && (
        <group ref={satRef}>
          {Array.from({ length: contributorCount }).map((_, idx) => {
            const ang = (idx / contributorCount) * Math.PI * 2;
            const r = orbRadius + 0.2;
            return (
              <mesh key={idx} position={[Math.cos(ang) * r, 0.04, Math.sin(ang) * r]}>
                <sphereGeometry args={[0.042, 12, 12]} />
                <meshBasicMaterial color="#fcfbf6" />
              </mesh>
            );
          })}
        </group>
      )}

      {/* Clean Floating Tag */}
      <Text
        position={[0, orbRadius + 0.24, 0]}
        fontSize={0.145}
        color={isSelected ? '#9eff00' : '#f8fafc'}
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.03}
        outlineColor="#090717"
      >
        {neuron.label} • {neuron.progress}%
      </Text>
    </group>
  );
};

const NeuralSphereScene: React.FC<{
  project: MiniProject;
  selectedNeuronId: string;
  onSelectNeuron: (id: string) => void;
}> = ({ project, selectedNeuronId, onSelectNeuron }) => {
  const rigRef = useRef<THREE.Group>(null);
  const glowTexture = useMemo(() => createCircleGlowTexture(), []);

  const positions = useMemo(
    () => project.neurons.map((_, idx) => getFibonacciSpherePoint(idx, project.neurons.length, 2.15)),
    [project.neurons]
  );

  useFrame((_, delta) => {
    if (rigRef.current) {
      rigRef.current.rotation.y += delta * 0.11;
    }
  });

  const coreColor = progressToColor(project.overallProgress);

  return (
    <>
      <NeuralParticleCloud overallProgress={project.overallProgress} glowTexture={glowTexture} />

      <group ref={rigRef}>
        {/* Smooth Luminous Core Sphere */}
        <sprite scale={[2.4, 2.4, 1]}>
          <spriteMaterial
            map={glowTexture}
            color={coreColor}
            transparent
            opacity={0.42}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </sprite>

        <mesh>
          <sphereGeometry args={[0.52, 32, 32]} />
          <meshStandardMaterial
            color={coreColor}
            emissive={coreColor}
            emissiveIntensity={0.65}
            roughness={0.15}
            metalness={0.2}
          />
        </mesh>

        {/* Central Overall Completion Readout */}
        <Text
          position={[0, 0.86, 0]}
          fontSize={0.24}
          color={coreColor}
          anchorX="center"
          anchorY="middle"
          outlineWidth={0.035}
          outlineColor="#090717"
          fontWeight="bold"
        >
          {project.overallProgress}%
        </Text>

        {/* Curved Axons & Neuron Orbs */}
        {project.neurons.map((neuron, idx) => (
          <React.Fragment key={neuron.id}>
            <CurvedSynapticAxon
              neuronPos={positions[idx]}
              progress={neuron.progress}
              isSelected={neuron.id === selectedNeuronId}
              index={idx}
              glowTexture={glowTexture}
            />
            <NeuronOrbNode
              neuron={neuron}
              position={positions[idx]}
              isSelected={neuron.id === selectedNeuronId}
              onSelect={() => onSelectNeuron(neuron.id)}
              glowTexture={glowTexture}
            />
          </React.Fragment>
        ))}
      </group>
    </>
  );
};

export const ProjectNeuronCanvas: React.FC<ProjectNeuronCanvasProps> = ({
  project,
  selectedNeuronId,
  onSelectNeuron,
}) => {
  const activeNeurons = project.neurons.filter((n) => n.progress > 0).length;

  return (
    <div className="w-full h-[350px] sm:h-[400px] rounded-2xl overflow-hidden border-[3px] border-black shadow-[6px_6px_0_#000] relative bg-[#0c0a1d]">
      <Canvas camera={{ position: [0, 0.9, 5.6], fov: 44 }} gl={{ antialias: true }}>
        <color attach="background" args={['#0c0a1d']} />
        <ambientLight intensity={0.85} />
        <pointLight position={[5, 6, 5]} intensity={1.6} color="#ffffff" />
        <pointLight position={[-5, -4, -3]} intensity={1.0} color="#38bdf8" />

        <NeuralSphereScene
          project={project}
          selectedNeuronId={selectedNeuronId}
          onSelectNeuron={onSelectNeuron}
        />

        <OrbitControls enablePan={false} minDistance={3.8} maxDistance={8.8} />
      </Canvas>

      {/* Top-Left HUD Badge */}
      <div className="absolute top-3 left-3 bg-[#fcfbf6] border-2 border-black shadow-[3px_3px_0_#000] px-3 py-1 rounded-xl text-[11px] font-mono-code font-black text-black flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-[#4ade80] border border-black animate-pulse" />
        <span>NEURAL SPHERE • {activeNeurons}/{project.neurons.length} ACTIVE</span>
      </div>

      {/* Top-Right Overall % Pill */}
      <div className="absolute top-3 right-3 bg-[#ffd400] border-2 border-black shadow-[3px_3px_0_#000] px-3 py-1 rounded-xl text-xs font-anime font-black text-black">
        {project.overallProgress}% Done
      </div>

      {/* Bottom Controls Hint */}
      <div className="absolute bottom-3 right-3 bg-white/95 border-2 border-black shadow-[2px_2px_0_#000] px-2.5 py-1 rounded-lg text-[10px] font-mono-code font-bold text-black">
        Click Neuron Orb • Drag to Orbit
      </div>
    </div>
  );
};
