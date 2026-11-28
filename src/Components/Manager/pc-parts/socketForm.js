// Form-state helpers for the socket editor. Numbers are kept as text while typing
// (so "-" and "0." work in inputs) and converted when previewing or saving.

const SOCKET_NAME_PATTERN = /^[a-z0-9_-]{1,40}$/i;
const SOCKET_TYPE_PATTERN = /^[a-z0-9_]{1,40}$/i;

const text = (value) => {
  const parsed = Number(value);
  return String(Number.isFinite(parsed) ? parsed : 0);
};

const textVector = (value) => (
  Array.isArray(value) ? [text(value[0]), text(value[1]), text(value[2])] : ['0', '0', '0']
);

export const toNumber = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export const toNumberVector = (value) => (
  Array.isArray(value) ? [toNumber(value[0]), toNumber(value[1]), toNumber(value[2])] : [0, 0, 0]
);

const isNumberText = (value) => String(value).trim() !== '' && Number.isFinite(Number(value));

export const toEditorSockets = (sockets) => (
  (Array.isArray(sockets) ? sockets : []).map((socket) => ({
    name: socket.name || '',
    type: socket.type || '',
    position: textVector(socket.position),
    rotation: textVector(socket.rotation),
  }))
);

export const toEditorAnchor = (anchor) => (
  anchor?.type
    ? { type: anchor.type, position: textVector(anchor.position), rotation: textVector(anchor.rotation) }
    : null
);

export const newSocket = (name = '', type = '') => ({
  name,
  type,
  position: ['0', '0', '0'],
  rotation: ['0', '0', '0'],
});

export const serializeSockets = (sockets) => sockets.map((socket) => ({
  name: socket.name.trim(),
  type: socket.type.trim().toLowerCase(),
  position: toNumberVector(socket.position),
  rotation: toNumberVector(socket.rotation),
}));

export const serializeAnchor = (anchor) => (
  anchor
    ? {
      type: anchor.type.trim().toLowerCase(),
      position: toNumberVector(anchor.position),
      rotation: toNumberVector(anchor.rotation),
    }
    : null
);

// Returns an error message, or '' when the socket settings are fine to save.
export const validateSocketForm = ({ sockets, anchor, model_scale: modelScale }) => {
  if (!isNumberText(modelScale) || Number(modelScale) <= 0) {
    return 'Model scale must be a number greater than 0.';
  }

  if (anchor) {
    if (!SOCKET_TYPE_PATTERN.test(anchor.type.trim())) {
      return 'Choose a socket type for where this part plugs in (letters, numbers and underscores).';
    }
    if (![...anchor.position, ...anchor.rotation].every(isNumberText)) {
      return 'The plug-in point needs a number in every position and rotation field.';
    }
  }

  const seen = new Set();
  for (const socket of sockets) {
    const name = socket.name.trim();
    if (!SOCKET_NAME_PATTERN.test(name)) {
      return 'Socket names use letters, numbers, dashes or underscores (up to 40 characters).';
    }
    if (!SOCKET_TYPE_PATTERN.test(socket.type.trim())) {
      return `Socket "${name}" needs a type such as pcie_x16.`;
    }
    if (seen.has(name.toLowerCase())) return `Socket name "${name}" is used more than once.`;
    seen.add(name.toLowerCase());
    if (![...socket.position, ...socket.rotation].every(isNumberText)) {
      return `Socket "${name}" needs a number in every position and rotation field.`;
    }
  }
  return '';
};
