"use client";

import React, { useRef, useState } from 'react';
import Image from 'next/image';
import localImageLoader, { isRemoteImageSource } from '../../../config/ImageLoader';
import { findImageFile, readClipboardImage } from './imageIntake';

const buttonClass = 'rounded-lg bg-gray-100 dark:bg-slate-800 px-3 py-2 text-xs font-bold text-gray-700 dark:text-slate-300 transition hover:bg-gray-200 dark:hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 disabled:cursor-not-allowed disabled:opacity-60';

/**
 * Image picker for the PC part form: choose a file, drop one, press Ctrl/Cmd+V anywhere on
 * the form (handled by the form), or use "Paste from clipboard". The file input is
 * deliberately not `required`: a pasted image never fills it, and the form checks
 * for an image itself before saving.
 */
export default function ImageDropzone({
  id, previewUrl, busy, note, fileName, disabled, hasExisting, onFile, onError,
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = (event) => {
    event.preventDefault();
    setDragging(false);
    if (disabled || busy) return;

    const file = findImageFile(event.dataTransfer?.files);
    if (file) onFile(file);
    else onError('Drop an image file (JPG, PNG, WebP, GIF, BMP or AVIF).');
  };

  const handleClipboardButton = async () => {
    try {
      const file = await readClipboardImage();
      if (file) onFile(file);
      else onError('No image found on your clipboard. Copy an image first, then try again.');
    } catch (error) {
      onError(
        error?.message === 'CLIPBOARD_UNSUPPORTED' || error?.name === 'NotAllowedError'
          ? 'Your browser would not let this page read the clipboard. Press Ctrl+V (Cmd+V on a Mac) while this form is open instead.'
          : 'The clipboard could not be read. Press Ctrl+V (Cmd+V on a Mac) while this form is open instead.'
      );
    }
  };

  const handleInputChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) onFile(file);
  };

  return (
    <div>
      <div
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled && !busy) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed transition-colors ${
          dragging ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/50' : 'border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800'
        }`}
      >
        {previewUrl ? (
          <Image
            loader={localImageLoader}
            src={previewUrl}
            alt="PC part image preview"
            fill
            sizes="(max-width: 768px) 90vw, 40vw"
            unoptimized={isRemoteImageSource(previewUrl)}
            className="object-contain p-3"
          />
        ) : (
          <span className="px-5 text-center text-sm font-semibold text-gray-400 dark:text-slate-500">
            Drop an image here, or paste one with Ctrl+V.
          </span>
        )}
        {busy && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/80 dark:bg-slate-900/80" role="status">
            <span className="text-sm font-bold text-indigo-600 dark:text-indigo-400">Preparing image...</span>
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={disabled || busy} onClick={() => inputRef.current?.click()} className={buttonClass}>
          Choose file
        </button>
        <button type="button" disabled={disabled || busy} onClick={handleClipboardButton} className={buttonClass}>
          Paste from clipboard
        </button>
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept="image/*,.jpg,.jpeg,.png,.webp,.gif,.bmp,.avif"
          onChange={handleInputChange}
          disabled={disabled}
          aria-label="Choose a PC part image"
          className="sr-only"
          tabIndex={-1}
        />
      </div>

      <div aria-live="polite" className="mt-2 space-y-1 text-xs">
        {hasExisting && !fileName && <p className="text-gray-500 dark:text-slate-400">Leave this alone to keep the current image.</p>}
        {fileName && <p className="truncate font-semibold text-indigo-600 dark:text-indigo-400">{fileName}</p>}
        {note && <p className="font-semibold text-emerald-700 dark:text-emerald-300">{note}</p>}
        <p className="text-gray-500 dark:text-slate-400">
          Any common image works: it is converted and shrunk to fit 2 MB automatically.
        </p>
      </div>
    </div>
  );
}
