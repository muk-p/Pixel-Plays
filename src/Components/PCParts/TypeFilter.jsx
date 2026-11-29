import React from 'react';
import { PART_TYPE_LABELS } from './constants';
import { chipClass } from './ui';

/** Chips that narrow a list of parts by type. Renders nothing when there is only one type. */
export default function TypeFilter({ parts, value, onChange }) {
  const types = [...new Set(parts.map((entry) => entry.part_type).filter(Boolean))];
  if (types.length < 2) return null;

  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Filter parts by type">
      {['all', ...types].map((type) => (
        <button key={type} type="button" aria-pressed={value === type} onClick={() => onChange(type)} className={chipClass(value === type)}>
          {type === 'all' ? 'All parts' : PART_TYPE_LABELS[type] || type}
        </button>
      ))}
    </div>
  );
}
