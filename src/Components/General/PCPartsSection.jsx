"use client";

import React, { useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { getImageUrl } from '../../config/api';
import localImageLoader, { isRemoteImageSource } from '../../config/ImageLoader';
import { useCart } from '../../Context/CartContext';
import SceneViewer from '../PCParts/SceneViewer';
import usePcPartsData from '../PCParts/usePcPartsData';
import { PART_TYPE_LABELS, formatKes } from '../PCParts/constants';
import { itemDepth, normalizeApiItems, singlePartItems } from '../PCParts/items';
import {
  bundleParts,
  bundleProblems,
  getAvailability,
  scrollToElement,
  toCartItem,
} from '../PCParts/purchase';

const VIEWER_SIZE = 'min-h-[320px] md:min-h-[480px]';

const PartImage = ({ src, alt = '', sizes, className = 'object-contain p-2' }) => {
  const imageUrl = getImageUrl(src);
  return (
    <Image
      loader={localImageLoader}
      src={imageUrl}
      alt={alt}
      fill
      sizes={sizes}
      unoptimized={isRemoteImageSource(imageUrl)}
      className={className}
    />
  );
};

const EmptyViewer = ({ title, text }) => (
  <div
    className={`flex items-center justify-center rounded-3xl border border-dashed border-border bg-(--surface) px-6 text-center ${VIEWER_SIZE}`}
    role="status"
  >
    <div>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="mx-auto mb-3 h-10 w-10 text-indigo-600"
        aria-hidden="true"
      >
        <path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3Z" />
        <path d="m4 7.5 8 4.5 8-4.5M12 12v9" />
      </svg>
      <h3 className="text-lg font-bold text-foreground">{title}</h3>
      <p className="mt-2 max-w-sm text-sm text-(--muted)">{text}</p>
    </div>
  </div>
);

const StockNote = ({ availability }) => (
  <span
    className={`text-xs font-semibold ${
      availability.state === 'in' ? 'text-green-600' : availability.state === 'low' ? 'text-amber-600' : 'text-(--muted)'
    }`}
  >
    {availability.label}
  </span>
);

const cartButtonClass = (enabled) => `block w-full rounded-xl border py-2 text-center text-[11px] font-bold tracking-wide transition-all active:scale-98 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 md:text-xs ${
  enabled
    ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm shadow-indigo-200 hover:border-indigo-700 hover:bg-indigo-700 dark:border-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400'
    : 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400 dark:border-(--border) dark:bg-zinc-900/50 dark:text-zinc-600'
}`;

const viewButtonClass = 'block w-full rounded-xl border border-indigo-200 bg-(--surface) py-2 text-center text-[11px] font-bold tracking-wide text-indigo-600 transition-all hover:border-indigo-400 hover:bg-indigo-50 active:scale-98 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 dark:hover:bg-indigo-950/40 md:text-xs';

// Quantity, Add to cart and Buy now for one part. Re-mounted per part so quantity resets.
const PartPurchase = ({ part }) => {
  const cart = useCart();
  const router = useRouter();
  const [quantity, setQuantity] = useState(1);
  const availability = getAvailability(part);

  if (!cart) return null;
  const { addToCart, setIsPopupOpen } = cart;
  const maxQuantity = Math.max(availability.stock, 1);

  const add = () => addToCart(toCartItem(part, quantity));
  const buyNow = () => {
    addToCart(toCartItem(part, quantity));
    setIsPopupOpen(false);
    router.push('/checkout');
  };

  return (
    <div className="mt-5 border-t border-border pt-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <StockNote availability={availability} />
        {availability.canBuy && (
          <div className="flex items-center rounded-xl border border-border bg-(--surface-alt) p-0.5">
            <button
              type="button"
              aria-label="Decrease quantity"
              onClick={() => setQuantity((current) => Math.max(1, current - 1))}
              className="flex h-8 w-8 items-center justify-center rounded-lg font-bold text-foreground hover:bg-(--surface) focus-visible:outline-2 focus-visible:outline-indigo-500"
            >
              -
            </button>
            <span className="w-8 text-center text-sm font-black text-foreground" aria-live="polite">{quantity}</span>
            <button
              type="button"
              aria-label="Increase quantity"
              onClick={() => setQuantity((current) => Math.min(maxQuantity, current + 1))}
              disabled={quantity >= maxQuantity}
              className="flex h-8 w-8 items-center justify-center rounded-lg font-bold text-foreground hover:bg-(--surface) disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-indigo-500"
            >
              +
            </button>
          </div>
        )}
      </div>

      {availability.canBuy && (
        <p className="mb-3 text-sm font-black text-foreground">
          Total {formatKes(Number(part.price) * quantity)}
        </p>
      )}

      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={add} disabled={!availability.canBuy} className={cartButtonClass(availability.canBuy)}>
          {availability.state === 'soldout' ? 'Sold out' : 'Add to cart'}
        </button>
        <button type="button" onClick={buyNow} disabled={!availability.canBuy} className={cartButtonClass(availability.canBuy)}>
          Buy now
        </button>
      </div>
    </div>
  );
};

const ModeTabs = ({ mode, onChange }) => (
  <div className="mb-5 inline-flex rounded-full bg-(--surface-alt) p-1" role="tablist" aria-label="Showcase view">
    {[
      { value: 'setups', label: 'Full setups' },
      { value: 'parts', label: 'Single parts' },
    ].map((tab) => (
      <button
        key={tab.value}
        type="button"
        role="tab"
        aria-selected={mode === tab.value}
        onClick={() => onChange(tab.value)}
        className={`rounded-full px-4 py-2 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 ${
          mode === tab.value ? 'bg-(--surface) text-indigo-600 shadow-sm' : 'text-(--muted) hover:text-foreground'
        }`}
      >
        {tab.label}
      </button>
    ))}
  </div>
);

const SetupsView = ({ setups }) => {
  const cart = useCart();
  const [chosenId, setChosenId] = useState(null);
  const [selectedKey, setSelectedKey] = useState(null);
  const gridRef = useRef(null);

  const setup = setups.find((entry) => entry.id === chosenId) || null;
  const items = useMemo(() => (setup ? normalizeApiItems(setup.items) : []), [setup]);
  const selectedItem = items.find((item) => item.key === selectedKey) || null;
  const bundle = useMemo(() => bundleParts(items), [items]);
  const problems = useMemo(() => bundleProblems(bundle), [bundle]);

  const viewSetup = (id) => {
    if (id !== chosenId) {
      setChosenId(id);
      setSelectedKey(null);
    }
    scrollToElement(gridRef.current);
  };

  const addAll = () => {
    bundle.forEach(({ part, quantity }) => cart.addToCart(toCartItem(part, quantity)));
  };

  return (
    <>
      <div ref={gridRef} className="grid scroll-mt-20 gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(260px,0.8fr)]">
        {setup ? (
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
          <EmptyViewer
            title="Choose a setup to preview"
            text="Select a complete setup below to see how its parts fit together in 3D."
          />
        )}

        <aside className="flex flex-col rounded-3xl border border-border bg-(--surface) p-5 md:p-7">
          {setup ? (
            <>
              <h3 className="text-2xl font-black text-foreground">{setup.name}</h3>
              <p className="mt-2 text-xl font-black text-indigo-600">{formatKes(setup.total_price)}</p>
              {setup.description && (
                <p className="mt-3 text-sm leading-6 text-(--muted)">{setup.description}</p>
              )}

              <h4 className="mt-5 text-sm font-bold text-foreground">Parts in this setup</h4>
              <ul className="mt-2 max-h-72 space-y-1 overflow-y-auto">
                {items.map((item) => (
                  <li key={item.key}>
                    <button
                      type="button"
                      aria-pressed={item.key === selectedKey}
                      onClick={() => setSelectedKey(item.key === selectedKey ? null : item.key)}
                      style={{ paddingLeft: `${0.5 + itemDepth(items, item.key) * 0.9}rem` }}
                      className={`flex w-full items-baseline justify-between gap-3 rounded-lg py-1.5 pr-2 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-indigo-500 ${
                        item.key === selectedKey
                          ? 'bg-indigo-50 font-bold text-indigo-700'
                          : 'text-foreground hover:bg-(--surface-alt)'
                      }`}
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
                      disabled={!getAvailability(selectedItem.part).canBuy}
                      onClick={() => cart.addToCart(toCartItem(selectedItem.part, 1))}
                      className={`mt-3 ${cartButtonClass(getAvailability(selectedItem.part).canBuy)}`}
                    >
                      {getAvailability(selectedItem.part).canBuy ? 'Add this part to cart' : getAvailability(selectedItem.part).label}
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
                  <button type="button" onClick={addAll} disabled={problems.length > 0} className={cartButtonClass(problems.length === 0)}>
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
        </aside>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {setups.map((entry) => {
          const cover = entry.items.find((item) => ['monitor', 'case'].includes(item.part.part_type)) || entry.items[0];
          const isSelected = setup?.id === entry.id;
          return (
            <div
              key={entry.id}
              className={`flex flex-col overflow-hidden rounded-2xl border bg-(--surface) p-3 transition-all ${
                isSelected ? 'border-indigo-500 ring-2 ring-indigo-500/30' : 'border-border hover:border-indigo-300'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="relative h-16 w-20 shrink-0 overflow-hidden rounded-xl bg-(--surface-alt)">
                  <PartImage src={cover?.part.image} sizes="80px" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold text-foreground">{entry.name}</span>
                  <span className="mt-0.5 block text-xs text-(--muted)">{entry.items.length} parts</span>
                  <span className="mt-0.5 block text-sm font-black text-indigo-600">{formatKes(entry.total_price)}</span>
                </span>
              </div>
              <button
                type="button"
                onClick={() => viewSetup(entry.id)}
                aria-pressed={isSelected}
                className={`mt-3 ${viewButtonClass}`}
              >
                View in 3D
              </button>
            </div>
          );
        })}
      </div>
    </>
  );
};

const PartsView = ({ parts }) => {
  const cart = useCart();
  const [chosenId, setChosenId] = useState(null);
  const [typeFilter, setTypeFilter] = useState('all');
  const gridRef = useRef(null);

  const typesPresent = useMemo(
    () => [...new Set(parts.map((entry) => entry.part_type).filter(Boolean))],
    [parts]
  );
  const visibleParts = typeFilter === 'all' ? parts : parts.filter((entry) => entry.part_type === typeFilter);

  const part = visibleParts.find((entry) => entry.id === chosenId) || null;
  const items = useMemo(() => singlePartItems(part), [part]);

  const viewPart = (id) => {
    setChosenId(id);
    scrollToElement(gridRef.current);
  };

  return (
    <>
      <div ref={gridRef} className="grid scroll-mt-20 gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(240px,0.8fr)]">
        {part ? (
          <SceneViewer
            key={part.id}
            items={items}
            label={part.name}
            fallbackImage={part.image}
            className={VIEWER_SIZE}
          />
        ) : (
          <EmptyViewer
            title="Choose a product to preview"
            text="Select a PC part below to explore its 3D model."
          />
        )}

        <aside className="flex flex-col justify-center rounded-3xl border border-border bg-(--surface) p-5 md:p-7">
          {part ? (
            <>
              <p className="text-sm font-bold text-indigo-600">
                {PART_TYPE_LABELS[part.part_type] || part.category || 'PC component'}
              </p>
              <h3 className="mt-2 text-2xl font-black text-foreground">{part.name}</h3>
              <p className="mt-3 text-xl font-black text-indigo-600">{formatKes(part.price)}</p>
              {part.description && (
                <p className="mt-3 text-sm leading-6 text-(--muted)">{part.description}</p>
              )}
              <PartPurchase key={part.id} part={part} />
              <p className="mt-5 text-xs font-semibold text-(--muted)">
                Drag to rotate, scroll or pinch to zoom.
              </p>
            </>
          ) : (
            <p className="text-sm leading-6 text-(--muted)">
              Browse the products below. Choose any PC part to see its details and interactive 3D view.
            </p>
          )}
        </aside>
      </div>

      {typesPresent.length > 1 && (
        <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Filter parts by type">
          {['all', ...typesPresent].map((type) => (
            <button
              key={type}
              type="button"
              aria-pressed={typeFilter === type}
              onClick={() => setTypeFilter(type)}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 ${
                typeFilter === type
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                  : 'border-border bg-(--surface) text-foreground hover:border-indigo-300'
              }`}
            >
              {type === 'all' ? 'All parts' : PART_TYPE_LABELS[type] || type}
            </button>
          ))}
        </div>
      )}

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {visibleParts.map((entry) => {
          const isSelected = part?.id === entry.id;
          const availability = getAvailability(entry);
          return (
            <div
              key={entry.id}
              className={`group flex flex-col overflow-hidden rounded-2xl border bg-(--surface) transition-all duration-300 ${
                isSelected ? 'border-indigo-500 ring-2 ring-indigo-500/30' : 'border-border hover:border-indigo-300'
              }`}
            >
              <button
                type="button"
                onClick={() => viewPart(entry.id)}
                aria-label={`View ${entry.name} in 3D`}
                className="relative block aspect-[4/3] w-full bg-(--surface-alt) focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-indigo-500"
              >
                <PartImage src={entry.image} sizes="(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 22vw" />
                {(availability.state === 'soldout') && (
                  <span className="absolute inset-0 z-10 flex items-center justify-center bg-slate-900/45 backdrop-blur-[1px] dark:bg-black/60">
                    <span className="rounded-md border border-white/20 bg-slate-900/80 px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-widest text-white">
                      Sold out
                    </span>
                  </span>
                )}
              </button>

              <div className="space-y-1 p-3">
                <span className="block truncate text-sm font-bold text-foreground">{entry.name}</span>
                <span className="block text-sm font-black text-indigo-600">{formatKes(entry.price)}</span>
                {(entry.part_type || entry.category) && (
                  <span className="block truncate text-xs text-(--muted)">
                    {PART_TYPE_LABELS[entry.part_type] || entry.category}
                  </span>
                )}
              </div>

              <div className="mt-auto grid gap-2 p-3 pt-0">
                <button type="button" onClick={() => viewPart(entry.id)} aria-pressed={isSelected} className={viewButtonClass}>
                  View in 3D
                </button>
                {cart && (
                  <button
                    type="button"
                    disabled={!availability.canBuy}
                    onClick={() => cart.addToCart(toCartItem(entry, 1))}
                    className={cartButtonClass(availability.canBuy)}
                  >
                    {availability.canBuy ? 'Add to cart' : availability.state === 'soldout' ? 'Sold out' : 'Unavailable'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
};

const PCPartsSection = () => {
  const { status, parts, setups, error, retry } = usePcPartsData();
  const [chosenMode, setChosenMode] = useState(null);

  const hasSetups = setups.length > 0;
  const hasParts = parts.length > 0;
  const mode = chosenMode === 'parts' && hasParts
    ? 'parts'
    : chosenMode === 'setups' && hasSetups
      ? 'setups'
      : hasParts ? 'parts' : 'setups';

  return (
    <section className="w-full border-y border-border bg-background py-8 md:py-12">
      <div className="mx-auto max-w-7xl px-4 md:px-8">
        <div className="mb-5">
          <p className="text-xs font-black uppercase tracking-[0.2em] text-indigo-600">Interactive 3D showcase</p>
          <h2 className="mt-1 text-2xl font-black tracking-tight text-foreground md:text-3xl">
            Explore PC parts
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-(--muted)">
            See how parts fit together in complete setups, or look at a single part up close.
            Drag to rotate and pinch or scroll to zoom.
          </p>
        </div>

        {status === 'loading' ? (
          <div className="flex min-h-[320px] items-center justify-center rounded-3xl border border-border bg-(--surface)">
            <div className="text-center" role="status" aria-live="polite">
              <div className="mx-auto mb-3 h-7 w-7 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
              <p className="text-sm font-semibold text-(--muted)">Loading PC parts...</p>
            </div>
          </div>
        ) : status === 'error' ? (
          <div className="rounded-3xl border border-red-200 bg-red-50 p-6 text-sm text-red-700" role="alert">
            <p>{error}</p>
            <button type="button" onClick={retry} className="mt-3 font-bold underline">
              Try again
            </button>
          </div>
        ) : !hasParts && !hasSetups ? (
          <div className="flex min-h-[320px] items-center justify-center rounded-3xl border border-dashed border-border bg-(--surface) px-6 text-center">
            <div>
              <h3 className="text-lg font-bold text-foreground">No PC parts yet</h3>
              <p className="mt-2 max-w-md text-sm text-(--muted)">
                PC parts and setups added from the manager dashboard will appear here with their 3D models.
              </p>
            </div>
          </div>
        ) : (
          <>
            {hasSetups && hasParts && <ModeTabs mode={mode} onChange={setChosenMode} />}
            {mode === 'setups' ? <SetupsView setups={setups} /> : <PartsView parts={parts} />}
          </>
        )}
      </div>
    </section>
  );
};

export default PCPartsSection;
