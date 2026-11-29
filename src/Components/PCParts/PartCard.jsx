"use client";

import React from 'react';
import { useCart } from '../../Context/CartContext';
import PartImage from './PartImage';
import { PART_TYPE_LABELS, formatKes } from './constants';
import { getAvailability, toCartItem } from './purchase';
import { cardClass, cartButtonClass } from './ui';

/** Add one of a part to the shared cart. Shows why it cannot be bought when it cannot. */
export function AddToCartButton({ part }) {
  const cart = useCart();
  const availability = getAvailability(part);
  if (!cart) return null;

  return (
    <button
      type="button"
      disabled={!availability.canBuy}
      onClick={() => cart.addToCart(toCartItem(part, 1))}
      className={cartButtonClass(availability.canBuy)}
    >
      {availability.canBuy ? 'Add to cart' : availability.state === 'soldout' ? 'Sold out' : 'Unavailable'}
    </button>
  );
}

/**
 * A product card. `onImageClick` makes the picture a button; `badge` is a small note on the picture;
 * `children` are the action buttons under the details.
 */
export default function PartCard({ part, selected = false, onImageClick, badge = null, children }) {
  const availability = getAvailability(part);
  const picture = (
    <>
      <PartImage src={part.image} sizes="(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 22vw" />
      {availability.state === 'soldout' && (
        <span className="absolute inset-0 z-10 flex items-center justify-center bg-slate-900/45 backdrop-blur-[1px] dark:bg-black/60">
          <span className="rounded-md border border-white/20 bg-slate-900/80 px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-widest text-white">
            Sold out
          </span>
        </span>
      )}
      {badge && (
        <span className="absolute left-2 top-2 z-20 rounded-full bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white shadow">
          {badge}
        </span>
      )}
    </>
  );

  return (
    <div className={cardClass(selected)}>
      {onImageClick ? (
        <button
          type="button"
          onClick={onImageClick}
          aria-label={`View ${part.name} in 3D`}
          className="relative block aspect-[4/3] w-full bg-(--surface-alt) focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-indigo-500"
        >
          {picture}
        </button>
      ) : (
        <div className="relative block aspect-[4/3] w-full bg-(--surface-alt)">{picture}</div>
      )}

      <div className="space-y-1 p-3">
        <span className="block truncate text-sm font-bold text-foreground">{part.name}</span>
        <span className="block text-sm font-black text-indigo-600">{formatKes(part.price)}</span>
        {(part.part_type || part.category) && (
          <span className="block truncate text-xs text-(--muted)">
            {PART_TYPE_LABELS[part.part_type] || part.category}
          </span>
        )}
      </div>

      <div className="mt-auto grid gap-2 p-3 pt-0">{children}</div>
    </div>
  );
}
