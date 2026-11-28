"use client";

import React from 'react';
import {
  PART_TYPE_LABELS,
  SOCKET_TYPE_SUGGESTIONS,
  SUGGESTED_ANCHOR_TYPE,
  SUGGESTED_SOCKETS,
} from '../../PCParts/constants';
import { newSocket } from './socketForm';
import PartFitPreview from './PartFitPreview';

const inputClass = 'w-full rounded-lg border border-gray-200 bg-white p-2 text-sm text-gray-900 outline-none focus:border-indigo-500 disabled:opacity-60';

function VectorFields({ label, values, onChange, disabled, step = 'any' }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1 text-xs font-semibold text-gray-500">{label}</legend>
      <div className="grid grid-cols-3 gap-1.5">
        {['X', 'Y', 'Z'].map((axis, index) => (
          <input
            key={axis}
            type="number"
            step={step}
            inputMode="decimal"
            aria-label={`${label} ${axis}`}
            placeholder={axis}
            value={values[index]}
            disabled={disabled}
            onChange={(event) => {
              const next = [...values];
              next[index] = event.target.value;
              onChange(next);
            }}
            className={inputClass}
          />
        ))}
      </div>
    </fieldset>
  );
}

/**
 * Edits how a part connects to others:
 * - model scale (so numbers below match what you see)
 * - the plug-in point (anchor): where this part attaches to a socket on another part
 * - sockets: places other parts attach to this one
 * and previews the result live, including a test fit into another part.
 */
export default function SocketEditor({
  form,
  onChange,
  disabled,
  draftPart,
  otherParts,
}) {
  const { part_type: partType, sockets, anchor } = form;
  const suggestedSockets = SUGGESTED_SOCKETS[partType] || [];
  const missingSuggestions = suggestedSockets.filter(
    (suggestion) => !sockets.some((socket) => socket.name === suggestion.name)
  );

  const updateSocket = (index, patch) => {
    onChange({ sockets: sockets.map((socket, position) => (position === index ? { ...socket, ...patch } : socket)) });
  };

  const toggleAnchor = (enabled) => {
    onChange({
      anchor: enabled
        ? {
          type: SUGGESTED_ANCHOR_TYPE[partType] || '',
          position: ['0', '0', '0'],
          rotation: ['0', '0', '0'],
        }
        : null,
    });
  };

  return (
    <div className="mt-8 border-t border-gray-100 pt-6">
      <h3 className="text-base font-black text-gray-900">Modular 3D fitting</h3>
      <p className="mt-1 max-w-2xl text-sm text-gray-500">
        Tell the 3D viewer where this part connects to others, so a graphics card can sit in a
        motherboard slot or a monitor on a desk. Positions are in the model&apos;s own units; the
        preview shows each socket (indigo) and the plug-in point (orange). A socket&apos;s Y axis
        points out of the socket.
      </p>

      <datalist id="pc-socket-types">
        {SOCKET_TYPE_SUGGESTIONS.map((type) => <option key={type} value={type} />)}
      </datalist>

      <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <div>
            <label htmlFor="pc-part-scale" className="mb-1 block text-sm font-bold text-gray-800">
              Model scale
            </label>
            <input
              id="pc-part-scale"
              type="number"
              step="any"
              min="0"
              inputMode="decimal"
              value={form.model_scale}
              disabled={disabled}
              onChange={(event) => onChange({ model_scale: event.target.value })}
              className={`${inputClass} max-w-40`}
            />
            <p className="mt-1 text-xs text-gray-500">
              Aim for metres, so a graphics card is about 0.3 and a monitor about 0.6. Use 0.01 for a model
              authored in centimetres.
            </p>
          </div>

          <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4">
            <label className="flex items-center gap-3 text-sm font-bold text-gray-800">
              <input
                type="checkbox"
                checked={Boolean(anchor)}
                disabled={disabled}
                onChange={(event) => toggleAnchor(event.target.checked)}
                className="h-4 w-4 accent-indigo-600"
              />
              This part plugs into another part
            </label>

            {anchor && (
              <div className="mt-4 space-y-3">
                <div>
                  <label htmlFor="pc-anchor-type" className="mb-1 block text-xs font-semibold text-gray-500">
                    Plugs into socket type
                  </label>
                  <input
                    id="pc-anchor-type"
                    type="text"
                    list="pc-socket-types"
                    maxLength={40}
                    value={anchor.type}
                    disabled={disabled}
                    onChange={(event) => onChange({ anchor: { ...anchor, type: event.target.value } })}
                    placeholder={SUGGESTED_ANCHOR_TYPE[partType] || 'e.g. pcie_x16'}
                    className={inputClass}
                  />
                </div>
                <VectorFields
                  label="Plug-in point position"
                  values={anchor.position}
                  disabled={disabled}
                  onChange={(position) => onChange({ anchor: { ...anchor, position } })}
                />
                <VectorFields
                  label="Plug-in point rotation (degrees)"
                  values={anchor.rotation}
                  disabled={disabled}
                  onChange={(rotation) => onChange({ anchor: { ...anchor, rotation } })}
                />
              </div>
            )}
          </div>

          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-bold text-gray-800">
                Sockets on this part ({sockets.length})
              </h4>
              <div className="flex flex-wrap gap-2">
                {missingSuggestions.length > 0 && (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onChange({
                      sockets: [...sockets, ...missingSuggestions.map((item) => newSocket(item.name, item.type))],
                    })}
                    className="rounded-lg bg-gray-100 px-3 py-1.5 text-xs font-bold text-gray-700 hover:bg-gray-200 disabled:opacity-60"
                  >
                    Add usual sockets for a {(PART_TYPE_LABELS[partType] || partType).toLowerCase()}
                  </button>
                )}
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onChange({ sockets: [...sockets, newSocket()] })}
                  className="rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100 disabled:opacity-60"
                >
                  + Add socket
                </button>
              </div>
            </div>

            {sockets.length === 0 ? (
              <p className="rounded-xl border border-dashed border-gray-200 p-4 text-sm text-gray-500">
                No sockets. Cases, motherboards, CPUs and desks usually have some; a graphics card or
                mouse usually has none.
              </p>
            ) : (
              <ul className="space-y-3">
                {sockets.map((socket, index) => (
                  <li key={index} className="rounded-2xl border border-gray-100 bg-gray-50 p-3">
                    <div className="grid gap-2 sm:grid-cols-2">
                      <div>
                        <label htmlFor={`pc-socket-name-${index}`} className="mb-1 block text-xs font-semibold text-gray-500">
                          Socket name
                        </label>
                        <input
                          id={`pc-socket-name-${index}`}
                          type="text"
                          maxLength={40}
                          value={socket.name}
                          disabled={disabled}
                          onChange={(event) => updateSocket(index, { name: event.target.value })}
                          placeholder="e.g. pcie_1"
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label htmlFor={`pc-socket-type-${index}`} className="mb-1 block text-xs font-semibold text-gray-500">
                          Socket type
                        </label>
                        <input
                          id={`pc-socket-type-${index}`}
                          type="text"
                          list="pc-socket-types"
                          maxLength={40}
                          value={socket.type}
                          disabled={disabled}
                          onChange={(event) => updateSocket(index, { type: event.target.value })}
                          placeholder="e.g. pcie_x16"
                          className={inputClass}
                        />
                      </div>
                    </div>
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      <VectorFields
                        label="Position"
                        values={socket.position}
                        disabled={disabled}
                        onChange={(position) => updateSocket(index, { position })}
                      />
                      <VectorFields
                        label="Rotation (degrees)"
                        values={socket.rotation}
                        disabled={disabled}
                        onChange={(rotation) => updateSocket(index, { rotation })}
                      />
                    </div>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => onChange({ sockets: sockets.filter((_, position) => position !== index) })}
                      className="mt-2 text-xs font-bold text-red-600 hover:underline disabled:opacity-60"
                    >
                      Remove socket
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <PartFitPreview draftPart={draftPart} otherParts={otherParts} />
      </div>
    </div>
  );
}
