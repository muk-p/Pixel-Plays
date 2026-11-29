"use client";

import React, { useState } from 'react';
import BuildView from '../PCParts/BuildView';
import ModeTabs from '../PCParts/ModeTabs';
import PartsView from '../PCParts/PartsView';
import SetupsView from '../PCParts/SetupsView';
import usePcPartsData from '../PCParts/usePcPartsData';

// The PC parts showcase: full setups, single parts, and a "build your own" assembler.
// Each view lives in components/PCParts; this shell only loads the data and picks the view.
const PCPartsSection = () => {
  const { status, parts, setups, error, retry } = usePcPartsData();
  const [chosenMode, setChosenMode] = useState(null);
  const [picks, setPicks] = useState([]); // the customer's build, kept while they switch tabs

  const hasSetups = setups.length > 0;
  const hasParts = parts.length > 0;
  const tabs = [
    ...(hasSetups ? [{ value: 'setups', label: 'Full setups' }] : []),
    ...(hasParts
      ? [{ value: 'parts', label: 'Single parts' }, { value: 'build', label: 'Build your own', count: picks.length }]
      : []),
  ];
  const mode = tabs.some((tab) => tab.value === chosenMode) ? chosenMode : hasParts ? 'parts' : 'setups';

  return (
    // No bottom border or extra padding: the footer comes straight after the last product.
    <section className="w-full pb-8">
      <div className="mx-auto max-w-7xl px-4 md:px-8">
        <div className="mb-5">
          <p className="text-xs font-black uppercase tracking-[0.2em] text-indigo-600">Interactive 3D showcase</p>
          <h2 className="mt-1 text-2xl font-black tracking-tight text-foreground md:text-3xl">Explore PC parts</h2>
          <p className="mt-2 max-w-2xl text-sm text-(--muted)">
            See how parts fit together in complete setups, look at a single part up close, or build your own.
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
            <ModeTabs tabs={tabs} mode={mode} onChange={setChosenMode} />
            {mode === 'setups' && <SetupsView setups={setups} />}
            {mode === 'parts' && <PartsView parts={parts} />}
            {mode === 'build' && <BuildView parts={parts} picks={picks} setPicks={setPicks} />}
          </>
        )}
      </div>
    </section>
  );
};

export default PCPartsSection;
