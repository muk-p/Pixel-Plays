"use client";

import React, { Component, useState } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { getImageUrl } from '../../config/api';
import localImageLoader, { isRemoteImageSource } from '../../config/ImageLoader';
import { getSockets } from './items';

function ViewerStatus({ text }) {
  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-(--surface)/90" role="status" aria-live="polite">
      <div className="text-center">
        <div className="mx-auto mb-3 h-7 w-7 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
        <p className="text-sm font-semibold text-(--muted)">{text}</p>
      </div>
    </div>
  );
}

// three.js only downloads when a viewer is shown.
const AssemblyScene = dynamic(() => import('./AssemblyScene'), {
  ssr: false,
  loading: () => <ViewerStatus text="Preparing 3D viewer..." />,
});

function ImageFallback({ image, label }) {
  const src = getImageUrl(image);
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center bg-(--surface) p-5 text-center">
      {image && (
        <div className="relative mb-4 h-48 w-full max-w-sm overflow-hidden rounded-2xl bg-(--surface-alt)">
          <Image
            loader={localImageLoader}
            src={src}
            alt={label || ''}
            fill
            sizes="(max-width: 768px) 90vw, 36vw"
            unoptimized={isRemoteImageSource(src)}
            className="object-contain"
          />
        </div>
      )}
      {label && <p className="font-bold text-foreground">{label}</p>}
      <p className="mt-1 text-sm text-(--muted)">
        The 3D view is not available on this device{image ? ', so here is the product image instead' : ''}.
      </p>
    </div>
  );
}

class SceneBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error('3D scene failed:', error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

const prefersReducedMotion = () => (
  typeof window !== 'undefined'
  && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
);

function ToolbarButton({ pressed, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 ${
        pressed
          ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
          : 'border-border bg-(--surface) text-foreground hover:border-indigo-300'
      }`}
    >
      {children}
    </button>
  );
}

/**
 * Shows a list of scene items (see items.js) in 3D, with explode / socket / reset controls.
 * `items` must be memoised by the caller, because a new array rebuilds the scene.
 */
export default function SceneViewer({
  items,
  label,
  fallbackImage,
  selectedKey = null,
  onSelect = null,
  showAnchors = false,
  showLabels = false,
  placeMode = false,
  onPlace = null,
  defaultAutoRotate = true,
  defaultShowSockets = false,
  className = '',
}) {
  const [explode, setExplode] = useState(0);
  const [showSockets, setShowSockets] = useState(defaultShowSockets);
  const [autoRotate, setAutoRotate] = useState(() => defaultAutoRotate && !prefersReducedMotion());
  const [fitToken, setFitToken] = useState(0);

  const hasChildren = items.some((item) => item.parentKey);
  const hasSockets = items.some((item) => getSockets(item.part).length > 0);

  return (
    <div className={`relative overflow-hidden rounded-3xl border border-border bg-(--surface) shadow-sm ${className}`}>
      <SceneBoundary fallback={<ImageFallback image={fallbackImage} label={label} />}>
        <div className="absolute inset-0" role="img" aria-label={label ? `${label} 3D model` : '3D model'}>
          <AssemblyScene
            items={items}
            explode={explode}
            showSockets={showSockets}
            showAnchors={showAnchors}
            showLabels={showLabels}
            placeMode={placeMode}
            onPlace={onPlace}
            autoRotate={autoRotate}
            selectedKey={selectedKey}
            onSelect={onSelect}
            onInteract={() => setAutoRotate(false)}
            fitToken={fitToken}
          />
        </div>

        <div className="pointer-events-none absolute inset-x-3 bottom-3 flex">
          <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-(--surface)/90 px-3 py-2 shadow-sm backdrop-blur">
            {hasChildren && (
              <label className="flex items-center gap-2 text-xs font-semibold text-foreground">
                Explode
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={explode}
                  onChange={(event) => setExplode(Number(event.target.value))}
                  className="w-24 accent-indigo-600 sm:w-32"
                />
              </label>
            )}
            {hasSockets && (
              <ToolbarButton pressed={showSockets} onClick={() => setShowSockets((current) => !current)}>
                Sockets
              </ToolbarButton>
            )}
            <ToolbarButton pressed={autoRotate} onClick={() => setAutoRotate((current) => !current)}>
              Auto-rotate
            </ToolbarButton>
            <ToolbarButton pressed={false} onClick={() => setFitToken((current) => current + 1)}>
              Reset view
            </ToolbarButton>
          </div>
        </div>
      </SceneBoundary>
    </div>
  );
}
