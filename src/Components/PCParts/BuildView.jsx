"use client";

import React, { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useCart } from '../../Context/CartContext';
import EmptyViewer from './EmptyViewer';
import PartCard from './PartCard';
import SceneViewer from './SceneViewer';
import ShowcaseLayout from './ShowcaseLayout';
import TypeFilter from './TypeFilter';
import { autoAssemble } from './autoAssemble';
import { PART_TYPE_LABELS, formatKes } from './constants';
import { itemDepth } from './items';
import { bundleParts, bundleProblems, getAvailability, scrollToElement, toCartItem } from './purchase';
import { VIEWER_SIZE, cartButtonClass, listRowClass } from './ui';

const selectClass = 'w-full rounded-lg border border-border bg-(--surface) p-2 text-sm text-foreground outline-none focus:border-indigo-500 disabled:opacity-60';

/**
 * "Build your own": pick two or more parts and watch them snap together. Nothing is saved on the
 * server. `picks` and `setPicks` come from the section so a build survives switching tabs. The picks
 * become a normal cart on "Add build to cart", where prices and stock are checked again, exactly as for
 * any other order.
 */
export default function BuildView({ parts, picks, setPicks }) {
  const cart = useCart();
  const router = useRouter();
  const [selectedKey, setSelectedKey] = useState(null);
  const [typeFilter, setTypeFilter] = useState('all');
  const [message, setMessage] = useState('');
  const viewerRef = useRef(null);

  const assembly = useMemo(() => autoAssemble(picks, parts), [picks, parts]);
  const bundle = useMemo(() => bundleParts(picks), [picks]);
  const stockProblems = useMemo(() => bundleProblems(bundle), [bundle]);
  const total = picks.reduce((sum, pick) => sum + Number(pick.part.price || 0), 0);
  const doesNotFit = assembly.unplaced.length > 0;
  const canBuyBuild = Boolean(cart) && picks.length > 0 && !doesNotFit && stockProblems.length === 0;

  const countOf = (part) => picks.filter((pick) => pick.part.id === part.id).length;
  const canAdd = (part) => {
    const availability = getAvailability(part);
    return availability.canBuy && countOf(part) < availability.stock;
  };

  const addPick = (part, target = null) => {
    if (!canAdd(part)) return;
    // Unique even if the customer leaves this tab and comes back (the picks live in the section).
    const uid = `b${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
    const pick = { uid, part, ...(target ? { target } : {}) };
    setPicks((current) => [...current, pick]);
    setMessage('');
  };

  const removePick = (uid) => {
    setPicks((current) => current.filter((pick) => pick.uid !== uid));
    setSelectedKey((current) => (current === uid ? null : current));
    setMessage('');
  };

  const clearBuild = () => {
    setPicks([]);
    setSelectedKey(null);
    setMessage('');
  };

  const addBuildToCart = () => {
    bundle.forEach(({ part, quantity }) => cart.addToCart(toCartItem(part, quantity)));
    return bundle.reduce((sum, entry) => sum + entry.quantity, 0);
  };

  const visibleParts = typeFilter === 'all' ? parts : parts.filter((entry) => entry.part_type === typeFilter);

  // Free sockets on the build, with the in-stock parts that fit each (the customer can pick the slot).
  const slots = assembly.openSockets
    .map((slot) => ({ ...slot, choices: slot.candidates.filter(canAdd) }))
    .filter((slot) => slot.choices.length > 0);

  return (
    <>
      <ShowcaseLayout
        innerRef={viewerRef}
        viewer={assembly.items.length > 0 ? (
          <SceneViewer
            items={assembly.items}
            label="Your build"
            fallbackImage={assembly.items[0].part.image}
            selectedKey={selectedKey}
            onSelect={setSelectedKey}
            defaultAutoRotate={false}
            className={VIEWER_SIZE}
          />
        ) : (
          <EmptyViewer title="Build your own PC" text="Add two or more parts from the list below. They snap together automatically." />
        )}
        aside={picks.length === 0 ? (
          <>
            <h3 className="text-2xl font-black text-foreground">Your build</h3>
            <p className="mt-3 text-sm leading-6 text-(--muted)">
              Pick two or more parts below. Each one snaps into a compatible slot on the others, so you can see
              how they fit together before you buy. You choose the slot if you prefer.
            </p>
          </>
        ) : (
          <>
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="text-2xl font-black text-foreground">Your build</h3>
              <span className="text-sm text-(--muted)">{picks.length} part{picks.length === 1 ? '' : 's'}</span>
            </div>
            <p className="mt-2 text-xl font-black text-indigo-600">{formatKes(total)}</p>

            {picks.length === 1 && (
              <p className="mt-3 text-sm text-(--muted)">Add at least one more part to see how they fit together.</p>
            )}

            <ul className="mt-4 max-h-72 space-y-1 overflow-y-auto">
              {assembly.items.map((item) => (
                <li key={item.key} className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-pressed={item.key === selectedKey}
                    onClick={() => setSelectedKey(item.key === selectedKey ? null : item.key)}
                    style={{ paddingLeft: `${0.5 + itemDepth(assembly.items, item.key) * 0.9}rem` }}
                    className={listRowClass(item.key === selectedKey)}
                  >
                    <span className="truncate">
                      {item.part.name}
                      {item.socketName && <span className="ml-1 text-xs font-normal text-(--muted)">in {item.socketName}</span>}
                    </span>
                    <span className="shrink-0 text-xs text-(--muted)">{formatKes(item.part.price)}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => removePick(item.key)}
                    aria-label={`Remove ${item.part.name} from the build`}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-lg leading-none text-(--muted) hover:bg-(--surface-alt) hover:text-red-600 focus-visible:outline-2 focus-visible:outline-indigo-500"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>

            {doesNotFit && (
              <div className="mt-4 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-200" role="alert">
                <p className="font-bold">Does not fit yet</p>
                <ul className="mt-1 space-y-2">
                  {assembly.unplaced.map(({ pick, reason, suggestions }) => (
                    <li key={pick.uid}>
                      <span className="font-semibold">{pick.part.name}</span> {reason}.
                      {suggestions.length > 0 && (
                        <span className="block text-xs">Try adding: {suggestions.map((part) => part.name).join(', ')}.</span>
                      )}
                      <button type="button" onClick={() => removePick(pick.uid)} className="mt-0.5 text-xs font-bold underline">
                        Remove it
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {stockProblems.length > 0 && (
              <ul className="mt-3 space-y-0.5 text-xs text-(--muted)">
                {stockProblems.map((problem) => <li key={problem}>{problem}</li>)}
              </ul>
            )}

            {cart && (
              <div className="mt-5 grid gap-2 border-t border-border pt-5">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!canBuyBuild}
                    onClick={() => setMessage(`Added ${addBuildToCart()} items to your cart.`)}
                    className={cartButtonClass(canBuyBuild)}
                  >
                    Add build to cart
                  </button>
                  <button
                    type="button"
                    disabled={!canBuyBuild}
                    onClick={() => {
                      addBuildToCart();
                      cart.setIsPopupOpen(false);
                      router.push('/checkout');
                    }}
                    className={cartButtonClass(canBuyBuild)}
                  >
                    Buy now
                  </button>
                </div>
                <button type="button" onClick={clearBuild} className="text-xs font-bold text-(--muted) underline hover:text-foreground">
                  Clear build
                </button>
                <p aria-live="polite" className="min-h-4 text-xs font-semibold text-green-600">{message}</p>
              </div>
            )}
          </>
        )}
      />

      {slots.length > 0 && (
        <section className="mt-6 rounded-3xl border border-border bg-(--surface) p-5 md:p-6" aria-labelledby="open-slots-title">
          <h3 id="open-slots-title" className="text-base font-black text-foreground">Open slots</h3>
          <p className="mt-1 text-sm text-(--muted)">Choose exactly where a part goes. Only parts that fit each slot are listed.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {slots.map((slot) => {
              const id = `slot-${slot.hostUid}-${slot.socket.name}`;
              return (
                <div key={id}>
                  <label htmlFor={id} className="mb-1 block text-xs font-semibold text-(--muted)">
                    {slot.hostName} · {slot.socket.name}
                  </label>
                  <select
                    id={id}
                    value=""
                    onChange={(event) => {
                      const chosen = slot.choices.find((part) => String(part.id) === event.target.value);
                      if (chosen) addPick(chosen, { parentUid: slot.hostUid, socketName: slot.socket.name });
                    }}
                    className={selectClass}
                  >
                    <option value="">Add a part...</option>
                    {slot.choices.map((part) => (
                      <option key={part.id} value={part.id}>
                        {part.name} ({PART_TYPE_LABELS[part.part_type] || part.category || 'part'})
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-black text-foreground">Pick your parts</h3>
        {picks.length > 0 && (
          <button
            type="button"
            onClick={() => scrollToElement(viewerRef.current)}
            className="rounded-full border border-indigo-200 px-4 py-2 text-xs font-bold text-indigo-600 hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 dark:hover:bg-indigo-950/40"
          >
            View your build ({picks.length}) · {formatKes(total)}
          </button>
        )}
      </div>
      <div className="mt-3">
        <TypeFilter parts={parts} value={typeFilter} onChange={setTypeFilter} />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {visibleParts.map((entry) => {
          const availability = getAvailability(entry);
          const count = countOf(entry);
          const enabled = canAdd(entry);
          const label = !availability.canBuy
            ? (availability.state === 'soldout' ? 'Sold out' : 'Unavailable')
            : count >= availability.stock
              ? 'All in stock added'
              : count > 0 ? 'Add another' : 'Add to build';
          return (
            <PartCard key={entry.id} part={entry} selected={count > 0} badge={count > 0 ? `In build ×${count}` : null}>
              <button type="button" disabled={!enabled} onClick={() => addPick(entry)} className={cartButtonClass(enabled)}>
                {label}
              </button>
            </PartCard>
          );
        })}
      </div>
    </>
  );
}
