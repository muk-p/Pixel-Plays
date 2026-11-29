"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useCart } from '../../Context/CartContext';
import { formatKes } from './constants';
import { getAvailability, toCartItem } from './purchase';
import { cartButtonClass } from './ui';

export const StockNote = ({ availability }) => (
  <span
    className={`text-xs font-semibold ${
      availability.state === 'in' ? 'text-green-600' : availability.state === 'low' ? 'text-amber-600' : 'text-(--muted)'
    }`}
  >
    {availability.label}
  </span>
);

// Quantity, Add to cart and Buy now for one part. Re-mount it per part (key) so the quantity resets.
export default function PartPurchase({ part }) {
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
}
