import React from 'react';

/** Switches between the showcase views. Only the views that have something to show are listed. */
export default function ModeTabs({ tabs, mode, onChange }) {
  if (tabs.length < 2) return null;

  return (
    <div className="mb-5 inline-flex flex-wrap rounded-full bg-(--surface-alt) p-1" role="tablist" aria-label="Showcase view">
      {tabs.map((tab) => (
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
          {tab.count > 0 && (
            <span className="ml-1.5 rounded-full bg-indigo-600 px-1.5 py-0.5 text-[10px] font-black text-white">{tab.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}
