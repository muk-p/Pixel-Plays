"use client";

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import axios from 'axios';
import { API_ENDPOINTS, getImageUrl } from '../../config/api';
import localImageLoader, { isRemoteImageSource } from '../../config/ImageLoader';
import { PART_TYPES, PART_TYPE_LABELS } from '../PCParts/constants';
import SocketEditor from './pc-parts/SocketEditor';
import SetupsManager from './pc-parts/SetupsManager';
import ImageDropzone from './pc-parts/ImageDropzone';
import { clipboardHasText, imageFromClipboard, prepareImageFile } from './pc-parts/imageIntake';
import {
  serializeAnchor,
  serializeSockets,
  toEditorAnchor,
  toEditorSockets,
  toNumber,
  validateSocketForm,
} from './pc-parts/socketForm';

const EMPTY_FORM = {
  id: null,
  name: '',
  price: '',
  stock: '0',
  category: '',
  part_type: '',
  model_scale: '1',
  sockets: [],
  anchor: null,
  description: '',
  is_active: true,
  image: '',
  model_file: '',
};

const getFileError = (file, type) => {
  if (!file) return null;

  const extension = file.name.split('.').pop()?.toLowerCase();
  if (type === 'image') {
    if (!['jpg', 'jpeg', 'png', 'webp'].includes(extension)) {
      return 'Choose a JPG, PNG, or WebP image.';
    }
    if (file.type && !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      return 'Image must be a JPG, PNG, or WebP file.';
    }
    if (file.size > 2 * 1024 * 1024) return 'Image must be 2 MB or smaller.';
    return null;
  }

  if (extension !== 'glb') return 'Choose a .glb 3D model file.';
  if (file.type && !['model/gltf-binary', 'application/octet-stream'].includes(file.type)) {
    return '3D model must be a binary glTF (.glb) file.';
  }
  if (file.size > 10 * 1024 * 1024) return '3D model must be 10 MB or smaller.';
  return null;
};

const PcPartsManager = ({ search = '' }) => {
  const [parts, setParts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [imageFile, setImageFile] = useState(null);
  const [modelFile, setModelFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [modelPreview, setModelPreview] = useState('');
  const [imageBusy, setImageBusy] = useState(false);
  const [imageNote, setImageNote] = useState('');
  const [view, setView] = useState('parts');

  const getAuthHeaders = useCallback(() => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    return token ? { Authorization: `Bearer ${token}` } : {};
  }, []);

  const fetchParts = useCallback(async () => {
    try {
      const response = await axios.get(API_ENDPOINTS.PC_PARTS.ADMIN_LIST, {
        headers: getAuthHeaders(),
      });
      setError('');
      setParts(Array.isArray(response.data?.parts) ? response.data.parts : []);
      return true;
    } catch (requestError) {
      console.error('Manager PC parts fetch failed:', requestError);
      setError(requestError.response?.data?.message || 'Unable to load PC parts. Please try again.');
      return false;
    } finally {
      setLoading(false);
    }
  }, [getAuthHeaders]);

  useEffect(() => {
    let active = true;

    axios.get(API_ENDPOINTS.PC_PARTS.ADMIN_LIST, {
      headers: getAuthHeaders(),
    }).then((response) => {
      if (!active) return;
      setError('');
      setParts(Array.isArray(response.data?.parts) ? response.data.parts : []);
    }).catch((requestError) => {
      if (!active) return;
      console.error('Manager PC parts fetch failed:', requestError);
      setError(requestError.response?.data?.message || 'Unable to load PC parts. Please try again.');
    }).finally(() => {
      if (active) setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [getAuthHeaders]);

  useEffect(() => {
    if (!imagePreview.startsWith('blob:')) return undefined;
    return () => URL.revokeObjectURL(imagePreview);
  }, [imagePreview]);

  useEffect(() => {
    if (!modelPreview.startsWith('blob:')) return undefined;
    return () => URL.revokeObjectURL(modelPreview);
  }, [modelPreview]);

  const updateForm = (patch) => setFormData((current) => ({ ...current, ...patch }));

  // The part as the 3D preview sees it, built from the unsaved form values.
  const draftPart = useMemo(() => {
    const scale = toNumber(formData.model_scale, 1);
    return {
      id: 'draft',
      name: formData.name,
      model_file: modelPreview || formData.model_file || '',
      part_type: formData.part_type,
      model_scale: scale > 0 ? scale : 1,
      sockets: serializeSockets(formData.sockets),
      anchor: serializeAnchor(formData.anchor),
    };
  }, [formData, modelPreview]);

  const otherParts = useMemo(
    () => parts.filter((part) => part.id !== formData.id),
    [parts, formData.id]
  );

  const filteredParts = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return parts;
    return parts.filter((part) =>
      `${part.name} ${part.category || ''} ${part.part_type || ''}`.toLowerCase().includes(query)
    );
  }, [parts, search]);

  const closeForm = () => {
    setIsEditing(false);
    setFormData(EMPTY_FORM);
    setImageFile(null);
    setModelFile(null);
    setImagePreview('');
    setImageNote('');
    setModelPreview('');
    setError('');
    setUploadProgress(0);
  };

  const openForm = (part = null) => {
    setError('');
    setSuccess('');
    setImageFile(null);
    setModelFile(null);
    setModelPreview('');
    setUploadProgress(0);
    setFormData(part ? {
      id: part.id,
      name: part.name || '',
      price: part.price ?? '',
      stock: String(part.stock ?? 0),
      category: part.category || '',
      part_type: part.part_type || '',
      model_scale: String(part.model_scale ?? 1),
      sockets: toEditorSockets(part.sockets),
      anchor: toEditorAnchor(part.anchor),
      description: part.description || '',
      is_active: Boolean(part.is_active),
      image: part.image || '',
      model_file: part.model_file || '',
    } : EMPTY_FORM);
    setImagePreview(part?.image ? getImageUrl(part.image) : '');
    setImageNote('');
    setIsEditing(true);
    if (typeof window !== 'undefined') window.scrollTo(0, 0);
  };

  // Every way of adding an image (picker, drop, paste, clipboard button) ends up here. Large or unusual
  // images (retina screenshots, GIF, BMP, AVIF...) are converted and shrunk instead of being rejected.
  const acceptImage = async (file) => {
    setError('');
    setImageBusy(true);
    try {
      const { file: prepared, note } = await prepareImageFile(file);
      const fileError = getFileError(prepared, 'image');
      if (fileError) throw new Error(fileError);

      setImageFile(prepared);
      setImagePreview(URL.createObjectURL(prepared));
      setImageNote(note);
    } catch (imageError) {
      setError(imageError.message || 'This image could not be used. Try a different one.');
    } finally {
      setImageBusy(false);
    }
  };

  const handlePaste = (event) => {
    const image = imageFromClipboard(event.clipboardData);
    if (!image) return;

    // Copying cells from a spreadsheet puts both text and a picture on the clipboard.
    // When pasting into a text box, keep the text.
    const target = event.target;
    const typingInTextBox = target instanceof HTMLElement
      && target.matches('textarea, input:not([type="file"]):not([type="checkbox"]):not([type="radio"])');
    if (typingInTextBox && clipboardHasText(event.clipboardData)) return;

    event.preventDefault();
    acceptImage(image);
  };

  const handleModelChange = (event) => {
    const file = event.target.files?.[0] || null;
    const fileError = getFileError(file, 'model');
    if (fileError) {
      setError(fileError);
      setModelFile(null);
      setModelPreview('');
      event.target.value = '';
      return;
    }
    setError('');
    setModelFile(file);
    setModelPreview(file ? URL.createObjectURL(file) : '');
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!formData.name.trim()) {
      setError('Name is required.');
      return;
    }
    if (!formData.price || !Number.isFinite(Number(formData.price)) || Number(formData.price) <= 0) {
      setError('Enter a price greater than KES 0.');
      return;
    }
    if (!/^\d+$/.test(String(formData.stock).trim()) || Number(formData.stock) > 100000) {
      setError('Stock must be a whole number from 0 to 100,000.');
      return;
    }
    if (imageBusy) {
      setError('Wait for the image to finish preparing.');
      return;
    }
    if (!formData.id && !imageFile) {
      setError('Choose an image for this PC part.');
      return;
    }
    if (!formData.id && !modelFile) {
      setError('Choose a .glb 3D model for this PC part.');
      return;
    }

    const socketError = validateSocketForm(formData);
    if (socketError) {
      setError(socketError);
      return;
    }

    const data = new FormData();
    data.append('name', formData.name.trim());
    data.append('price', formData.price);
    data.append('stock', String(formData.stock).trim());
    data.append('category', formData.category.trim());
    data.append('part_type', formData.part_type);
    data.append('model_scale', String(toNumber(formData.model_scale, 1)));
    data.append('sockets', JSON.stringify(serializeSockets(formData.sockets)));
    data.append('anchor', formData.anchor ? JSON.stringify(serializeAnchor(formData.anchor)) : '');
    data.append('description', formData.description.trim());
    data.append('is_active', String(formData.is_active));
    if (imageFile) data.append('image', imageFile);
    if (modelFile) data.append('model_file', modelFile);

    try {
      setSaving(true);
      setUploadProgress(0);
      const requestConfig = {
        headers: getAuthHeaders(),
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            setUploadProgress(Math.round((progressEvent.loaded * 100) / progressEvent.total));
          }
        },
      };

      if (formData.id) {
        await axios.put(API_ENDPOINTS.PC_PARTS.UPDATE(formData.id), data, requestConfig);
      } else {
        await axios.post(API_ENDPOINTS.PC_PARTS.CREATE, data, requestConfig);
      }

      const refreshed = await fetchParts();
      closeForm();
      setSuccess(refreshed
        ? `PC part ${formData.id ? 'updated' : 'added'} successfully.`
        : 'PC part saved, but the list could not refresh. Try reloading the list.');
    } catch (requestError) {
      console.error('PC part save failed:', requestError);
      setError(requestError.response?.data?.message || 'Unable to save this PC part. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (part) => {
    if (!window.confirm(`Delete "${part.name}"? This also removes its uploaded files.`)) return;

    setError('');
    setSuccess('');
    try {
      await axios.delete(API_ENDPOINTS.PC_PARTS.DELETE(part.id), {
        headers: getAuthHeaders(),
      });
      setParts((currentParts) => currentParts.filter((item) => item.id !== part.id));
      setSuccess(`${part.name} was deleted.`);
    } catch (requestError) {
      console.error('PC part deletion failed:', requestError);
      setError(requestError.response?.data?.message || 'Unable to delete this PC part. Please try again.');
    }
  };

  return (
    <section className="w-full">
      <div className="mx-auto max-w-5xl">
        {!isEditing && (
          <div className="mb-6 inline-flex rounded-full bg-gray-200/70 dark:bg-slate-800/80 p-1" role="tablist" aria-label="PC parts sections">
            {[['parts', 'Parts'], ['setups', 'Setups']].map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={view === value}
                onClick={() => setView(value)}
                className={`rounded-full px-5 py-2 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 ${
                  view === value ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm' : 'text-gray-500 dark:text-slate-400 hover:text-gray-800 dark:hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        <div hidden={view === 'setups' && !isEditing}>
        {!isEditing && (
          <div className="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-black text-gray-900 dark:text-slate-100 md:text-2xl">PC Parts</h2>
              <p className="mt-1 text-sm text-gray-500 dark:text-slate-400">Manage product images, 3D models and how parts fit together.</p>
            </div>
            <button
              type="button"
              onClick={() => openForm()}
              className="w-full rounded-2xl bg-indigo-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg transition hover:bg-indigo-700 sm:w-auto"
            >
              + Add PC Part
            </button>
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-700 dark:text-red-300" role="alert">
            {error}
            {!isEditing && (
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  fetchParts();
                }}
                className="ml-2 font-bold underline"
              >
                Try again
              </button>
            )}
          </div>
        )}
        {success && !isEditing && (
          <div className="mb-4 rounded-xl border border-green-200 dark:border-green-900/60 bg-green-50 dark:bg-green-950/40 p-4 text-sm text-green-700 dark:text-green-300" role="status">
            {success}
          </div>
        )}

        {isEditing ? (
          <form onSubmit={handleSave} onPaste={handlePaste} className="rounded-3xl border border-gray-100 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm md:p-8">
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-black text-gray-900 dark:text-slate-100 md:text-xl">
                  {formData.id ? 'Edit PC Part' : 'Add PC Part'}
                </h2>
                <p className="mt-1 text-sm text-gray-500 dark:text-slate-400">Upload an image and a binary glTF model.</p>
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

            <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
              <div className="space-y-5">
                <div>
                  <label htmlFor="pc-part-image" className="mb-2 block text-xs font-black uppercase tracking-wider text-gray-500 dark:text-slate-400">
                    Image (choose, drop or paste)
                  </label>
                  <ImageDropzone
                    id="pc-part-image"
                    previewUrl={imagePreview}
                    busy={imageBusy}
                    note={imageNote}
                    fileName={imageFile?.name || ''}
                    hasExisting={Boolean(formData.id)}
                    disabled={saving}
                    onFile={acceptImage}
                    onError={setError}
                  />
                </div>

                <div>
                  <label htmlFor="pc-part-model" className="mb-2 block text-xs font-black uppercase tracking-wider text-gray-500 dark:text-slate-400">
                    3D model (.glb; up to 10 MB)
                  </label>
                  <input
                    id="pc-part-model"
                    type="file"
                    accept=".glb,model/gltf-binary,application/octet-stream"
                    onChange={handleModelChange}
                    required={!formData.id}
                    disabled={saving}
                    className="w-full rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 p-3 text-sm text-gray-700 dark:text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:font-bold file:text-indigo-700"
                  />
                  {formData.id && (
                    <p className="mt-2 text-xs text-gray-500 dark:text-slate-400">
                      Leave this empty to keep the current model.
                    </p>
                  )}
                  {(modelFile?.name || formData.model_file) && (
                    <p className="mt-1 truncate text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                      {modelFile?.name || formData.model_file.split('/').pop()}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-5">
                <div>
                  <label htmlFor="pc-part-name" className="mb-2 block text-xs font-black uppercase tracking-wider text-gray-500 dark:text-slate-400">
                    Name
                  </label>
                  <input
                    id="pc-part-name"
                    type="text"
                    required
                    maxLength={200}
                    value={formData.name}
                    onChange={(event) => setFormData({ ...formData, name: event.target.value })}
                    disabled={saving}
                    className="w-full rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 p-4 font-bold text-gray-900 dark:text-slate-100 outline-none focus:border-indigo-500"
                    placeholder="e.g. GeForce RTX graphics card"
                  />
                </div>

                <div>
                  <label htmlFor="pc-part-type" className="mb-2 block text-xs font-black uppercase tracking-wider text-gray-500 dark:text-slate-400">
                    Part type
                  </label>
                  <select
                    id="pc-part-type"
                    value={formData.part_type}
                    onChange={(event) => updateForm({ part_type: event.target.value })}
                    disabled={saving}
                    className="w-full rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 p-4 text-gray-900 dark:text-slate-100 outline-none focus:border-indigo-500"
                  >
                    <option value="">Not set</option>
                    {PART_TYPES.map((type) => (
                      <option key={type.value} value={type.value}>{type.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="pc-part-category" className="mb-2 block text-xs font-black uppercase tracking-wider text-gray-500 dark:text-slate-400">
                    Category (optional)
                  </label>
                  <input
                    id="pc-part-category"
                    type="text"
                    maxLength={100}
                    value={formData.category}
                    onChange={(event) => setFormData({ ...formData, category: event.target.value })}
                    disabled={saving}
                    className="w-full rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 p-4 text-gray-900 dark:text-slate-100 outline-none focus:border-indigo-500"
                    placeholder="GPU, CPU, case..."
                  />
                </div>

                <div>
                  <label htmlFor="pc-part-price" className="mb-2 block text-xs font-black uppercase tracking-wider text-gray-500 dark:text-slate-400">
                    Price (KES)
                  </label>
                  <input
                    id="pc-part-price"
                    type="number"
                    min="0.01"
                    max="9999999.99"
                    step="0.01"
                    required
                    value={formData.price}
                    onChange={(event) => setFormData({ ...formData, price: event.target.value })}
                    disabled={saving}
                    className="w-full rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 p-4 text-gray-900 dark:text-slate-100 outline-none focus:border-indigo-500"
                    placeholder="e.g. 24999"
                  />
                </div>

                <div>
                  <label htmlFor="pc-part-stock" className="mb-2 block text-xs font-black uppercase tracking-wider text-gray-500 dark:text-slate-400">
                    Stock
                  </label>
                  <input
                    id="pc-part-stock"
                    type="number"
                    min="0"
                    max="100000"
                    step="1"
                    required
                    value={formData.stock}
                    onChange={(event) => setFormData({ ...formData, stock: event.target.value })}
                    disabled={saving}
                    className="w-full rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 p-4 text-gray-900 dark:text-slate-100 outline-none focus:border-indigo-500"
                    placeholder="e.g. 5"
                  />
                  <p className="mt-2 text-xs text-gray-500 dark:text-slate-400">
                    This part is sold through the store. Customers can buy it while stock is above 0, and orders
                    reduce this number automatically.
                  </p>
                </div>

                <div>
                  <label htmlFor="pc-part-description" className="mb-2 block text-xs font-black uppercase tracking-wider text-gray-500 dark:text-slate-400">
                    Description (optional)
                  </label>
                  <textarea
                    id="pc-part-description"
                    rows={6}
                    maxLength={1000}
                    value={formData.description}
                    onChange={(event) => setFormData({ ...formData, description: event.target.value })}
                    disabled={saving}
                    className="w-full resize-y rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 p-4 text-gray-900 dark:text-slate-100 outline-none focus:border-indigo-500"
                    placeholder="Add a short description."
                  />
                </div>

                <label className="flex items-center gap-3 rounded-xl bg-gray-50 dark:bg-slate-800 p-4 text-sm font-semibold text-gray-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={formData.is_active}
                    onChange={(event) => setFormData({ ...formData, is_active: event.target.checked })}
                    disabled={saving}
                    className="h-4 w-4 accent-indigo-600"
                  />
                  Show this part in the public 3D showcase
                </label>
              </div>
            </div>

            <SocketEditor
              form={formData}
              onChange={updateForm}
              disabled={saving}
              draftPart={draftPart}
              otherParts={otherParts}
            />

            {saving && (
              <div className="mt-6" role="status" aria-live="polite">
                <div className="mb-2 flex justify-between text-xs font-bold text-gray-500 dark:text-slate-400">
                  <span>Uploading files...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-slate-800">
                  <div className="h-full bg-indigo-600 transition-all" style={{ width: `${uploadProgress}%` }} />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="mt-6 w-full rounded-2xl bg-indigo-600 py-4 font-bold text-white shadow-lg transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-gray-300 dark:disabled:bg-slate-700"
            >
              {saving ? 'Saving...' : formData.id ? 'Save Changes' : 'Add PC Part'}
            </button>
          </form>
        ) : loading ? (
          <div className="py-12 text-center text-sm font-semibold text-gray-400 dark:text-slate-500" role="status">
            Loading PC parts...
          </div>
        ) : filteredParts.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-6 py-12 text-center">
            <h3 className="font-bold text-gray-800 dark:text-slate-100">
              {parts.length ? 'No matching PC parts.' : 'No PC parts added yet.'}
            </h3>
            {!parts.length && (
              <p className="mt-2 text-sm text-gray-500 dark:text-slate-400">
                Add an image and a .glb model to publish the first component.
              </p>
            )}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredParts.map((part) => {
              const imageUrl = getImageUrl(part.image);
              return (
                <article key={part.id} className="overflow-hidden rounded-2xl border border-gray-100 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
                  <div className="relative aspect-[4/3] bg-gray-50 dark:bg-slate-800">
                    <Image
                      loader={localImageLoader}
                      src={imageUrl}
                      alt={part.name}
                      fill
                      sizes="(max-width: 640px) 90vw, (max-width: 1024px) 45vw, 30vw"
                      unoptimized={isRemoteImageSource(imageUrl)}
                      className="object-contain p-3"
                    />
                  </div>
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="truncate font-bold text-gray-900 dark:text-slate-100">{part.name}</h3>
                        <p className="mt-1 text-xs text-gray-500 dark:text-slate-400">
                          {PART_TYPE_LABELS[part.part_type] || part.category || 'PC component'}
                          {part.sockets?.length ? ` · ${part.sockets.length} sockets` : ''}
                        </p>
                        <p className="mt-2 text-sm font-black text-indigo-600 dark:text-indigo-400">
                          KES {Number(part.price).toLocaleString('en-KE')}
                          <span className="ml-2 text-xs font-semibold text-gray-500 dark:text-slate-400">
                            {part.stock === null || part.stock === undefined ? 'No store listing' : `${part.stock} in stock`}
                          </span>
                        </p>
                      </div>
                      <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-black uppercase ${
                        part.is_active ? 'bg-green-50 dark:bg-green-950/40 text-green-700 dark:text-green-300' : 'bg-gray-100 dark:bg-slate-800 text-gray-500 dark:text-slate-400'
                      }`}>
                        {part.is_active ? 'Active' : 'Hidden'}
                      </span>
                    </div>
                    <div className="mt-4 flex gap-2">
                      <button
                        type="button"
                        onClick={() => openForm(part)}
                        className="flex-1 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 px-3 py-2.5 text-sm font-bold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-950/70"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(part)}
                        className="flex-1 rounded-xl bg-red-50 dark:bg-red-950/40 px-3 py-2.5 text-sm font-bold text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/60"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
        </div>

        {/* Always mounted so an unsaved setup survives switching tabs. */}
        <div hidden={view !== 'setups' || isEditing}>
          <SetupsManager parts={parts} getAuthHeaders={getAuthHeaders} search={search} />
        </div>
      </div>
    </section>
  );
};

export default PcPartsManager;
