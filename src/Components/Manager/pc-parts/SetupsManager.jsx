"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import SceneViewer from '../../PCParts/SceneViewer';
import { PART_TYPE_LABELS, SETUP_ENDPOINTS, formatKes } from '../../PCParts/constants';
import {
  findIssues,
  freeSockets,
  normalizeApiItems,
  partsThatFit,
  sumPrice,
} from '../../PCParts/items';
import { toNumber, toNumberVector } from './socketForm';

const EMPTY_FORM = { id: null, name: '', description: '', is_active: true, items: [] };

const fieldClass = 'w-full rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 p-3 text-sm text-gray-900 dark:text-slate-100 outline-none focus:border-indigo-500';
const labelClass = 'mb-2 block text-xs font-black uppercase tracking-wider text-gray-500 dark:text-slate-400';

const textVector = (value) => (Array.isArray(value) ? value.map((entry) => String(entry)) : ['0', '0', '0']);

// Setup from the API -> editable form state (numbers kept as text while typing).
const toForm = (setup) => ({
  id: setup.id,
  name: setup.name || '',
  description: setup.description || '',
  is_active: Boolean(setup.is_active),
  items: normalizeApiItems(setup.items).map((item) => ({
    key: item.key,
    part_id: item.part.id,
    parentKey: item.parentKey,
    socketName: item.socketName,
    offset: item.parentKey
      ? null
      : {
        position: textVector(item.offset?.position),
        rotation_y: String(item.offset?.rotation_y ?? 0),
      },
  })),
});

// Items in tree order with their depth, for the indented builder list.
const orderTree = (items) => {
  const ordered = [];
  const visit = (item, depth) => {
    ordered.push({ item, depth });
    items.filter((child) => child.parentKey === item.key).forEach((child) => visit(child, depth + 1));
  };
  items.filter((item) => !item.parentKey).forEach((item) => visit(item, 0));
  return ordered;
};

const SetupsManager = ({ parts, getAuthHeaders, search = '' }) => {
  const [setups, setSetups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [selectedKey, setSelectedKey] = useState(null);
  const keyCounter = useRef(0);

  const partsById = useMemo(() => new Map(parts.map((part) => [part.id, part])), [parts]);

  const fetchSetups = useCallback(async () => {
    try {
      const response = await axios.get(SETUP_ENDPOINTS.ADMIN_LIST, { headers: getAuthHeaders() });
      setError('');
      setSetups(Array.isArray(response.data?.setups) ? response.data.setups : []);
      return true;
    } catch (requestError) {
      console.error('Manager PC setups fetch failed:', requestError);
      setError(requestError.response?.data?.message || 'Unable to load PC setups. Please try again.');
      return false;
    } finally {
      setLoading(false);
    }
  }, [getAuthHeaders]);

  useEffect(() => {
    let active = true;
    axios.get(SETUP_ENDPOINTS.ADMIN_LIST, { headers: getAuthHeaders() })
      .then((response) => {
        if (!active) return;
        setSetups(Array.isArray(response.data?.setups) ? response.data.setups : []);
      })
      .catch((requestError) => {
        if (!active) return;
        console.error('Manager PC setups fetch failed:', requestError);
        setError(requestError.response?.data?.message || 'Unable to load PC setups. Please try again.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [getAuthHeaders]);

  const filteredSetups = useMemo(() => {
    const query = search.trim().toLowerCase();
    return query ? setups.filter((setup) => setup.name.toLowerCase().includes(query)) : setups;
  }, [setups, search]);

  const nextKey = () => {
    keyCounter.current += 1;
    return `n${keyCounter.current}`;
  };

  const openForm = (setup = null) => {
    setError('');
    setSuccess('');
    setSelectedKey(null);
    setForm(setup ? toForm(setup) : EMPTY_FORM);
    setIsEditing(true);
    if (typeof window !== 'undefined') window.scrollTo(0, 0);
  };

  const closeForm = () => {
    setIsEditing(false);
    setForm(EMPTY_FORM);
    setError('');
  };

  const addRootPart = (partId) => {
    if (!partId) return;
    setForm((current) => ({
      ...current,
      items: [
        ...current.items,
        {
          key: nextKey(),
          part_id: Number(partId),
          parentKey: null,
          socketName: null,
          offset: { position: ['0', '0', '0'], rotation_y: '0' },
        },
      ],
    }));
  };

  const attachPart = (parentKey, socketName, partId) => {
    if (!partId) return;
    setForm((current) => ({
      ...current,
      items: [
        ...current.items,
        { key: nextKey(), part_id: Number(partId), parentKey, socketName, offset: null },
      ],
    }));
  };

  const removeItem = (key) => {
    setForm((current) => {
      const removed = new Set([key]);
      let grew = true;
      while (grew) {
        grew = false;
        current.items.forEach((item) => {
          if (item.parentKey && removed.has(item.parentKey) && !removed.has(item.key)) {
            removed.add(item.key);
            grew = true;
          }
        });
      }
      return { ...current, items: current.items.filter((item) => !removed.has(item.key)) };
    });
    setSelectedKey(null);
  };

  const updateOffset = (key, patch) => {
    setForm((current) => ({
      ...current,
      items: current.items.map((item) => (
        item.key === key ? { ...item, offset: { ...item.offset, ...patch } } : item
      )),
    }));
  };

  // What the 3D preview shows: form items resolved to parts.
  const sceneItems = useMemo(
    () => form.items
      .map((item) => ({
        key: item.key,
        part: partsById.get(item.part_id),
        parentKey: item.parentKey,
        socketName: item.socketName,
        offset: item.parentKey
          ? null
          : { position: toNumberVector(item.offset?.position), rotation_y: toNumber(item.offset?.rotation_y) },
      }))
      .filter((item) => item.part),
    [form.items, partsById]
  );
  const issues = useMemo(() => findIssues(sceneItems), [sceneItems]);
  const withoutModels = sceneItems.filter((item) => !item.part.model_file).length;
  const ordered = useMemo(() => orderTree(sceneItems), [sceneItems]);

  const handleSave = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!form.name.trim()) {
      setError('Name is required.');
      return;
    }
    if (!sceneItems.length) {
      setError('Add at least one part to the setup.');
      return;
    }
    if (issues.length) {
      setError(issues[0]);
      return;
    }

    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      is_active: form.is_active,
      items: sceneItems.map((item) => ({
        key: item.key,
        part_id: item.part.id,
        parent_key: item.parentKey,
        socket_name: item.socketName,
        ...(item.parentKey ? {} : { offset: item.offset }),
      })),
    };

    try {
      setSaving(true);
      const config = { headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' } };
      if (form.id) {
        await axios.put(SETUP_ENDPOINTS.UPDATE(form.id), payload, config);
      } else {
        await axios.post(SETUP_ENDPOINTS.CREATE, payload, config);
      }
      const refreshed = await fetchSetups();
      const wasEditing = Boolean(form.id);
      closeForm();
      setSuccess(refreshed
        ? `Setup ${wasEditing ? 'updated' : 'added'} successfully.`
        : 'Setup saved, but the list could not refresh. Try reloading it.');
    } catch (requestError) {
      console.error('PC setup save failed:', requestError);
      setError(requestError.response?.data?.message || 'Unable to save this setup. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (setup) => {
    if (!window.confirm(`Delete the setup "${setup.name}"? The parts in it are kept.`)) return;
    setError('');
    setSuccess('');
    try {
      await axios.delete(SETUP_ENDPOINTS.DELETE(setup.id), { headers: getAuthHeaders() });
      setSetups((current) => current.filter((entry) => entry.id !== setup.id));
      setSuccess(`${setup.name} was deleted.`);
    } catch (requestError) {
      console.error('PC setup deletion failed:', requestError);
      setError(requestError.response?.data?.message || 'Unable to delete this setup. Please try again.');
    }
  };

  const statusMessages = (
    <>
      {error && (
        <div className="mb-4 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-700 dark:text-red-300" role="alert">
          {error}
        </div>
      )}
      {success && !isEditing && (
        <div className="mb-4 rounded-xl border border-green-200 dark:border-green-900/60 bg-green-50 dark:bg-green-950/40 p-4 text-sm text-green-700 dark:text-green-300" role="status">
          {success}
        </div>
      )}
    </>
  );

  if (isEditing) {
    return (
      <>
        {statusMessages}
        <form onSubmit={handleSave} className="rounded-3xl border border-gray-100 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm md:p-8">
          <div className="mb-6 flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-black text-gray-900 dark:text-slate-100 md:text-xl">
                {form.id ? 'Edit setup' : 'Add setup'}
              </h2>
              <p className="mt-1 text-sm text-gray-500 dark:text-slate-400">
                Build a PC and its desk gear. Parts plug into each other&apos;s sockets.
              </p>
            </div>
            <button
              type="button"
              onClick={closeForm}
              disabled={saving}
              className="rounded-xl px-3 py-2 text-sm font-bold text-gray-500 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-slate-700 disabled:opacity-50"
            >
              Cancel
            </button>
          </div>

          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <div className="space-y-5">
              <div>
                <label htmlFor="setup-name" className={labelClass}>Name</label>
                <input
                  id="setup-name"
                  type="text"
                  required
                  maxLength={200}
                  value={form.name}
                  disabled={saving}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  placeholder="e.g. Streaming starter setup"
                  className={fieldClass}
                />
              </div>
              <div>
                <label htmlFor="setup-description" className={labelClass}>Description (optional)</label>
                <textarea
                  id="setup-description"
                  rows={3}
                  maxLength={1000}
                  value={form.description}
                  disabled={saving}
                  onChange={(event) => setForm({ ...form, description: event.target.value })}
                  className={`${fieldClass} resize-y`}
                />
              </div>
              <label className="flex items-center gap-3 rounded-xl bg-gray-50 dark:bg-slate-800 p-4 text-sm font-semibold text-gray-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  disabled={saving}
                  onChange={(event) => setForm({ ...form, is_active: event.target.checked })}
                  className="h-4 w-4 accent-indigo-600"
                />
                Show this setup in the public 3D showcase
              </label>

              <div>
                <div className="mb-2 flex items-baseline justify-between gap-3">
                  <h3 className="text-sm font-bold text-gray-800 dark:text-slate-100">Parts</h3>
                  <span className="text-sm font-black text-indigo-600 dark:text-indigo-400">{formatKes(sumPrice(sceneItems))}</span>
                </div>

                {ordered.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-gray-200 dark:border-slate-700 p-4 text-sm text-gray-500 dark:text-slate-400">
                    Start with a case or a desk, then attach parts to its sockets.
                  </p>
                ) : (
                  <ul className="space-y-3">
                    {ordered.map(({ item, depth }) => {
                      const slots = freeSockets(sceneItems, item);
                      return (
                        <li
                          key={item.key}
                          style={{ marginLeft: `${Math.min(depth, 4) * 1.25}rem` }}
                          className={`rounded-2xl border bg-gray-50 dark:bg-slate-800 p-3 ${
                            item.key === selectedKey ? 'border-indigo-400' : 'border-gray-100 dark:border-slate-800'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <button
                              type="button"
                              onClick={() => setSelectedKey(item.key === selectedKey ? null : item.key)}
                              aria-pressed={item.key === selectedKey}
                              className="min-w-0 text-left"
                            >
                              <span className="block truncate text-sm font-bold text-gray-900 dark:text-slate-100">{item.part.name}</span>
                              <span className="block text-xs text-gray-500 dark:text-slate-400">
                                {PART_TYPE_LABELS[item.part.part_type] || item.part.category || 'PC component'}
                                {item.socketName ? ` · in ${item.socketName}` : ''}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => removeItem(item.key)}
                              disabled={saving}
                              className="shrink-0 text-xs font-bold text-red-600 dark:text-red-400 hover:underline disabled:opacity-60"
                            >
                              Remove
                            </button>
                          </div>

                          {!item.parentKey && (() => {
                            const formItem = form.items.find((entry) => entry.key === item.key);
                            return (
                              <div className="mt-3 grid grid-cols-4 gap-1.5">
                                {['X', 'Y', 'Z'].map((axis, index) => (
                                  <input
                                    key={axis}
                                    type="number"
                                    step="any"
                                    inputMode="decimal"
                                    aria-label={`${item.part.name} position ${axis}`}
                                    placeholder={axis}
                                    value={formItem.offset.position[index]}
                                    disabled={saving}
                                    onChange={(event) => {
                                      const position = [...formItem.offset.position];
                                      position[index] = event.target.value;
                                      updateOffset(item.key, { position });
                                    }}
                                    className="w-full rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-sm outline-none focus:border-indigo-500"
                                  />
                                ))}
                                <input
                                  type="number"
                                  step="any"
                                  inputMode="decimal"
                                  aria-label={`${item.part.name} turn in degrees`}
                                  placeholder="Turn°"
                                  value={formItem.offset.rotation_y}
                                  disabled={saving}
                                  onChange={(event) => updateOffset(item.key, { rotation_y: event.target.value })}
                                  className="w-full rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-sm outline-none focus:border-indigo-500"
                                />
                              </div>
                            );
                          })()}

                          {slots.map((socket) => {
                            const fits = partsThatFit(parts, socket);
                            return (
                              <div key={socket.name} className="mt-3">
                                <label
                                  htmlFor={`attach-${item.key}-${socket.name}`}
                                  className="mb-1 block text-xs font-semibold text-gray-500 dark:text-slate-400"
                                >
                                  {socket.name} ({socket.type})
                                </label>
                                <select
                                  id={`attach-${item.key}-${socket.name}`}
                                  value=""
                                  disabled={saving || fits.length === 0}
                                  onChange={(event) => attachPart(item.key, socket.name, event.target.value)}
                                  className="w-full rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-sm text-gray-900 dark:text-slate-100 outline-none focus:border-indigo-500 disabled:opacity-60"
                                >
                                  <option value="">
                                    {fits.length ? 'Attach a part...' : `No part fits ${socket.type} yet`}
                                  </option>
                                  {fits.map((part) => (
                                    <option key={part.id} value={part.id}>{part.name}</option>
                                  ))}
                                </select>
                              </div>
                            );
                          })}
                        </li>
                      );
                    })}
                  </ul>
                )}

                <div className="mt-3">
                  <label htmlFor="setup-add-root" className="mb-1 block text-xs font-semibold text-gray-500 dark:text-slate-400">
                    Add a part to the scene (a case, desk, monitor...)
                  </label>
                  <select
                    id="setup-add-root"
                    value=""
                    disabled={saving || parts.length === 0}
                    onChange={(event) => addRootPart(event.target.value)}
                    className="w-full rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-sm text-gray-900 dark:text-slate-100 outline-none focus:border-indigo-500 disabled:opacity-60"
                  >
                    <option value="">{parts.length ? 'Choose a part...' : 'Add PC parts first'}</option>
                    {parts.map((part) => (
                      <option key={part.id} value={part.id}>
                        {part.name}{part.part_type ? ` (${PART_TYPE_LABELS[part.part_type] || part.part_type})` : ''}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-xs text-gray-500 dark:text-slate-400">
                    Parts placed directly in the scene sit at the position you enter (X, Y, Z in metres, then a
                    turn in degrees). Parts hidden from the catalog can still be used here.
                  </p>
                </div>
              </div>

              {withoutModels > 0 && (
                <p className="rounded-xl bg-amber-50 dark:bg-amber-950/40 p-3 text-sm text-amber-800 dark:text-amber-200">
                  {withoutModels} part{withoutModels === 1 ? ' has' : 's have'} no 3D model and will show as a grey box.
                </p>
              )}
              {issues.length > 0 && (
                <ul className="space-y-1 rounded-xl bg-red-50 dark:bg-red-950/40 p-3 text-sm text-red-700 dark:text-red-300" role="alert">
                  {issues.map((issue) => <li key={issue}>{issue}</li>)}
                </ul>
              )}
            </div>

            <div className="min-w-0">
              <h3 className="mb-2 text-sm font-bold text-gray-800 dark:text-slate-100">Preview</h3>
              <SceneViewer
                items={sceneItems}
                label={form.name || 'Setup preview'}
                selectedKey={selectedKey}
                onSelect={setSelectedKey}
                defaultAutoRotate={false}
                className="h-[360px] lg:h-[520px]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="mt-6 w-full rounded-2xl bg-indigo-600 py-4 font-bold text-white shadow-lg transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-gray-300 dark:disabled:bg-slate-700"
          >
            {saving ? 'Saving...' : form.id ? 'Save changes' : 'Add setup'}
          </button>
        </form>
      </>
    );
  }

  return (
    <>
      <div className="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-black text-gray-900 dark:text-slate-100 md:text-2xl">Setups</h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-slate-400">Combine parts into a full PC with its display and desk gear.</p>
        </div>
        <button
          type="button"
          onClick={() => openForm()}
          className="w-full rounded-2xl bg-indigo-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg transition hover:bg-indigo-700 sm:w-auto"
        >
          + Add setup
        </button>
      </div>

      {statusMessages}

      {loading ? (
        <div className="py-12 text-center text-sm font-semibold text-gray-400 dark:text-slate-500" role="status">Loading setups...</div>
      ) : filteredSetups.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-6 py-12 text-center">
          <h3 className="font-bold text-gray-800 dark:text-slate-100">{setups.length ? 'No matching setups.' : 'No setups added yet.'}</h3>
          {!setups.length && (
            <p className="mt-2 text-sm text-gray-500 dark:text-slate-400">
              Give parts a type and sockets first, then combine them into the first setup.
            </p>
          )}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredSetups.map((setup) => (
            <article key={setup.id} className="rounded-2xl border border-gray-100 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="truncate font-bold text-gray-900 dark:text-slate-100">{setup.name}</h3>
                  <p className="mt-1 text-xs text-gray-500 dark:text-slate-400">{setup.items.length} parts</p>
                  <p className="mt-2 text-sm font-black text-indigo-600 dark:text-indigo-400">{formatKes(setup.total_price)}</p>
                </div>
                <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-black uppercase ${
                  setup.is_active ? 'bg-green-50 dark:bg-green-950/40 text-green-700 dark:text-green-300' : 'bg-gray-100 dark:bg-slate-800 text-gray-500 dark:text-slate-400'
                }`}>
                  {setup.is_active ? 'Active' : 'Hidden'}
                </span>
              </div>
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => openForm(setup)}
                  className="flex-1 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 px-3 py-2.5 text-sm font-bold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-950/70"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(setup)}
                  className="flex-1 rounded-xl bg-red-50 dark:bg-red-950/40 px-3 py-2.5 text-sm font-bold text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/60"
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
};

export default SetupsManager;
