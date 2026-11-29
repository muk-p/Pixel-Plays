import React from 'react';

/** The viewer-and-side-panel row used by every tab. `innerRef` is what "View in 3D" scrolls to. */
export default function ShowcaseLayout({ innerRef, viewer, aside, asideClassName = '' }) {
  return (
    <div ref={innerRef} className="grid scroll-mt-20 gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(260px,0.8fr)]">
      {viewer}
      <aside className={`flex flex-col rounded-3xl border border-border bg-(--surface) p-5 md:p-7 ${asideClassName}`}>
        {aside}
      </aside>
    </div>
  );
}
