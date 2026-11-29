"use client";

import React, { useMemo, useRef, useState } from 'react';
import { useCart } from '../../Context/CartContext';
import EmptyViewer from './EmptyViewer';
import SceneViewer from './SceneViewer';
import SetupCard from './SetupCard';
import ShowcaseLayout from './ShowcaseLayout';
import { PART_TYPE_LABELS, formatKes } from './constants';
import { itemDepth, normalizeApiItems } from './items';
import { bundleParts, bundleProblems, getAvailability, scrollToElement, toCartItem } from './purchase';
import { VIEWER_SIZE, cartButtonClass, listRowClass } from './ui';

export default function SetupsView({ setups }) {
  const cart = useCart();
  const [chosenId, setChosenId] = useState(null);
  const [selectedKey, setSelectedKey] = useState(null);
  const viewerRef = useRef(null);

  const setup = setups.find((entry) => entry.id === chosenId) || null;
  const items = useMemo(() => (setup ? normalizeApiItems(setup.items) : []), [setup]);
  const selectedItem = items.find((item) => item.key === selectedKey) || null;
  const bundle = useMemo(() => bundleParts(items), [items]);
  const problems = useMemo(() => bundleProblems(bundle), [bundle]);
  const selectedAvailability = selectedItem ? getAvailability(selectedItem.part) : null;

  const viewSetup = (id) => {
    if (id !== chosenId) {
      setChosenId(id);
      setSelectedKey(null);
    }
    scrollToElement(viewerRef.current);
  };

  return (
    <>
      <ShowcaseLayout
        innerRef={viewerRef}
        viewer={setup ? (
          <SceneViewer
            key={setup.id}
            items={items}
            label={setup.name}
            fallbackImage={items[0]?.part.image}
            selectedKey={selectedKey}
            onSelect={setSelectedKey}
            className={VIEWER_SIZE}
          />
        ) : (
          <EmptyViewer title="Choose a setup to preview" text="Select a complete setup below to see how its parts fit together in 3D." />
        )}
        aside={setup ? (
          <>
            <h3 className="text-2xl font-black text-foreground">{setup.name}</h3>
            <p className="mt-2 text-xl font-black text-indigo-600">{formatKes(setup.total_price)}</p>
            {setup.description && <p className="mt-3 text-sm leading-6 text-(--muted)">{setup.description}</p>}

            <h4 className="mt-5 text-sm font-bold text-foreground">Parts in this setup</h4>
            <ul className="mt-2 max-h-72 space-y-1 overflow-y-auto">
              {items.map((item) => (
                <li key={item.key}>
                  <button
                    type="button"
                    aria-pressed={item.key === selectedKey}
                    onClick={() => setSelectedKey(item.key === selectedKey ? null : item.key)}
                    style={{ paddingLeft: `${0.5 + itemDepth(items, item.key) * 0.9}rem` }}
                    className={listRowClass(item.key === selectedKey)}
                  >
                    <span className="truncate">{item.part.name}</span>
                    <span className="shrink-0 text-xs text-(--muted)">{formatKes(item.part.price)}</span>
                  </button>
                </li>
              ))}
            </ul>

            {selectedItem ? (
              <div className="mt-4 rounded-2xl bg-(--surface-alt) p-4">
                <p className="text-sm font-bold text-foreground">{selectedItem.part.name}</p>
                <p className="mt-0.5 text-xs text-(--muted)">
                  {PART_TYPE_LABELS[selectedItem.part.part_type] || selectedItem.part.category || 'PC component'}
                </p>
                {selectedItem.part.description && (
                  <p className="mt-2 text-sm leading-6 text-(--muted)">{selectedItem.part.description}</p>
                )}
                {cart && (
                  <button
                    type="button"
                    disabled={!selectedAvailability.canBuy}
                    onClick={() => cart.addToCart(toCartItem(selectedItem.part, 1))}
                    className={`mt-3 ${cartButtonClass(selectedAvailability.canBuy)}`}
                  >
                    {selectedAvailability.canBuy ? 'Add this part to cart' : selectedAvailability.label}
                  </button>
                )}
              </div>
            ) : (
              <p className="mt-4 text-xs font-semibold text-(--muted)">
                Select a part in the scene or the list to see its details. Use Explode to look inside.
              </p>
            )}

            {cart && (
              <div className="mt-5 border-t border-border pt-5">
                <button
                  type="button"
                  onClick={() => bundle.forEach(({ part, quantity }) => cart.addToCart(toCartItem(part, quantity)))}
                  disabled={problems.length > 0}
                  className={cartButtonClass(problems.length === 0)}
                >
                  Add all parts to cart
                </button>
                {problems.length > 0 && (
                  <ul className="mt-2 space-y-0.5 text-xs text-(--muted)">
                    {problems.map((problem) => <li key={problem}>{problem}</li>)}
                  </ul>
                )}
              </div>
            )}
          </>
        ) : (
          <p className="text-sm leading-6 text-(--muted)">
            Browse the setups below. Choose one to see its parts, total price and interactive 3D view.
          </p>
        )}
      />

      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {setups.map((entry) => (
          <SetupCard key={entry.id} setup={entry} selected={setup?.id === entry.id} onView={viewSetup} />
        ))}
      </div>
    </>
  );
}
