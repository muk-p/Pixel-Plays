"use client";

import React, { useMemo, useState } from 'react';
import SceneViewer from '../../PCParts/SceneViewer';
import { getSockets, singlePartItems } from '../../PCParts/items';

/**
 * Live preview of the part being edited, with its sockets and plug-in point marked.
 * "Test fit" plugs it into a socket on another part, using the same maths the shop uses.
 */
export default function PartFitPreview({ draftPart, otherParts, placing = null, onPlace = null, onCancelPlace = null }) {
  const [parentId, setParentId] = useState('');
  const [socketChoice, setSocketChoice] = useState('');

  const anchorType = draftPart.anchor?.type || '';

  const compatibleParents = useMemo(
    () => otherParts.filter((part) => getSockets(part).some((socket) => socket.type === anchorType)),
    [otherParts, anchorType]
  );

  const parent = compatibleParents.find((part) => String(part.id) === parentId) || null;
  const compatibleSockets = useMemo(
    () => getSockets(parent).filter((socket) => socket.type === anchorType),
    [parent, anchorType]
  );
  const socketName = compatibleSockets.some((socket) => socket.name === socketChoice)
    ? socketChoice
    : compatibleSockets[0]?.name || '';

  const items = useMemo(() => {
    if (!parent || !socketName) return singlePartItems(draftPart);
    return [
      { key: 'parent', part: parent, parentKey: null, socketName: null, offset: { free: true } },
      { key: 'draft', part: draftPart, parentKey: 'parent', socketName, offset: null },
    ];
  }, [draftPart, parent, socketName]);

  return (
    <div className="min-w-0">
      <h4 className="mb-2 text-sm font-bold text-gray-800 dark:text-slate-100">Preview</h4>
      <SceneViewer
        items={items}
        label={draftPart.name || 'Part preview'}
        showAnchors
        showLabels
        defaultShowSockets
        placeMode={Boolean(placing)}
        onPlace={onPlace}
        defaultAutoRotate={false}
        className="h-[360px] lg:h-[460px]"
      />

      {placing && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 p-3 text-sm text-indigo-800" role="status">
          <span>
            {draftPart.model_file
              ? `Click the model where ${placing} goes. The socket turns to face out of that surface.`
              : 'Choose a 3D model file for this part first, then click on it to place things.'}
          </span>
          <button type="button" onClick={onCancelPlace} className="rounded-lg bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-bold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-950/70">
            Cancel
          </button>
        </div>
      )}

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <div>
          <label htmlFor="pc-testfit-parent" className="mb-1 block text-xs font-semibold text-gray-500 dark:text-slate-400">
            Test fit into
          </label>
          <select
            id="pc-testfit-parent"
            value={parent ? String(parent.id) : ''}
            onChange={(event) => {
              setParentId(event.target.value);
              setSocketChoice('');
            }}
            disabled={!anchorType}
            className="w-full rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-sm text-gray-900 dark:text-slate-100 outline-none focus:border-indigo-500 disabled:opacity-60"
          >
            <option value="">Nothing (show this part alone)</option>
            {compatibleParents.map((part) => (
              <option key={part.id} value={part.id}>{part.name}</option>
            ))}
          </select>
        </div>
        {compatibleSockets.length > 1 && (
          <div>
            <label htmlFor="pc-testfit-socket" className="mb-1 block text-xs font-semibold text-gray-500 dark:text-slate-400">
              Socket
            </label>
            <select
              id="pc-testfit-socket"
              value={socketName}
              onChange={(event) => setSocketChoice(event.target.value)}
              className="w-full rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-sm text-gray-900 dark:text-slate-100 outline-none focus:border-indigo-500"
            >
              {compatibleSockets.map((socket) => (
                <option key={socket.name} value={socket.name}>{socket.name}</option>
              ))}
            </select>
          </div>
        )}
      </div>
      <p className="mt-2 text-xs text-gray-500 dark:text-slate-400">
        {!anchorType
          ? 'Turn on "This part plugs into another part" to test how it fits.'
          : compatibleParents.length === 0
            ? `No saved part has a ${anchorType} socket yet. Add one to test the fit.`
            : 'If the part sits in the wrong place or direction, adjust its plug-in point or the socket until it lines up.'}
      </p>
    </div>
  );
}
