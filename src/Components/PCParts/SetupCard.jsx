import React from 'react';
import PartImage from './PartImage';
import { formatKes } from './constants';
import { cardClass, viewButtonClass } from './ui';

export default function SetupCard({ setup, selected, onView }) {
  const cover = setup.items.find((item) => ['monitor', 'case'].includes(item.part.part_type)) || setup.items[0];

  return (
    <div className={`${cardClass(selected)} p-3`}>
      <div className="flex items-center gap-3">
        <span className="relative h-16 w-20 shrink-0 overflow-hidden rounded-xl bg-(--surface-alt)">
          <PartImage src={cover?.part.image} sizes="80px" />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-bold text-foreground">{setup.name}</span>
          <span className="mt-0.5 block text-xs text-(--muted)">{setup.items.length} parts</span>
          <span className="mt-0.5 block text-sm font-black text-indigo-600">{formatKes(setup.total_price)}</span>
        </span>
      </div>
      <button type="button" onClick={() => onView(setup.id)} aria-pressed={selected} className={`mt-3 ${viewButtonClass}`}>
        View in 3D
      </button>
    </div>
  );
}
