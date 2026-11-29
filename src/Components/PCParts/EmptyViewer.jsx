import React from 'react';
import { VIEWER_SIZE } from './ui';

export default function EmptyViewer({ title, text }) {
  return (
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
}
