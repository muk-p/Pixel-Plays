"use client";

// The 3D scene. Load it with next/dynamic and ssr: false (SceneViewer does this) so
// three.js only downloads when a scene is actually shown.
import React, {
  Component,
  Suspense,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import {
  Bounds,
  ContactShadows,
  Environment,
  Html,
  Lightformer,
  OrbitControls,
  useBounds,
  useGLTF,
} from '@react-three/drei';
import { getImageUrl } from '../../config/api';
import { buildTree, partScale, placementFromHit, socketNormal, socketQuaternion } from './assembly';
import { vec3 } from './items';

const SceneOptions = createContext({
  explode: 0,
  showSockets: false,
  showAnchors: false,
  showLabels: false,
  selectedKey: null,
  onSelect: null,
  placeMode: false,
  onPlace: null,
  onLoaded: () => {},
  onAnimated: () => {},
});

// Shown while a model loads, and in place of a model that is missing or fails to load.
const PLACEHOLDER_BOX = new THREE.Box3(
  new THREE.Vector3(-0.15, 0, -0.1),
  new THREE.Vector3(0.15, 0.12, 0.1)
);

function PlaceholderBox({ loading }) {
  return (
    <mesh position={[0, 0.06, 0]}>
      <boxGeometry args={[0.3, 0.12, 0.2]} />
      <meshStandardMaterial color={loading ? '#94a3b8' : '#cbd5e1'} transparent opacity={0.55} wireframe={loading} />
    </mesh>
  );
}

function FrameMarker({ position, quaternion, radius, color, label }) {
  const { showLabels } = useContext(SceneOptions);
  return (
    <group position={position} quaternion={quaternion}>
      <mesh renderOrder={10}>
        <sphereGeometry args={[radius, 12, 12]} />
        <meshBasicMaterial color={color} depthTest={false} transparent opacity={0.9} />
      </mesh>
      <axesHelper args={[radius * 4]} />
      {showLabels && label && (
        <Html position={[0, radius * 2.5, 0]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
          <span className="whitespace-nowrap rounded-md bg-slate-900/85 px-1.5 py-0.5 text-[10px] font-semibold text-white">
            {label}
          </span>
        </Html>
      )}
    </group>
  );
}

function ChildSlot({ child, parentExtent }) {
  const { explode } = useContext(SceneOptions);
  // Exploded view: slide each part out along the direction it pulls out of its socket.
  const direction = useMemo(
    () => (child.socket ? socketNormal(child.socket) : [0, 1, 0]),
    [child.socket]
  );
  const distance = parentExtent * 0.7 * explode;

  return (
    <group position={[direction[0] * distance, direction[1] * distance, direction[2] * distance]}>
      <PartNode node={child} />
    </group>
  );
}

function Body({ node, object, loading = false }) {
  const { showSockets, showAnchors, selectedKey, onSelect, placeMode, onPlace, onLoaded } = useContext(SceneOptions);
  const modelRef = useRef(null);
  const { part } = node;
  const modelScale = partScale(part);
  const displayScale = object ? modelScale : 1;

  const box = useMemo(
    () => (object ? new THREE.Box3().setFromObject(object) : PLACEHOLDER_BOX),
    [object]
  );
  const extent = useMemo(
    () => box.getSize(new THREE.Vector3()).length() * displayScale,
    [box, displayScale]
  );

  useEffect(() => {
    if (!loading) onLoaded();
  }, [object, loading, onLoaded]);

  const sockets = Array.isArray(part.sockets) ? part.sockets : [];
  const filled = new Set(node.children.map((child) => child.item.socketName));
  const markerRadius = Math.max(extent * 0.018, 0.002);
  const selected = selectedKey === node.item.key;

  // In the manager's "place on model" mode a click on the part being edited reports where it landed:
  // the point in the part's own units, turned so the socket's +Y axis points out of the surface.
  const placing = Boolean(placeMode && onPlace && part.id === 'draft' && object);

  const handlers = placing
    ? {
      onClick: (event) => {
        event.stopPropagation();
        const result = placementFromHit(event, modelRef.current);
        if (result) onPlace(result);
      },
      onPointerOver: (event) => {
        event.stopPropagation();
        document.body.style.cursor = 'crosshair';
      },
      onPointerOut: () => {
        document.body.style.cursor = '';
      },
    }
    : onSelect
    ? {
      onClick: (event) => {
        event.stopPropagation();
        onSelect(node.item.key);
      },
      onPointerOver: (event) => {
        event.stopPropagation();
        document.body.style.cursor = 'pointer';
      },
      onPointerOut: () => {
        document.body.style.cursor = '';
      },
    }
    : {};

  return (
    <>
      <group ref={modelRef} scale={displayScale} {...handlers}>
        {object ? <primitive object={object} /> : <PlaceholderBox loading={loading} />}
        {selected && <box3Helper args={[box, '#6366f1']} />}
      </group>

      {showSockets && sockets.map((socket) => (
        <FrameMarker
          key={socket.name}
          position={vec3(socket.position).map((value) => value * modelScale)}
          quaternion={socketQuaternion(socket)}
          radius={markerRadius}
          color={filled.has(socket.name) ? '#22c55e' : '#6366f1'}
          label={`${socket.name} (${socket.type})`}
        />
      ))}

      {showAnchors && part.anchor?.type && (
        <FrameMarker
          position={vec3(part.anchor.position).map((value) => value * modelScale)}
          quaternion={socketQuaternion(part.anchor)}
          radius={markerRadius * 1.3}
          color="#f97316"
          label={`anchor (${part.anchor.type})`}
        />
      )}

      {node.children.map((child) => (
        <ChildSlot key={child.item.key} child={child} parentExtent={extent} />
      ))}
    </>
  );
}

function GltfBody({ node, url }) {
  const { onAnimated } = useContext(SceneOptions);
  const gltf = useGLTF(url);
  // The same model can appear several times (four RAM sticks), so each use needs its own clone.
  const object = useMemo(() => gltf.scene.clone(true), [gltf.scene]);
  const mixer = useMemo(() => new THREE.AnimationMixer(object), [object]);

  useEffect(() => {
    const actions = gltf.animations.map((clip) => {
      const action = mixer.clipAction(clip);
      action.reset();
      action.setLoop(THREE.LoopRepeat, Infinity);
      action.play();
      return action;
    });

    return () => {
      actions.forEach((action) => action.stop());
      mixer.stopAllAction();
      mixer.uncacheRoot(object);
    };
  }, [gltf.animations, mixer, object]);

  useEffect(() => {
    if (gltf.animations.length > 0) onAnimated();
  }, [gltf.animations, onAnimated]);

  useFrame((_, delta) => {
    mixer.update(delta);
  });

  return <Body node={node} object={object} />;
}

class ModelBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.warn('PC part model could not be loaded:', error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function PartNode({ node }) {
  const url = node.part.model_file ? getImageUrl(node.part.model_file) : null;

  return (
    <group position={node.placement.position} quaternion={node.placement.quaternion}>
      {url ? (
        <ModelBoundary key={url} fallback={<Body node={node} object={null} />}>
          <Suspense fallback={<Body node={node} object={null} loading />}>
            <GltfBody node={node} url={url} />
          </Suspense>
        </ModelBoundary>
      ) : (
        <Body node={node} object={null} />
      )}
    </group>
  );
}

function FitCamera({ signature, tick, fitToken }) {
  const bounds = useBounds();

  useEffect(() => {
    const timer = setTimeout(() => {
      bounds.refresh().clip().fit();
    }, 60);
    return () => clearTimeout(timer);
  }, [bounds, signature, tick, fitToken]);

  return null;
}

function Studio() {
  return (
    <>
      <ambientLight intensity={0.5} />
      <directionalLight position={[3, 5, 4]} intensity={1.1} />
      {/* Procedural lighting, so nothing is downloaded for reflections. */}
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={2.2} position={[0, 4, 4]} scale={[10, 4, 1]} />
        <Lightformer form="rect" intensity={1.2} position={[-5, 2, -2]} rotation-y={Math.PI / 2} scale={[6, 3, 1]} />
        <Lightformer form="rect" intensity={1.2} position={[5, 1, 0]} rotation-y={-Math.PI / 2} scale={[6, 3, 1]} />
        <Lightformer form="ring" intensity={0.8} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={6} />
      </Environment>
    </>
  );
}

function SceneContent({ roots, signature, fitToken, autoRotate, onInteract }) {
  const groupRef = useRef(null);
  const [tick, setTick] = useState(0);
  const [floor, setFloor] = useState(null);

  // Called whenever a model finishes loading: re-fit the camera and re-measure the floor.
  const handleLoaded = useCallback(() => {
    const group = groupRef.current;
    if (group) {
      const box = new THREE.Box3().setFromObject(group);
      if (!box.isEmpty()) {
        const size = box.getSize(new THREE.Vector3());
        setFloor({ y: box.min.y, width: Math.max(size.x, size.z), height: size.y });
      }
    }
    setTick((current) => current + 1);
  }, []);

  const baseOptions = useContext(SceneOptions);
  const options = useMemo(
    () => ({ ...baseOptions, onLoaded: handleLoaded }),
    [baseOptions, handleLoaded]
  );

  return (
    <SceneOptions.Provider value={options}>
      <Studio />
      <Bounds fit clip margin={1.3}>
        <FitCamera signature={signature} tick={tick} fitToken={fitToken} />
        <group ref={groupRef}>
          {roots.map((node) => (
            <PartNode key={node.item.key} node={node} />
          ))}
        </group>
      </Bounds>
      {floor && (
        <ContactShadows
          position={[0, floor.y - 0.001, 0]}
          opacity={0.35}
          scale={Math.max(floor.width * 2.2, 0.5)}
          blur={2.4}
          far={Math.max(floor.height, 0.2)}
          resolution={512}
        />
      )}
      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        autoRotate={autoRotate}
        autoRotateSpeed={1.2}
        onStart={onInteract}
      />
    </SceneOptions.Provider>
  );
}

export default function AssemblyScene({
  items,
  explode = 0,
  showSockets = false,
  showAnchors = false,
  showLabels = false,
  autoRotate = false,
  selectedKey = null,
  onSelect = null,
  placeMode = false,
  onPlace = null,
  onInteract,
  fitToken = 0,
}) {
  const roots = useMemo(() => buildTree(items), [items]);
  const [animated, setAnimated] = useState(false);
  const handleAnimated = useCallback(() => setAnimated(true), []);

  // Only structural changes re-fit the camera, so typing a number in the editor
  // does not make the view jump. "Reset view" re-fits on demand.
  const signature = useMemo(
    () => items
      .map((item) => `${item.key}:${item.part.id}:${item.part.model_file}:${item.parentKey}:${item.socketName}`)
      .join('|'),
    [items]
  );

  const options = useMemo(
    () => ({
      explode, showSockets, showAnchors, showLabels, selectedKey, onSelect,
      placeMode, onPlace, onLoaded: () => {}, onAnimated: handleAnimated,
    }),
    [explode, showSockets, showAnchors, showLabels, selectedKey, onSelect, placeMode, onPlace, handleAnimated]
  );

  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [1.2, 0.9, 1.6], fov: 40, near: 0.01, far: 1000 }}
      // Render continuously only while something moves (an animated model or auto-rotate);
      // otherwise draw on demand so an idle scene costs no GPU or battery.
      frameloop={autoRotate || animated ? 'always' : 'demand'}
      onPointerMissed={onSelect ? () => onSelect(null) : undefined}
    >
      <SceneOptions.Provider value={options}>
        <SceneContent
          roots={roots}
          signature={signature}
          fitToken={fitToken}
          autoRotate={autoRotate}
          onInteract={onInteract}
        />
      </SceneOptions.Provider>
    </Canvas>
  );
}
