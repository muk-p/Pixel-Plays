// Getting an image into the PC part form from anywhere: file picker, drag and drop,
// Ctrl/Cmd+V, or the "Paste from clipboard" button.
//
// Whatever comes in is turned into something the server accepts (JPG, PNG or WebP,
// up to 2 MB). Large or unusual images (retina screenshots, GIF, BMP, AVIF...) are
// converted and shrunk in the browser instead of being rejected.

const MAX_BYTES = 2 * 1024 * 1024;
const MAX_DIMENSION = 1600;
const SERVER_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const EXTENSION_BY_TYPE = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const LABEL_BY_TYPE = { 'image/jpeg': 'JPG', 'image/png': 'PNG', 'image/webp': 'WebP' };
const IMAGE_NAME_PATTERN = /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif|tiff?)$/i;

const looksLikeImage = (file) => Boolean(
  file && ((file.type && file.type.startsWith('image/')) || IMAGE_NAME_PATTERN.test(file.name || ''))
);

export const findImageFile = (files) => Array.from(files || []).find(looksLikeImage) || null;

// Images copied from a web page or screenshot tool arrive in clipboardData.items;
// files copied in Explorer or Finder arrive in clipboardData.files.
export const imageFromClipboard = (clipboardData) => {
  if (!clipboardData) return null;

  const fromFiles = findImageFile(clipboardData.files);
  if (fromFiles) return fromFiles;

  for (const item of Array.from(clipboardData.items || [])) {
    if (item.kind === 'file' && item.type.startsWith('image/')) {
      const file = item.getAsFile();
      if (file) return file;
    }
  }
  return null;
};

export const clipboardHasText = (clipboardData) => (
  Boolean(clipboardData?.getData?.('text/plain')?.trim())
);

// Used by the "Paste from clipboard" button (needs a secure page and the user's permission).
export const readClipboardImage = async () => {
  if (!navigator.clipboard?.read) throw new Error('CLIPBOARD_UNSUPPORTED');

  const entries = await navigator.clipboard.read();
  for (const entry of entries) {
    const type = entry.types.find((entryType) => entryType.startsWith('image/'));
    if (type) {
      const blob = await entry.getType(type);
      return new File([blob], `pasted-image.${EXTENSION_BY_TYPE[type] || 'png'}`, { type });
    }
  }
  return null;
};

const loadImage = async (file) => {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file);
    } catch {
      // Fall back to an <img> element below.
    }
  }

  const url = URL.createObjectURL(file);
  try {
    return await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('decode failed'));
      image.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
};

const sizeOf = (source) => [source.naturalWidth || source.width, source.naturalHeight || source.height];

const render = (source, [width, height], scale, type, quality) => {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext('2d');
  if (type === 'image/jpeg') {
    // JPG has no transparency, so a transparent PNG would turn black without this.
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
};

/**
 * Returns { file, note }. `file` is ready to upload; `note` says what was changed ('' if nothing).
 * Throws an Error with a message that is safe to show the user.
 */
export const prepareImageFile = async (file) => {
  if (SERVER_TYPES.includes(file.type) && file.size <= MAX_BYTES) {
    const hasValidName = /\.(jpe?g|png|webp)$/i.test(file.name || '');
    return {
      file: hasValidName
        ? file
        : new File([file], `pc-part-${Date.now()}.${EXTENSION_BY_TYPE[file.type]}`, { type: file.type }),
      note: '',
    };
  }

  let source;
  try {
    source = await loadImage(file);
  } catch {
    throw new Error('This image could not be read by your browser. Try a PNG, JPG or WebP picture.');
  }

  const size = sizeOf(source);
  let scale = Math.min(1, MAX_DIMENSION / Math.max(size[0], size[1]));
  let type = 'image/webp';
  let quality = 0.9;
  let blob = null;

  for (let attempt = 0; attempt < 10; attempt += 1) {
    blob = await render(source, size, scale, type, quality);
    if (blob && type === 'image/webp' && blob.type !== 'image/webp') {
      // This browser cannot write WebP, so use JPG.
      type = 'image/jpeg';
      blob = await render(source, size, scale, type, quality);
    }
    if (!blob || blob.size <= MAX_BYTES) break;
    if (quality > 0.55) quality -= 0.1;
    else scale *= 0.85;
  }
  source.close?.();

  if (!blob || blob.size > MAX_BYTES) {
    throw new Error('This image is still over 2 MB after shrinking it. Try a smaller picture.');
  }

  const extension = EXTENSION_BY_TYPE[blob.type] || 'jpg';
  const prepared = new File([blob], `pc-part-${Date.now()}.${extension}`, { type: blob.type });
  const resized = scale < 1;
  const converted = file.type !== blob.type;
  const megabytes = (blob.size / (1024 * 1024)).toFixed(1);
  const action = converted
    ? `Converted to ${LABEL_BY_TYPE[blob.type] || extension.toUpperCase()}${resized ? ' and resized' : ''}`
    : resized ? 'Resized' : 'Compressed';

  return { file: prepared, note: `${action} to ${megabytes} MB so it fits the 2 MB limit.` };
};
