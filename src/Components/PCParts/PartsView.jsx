"use client";

import React, { useMemo, useRef, useState } from 'react';
import EmptyViewer from './EmptyViewer';
import PartCard, { AddToCartButton } from './PartCard';
import PartPurchase from './PartPurchase';
import SceneViewer from './SceneViewer';
import ShowcaseLayout from './ShowcaseLayout';
import TypeFilter from './TypeFilter';
import { PART_TYPE_LABELS, formatKes } from './constants';
import { singlePartItems } from './items';
import { scrollToElement } from './purchase';
import { VIEWER_SIZE, viewButtonClass } from './ui';

export default function PartsView({ parts }) {
  const [chosenId, setChosenId] = useState(null);
  const [typeFilter, setTypeFilter] = useState('all');
  const viewerRef = useRef(null);

  const visibleParts = typeFilter === 'all' ? parts : parts.filter((entry) => entry.part_type === typeFilter);
  const part = visibleParts.find((entry) => entry.id === chosenId) || null;
  const items = useMemo(() => singlePartItems(part), [part]);

  const viewPart = (id) => {
    setChosenId(id);
    scrollToElement(viewerRef.current);
  };

  return (
    <>
      <ShowcaseLayout
        innerRef={viewerRef}
        asideClassName="justify-center"
        viewer={part ? (
          <SceneViewer key={part.id} items={items} label={part.name} fallbackImage={part.image} className={VIEWER_SIZE} />
        ) : (
          <EmptyViewer title="Choose a product to preview" text="Select a PC part below to explore its 3D model." />
        )}
        aside={part ? (
          <>
            <p className="text-sm font-bold text-indigo-600">
              {PART_TYPE_LABELS[part.part_type] || part.category || 'PC component'}
            </p>
            <h3 className="mt-2 text-2xl font-black text-foreground">{part.name}</h3>
            <p className="mt-3 text-xl font-black text-indigo-600">{formatKes(part.price)}</p>
            {part.description && <p className="mt-3 text-sm leading-6 text-(--muted)">{part.description}</p>}
            <PartPurchase key={part.id} part={part} />
            <p className="mt-5 text-xs font-semibold text-(--muted)">Drag to rotate, scroll or pinch to zoom.</p>
          </>
        ) : (
          <p className="text-sm leading-6 text-(--muted)">
            Browse the products below. Choose any PC part to see its details and interactive 3D view.
          </p>
        )}
      />

      <div className="mt-6">
        <TypeFilter parts={parts} value={typeFilter} onChange={setTypeFilter} />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {visibleParts.map((entry) => (
          <PartCard key={entry.id} part={entry} selected={part?.id === entry.id} onImageClick={() => viewPart(entry.id)}>
            <button
              type="button"
              onClick={() => viewPart(entry.id)}
              aria-pressed={part?.id === entry.id}
              className={viewButtonClass}
            >
              View in 3D
            </button>
            <AddToCartButton part={entry} />
          </PartCard>
        ))}
      </div>
    </>
  );
}
