import { socketAccepts, whyNotAccepted } from './compat';

// Pure helpers for setup items. No three.js in this file, so it is safe to import
// from pages and forms without pulling the 3D library into the main bundle.
//
// A "scene item" has this shape:
//   { key, part, parentKey, socketName, offset }
// Root items (parentKey null) are placed by `offset` ({ position, rotation_y }).
// Child items plug their part's anchor into `socketName` on the parent part.

export const num = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export const vec3 = (value) => (
  Array.isArray(value) ? [num(value[0]), num(value[1]), num(value[2])] : [0, 0, 0]
);

export const normalizeApiItems = (items) => (
  (Array.isArray(items) ? items : [])
    .filter((item) => item?.part)
    .map((item) => ({
      key: String(item.id),
      part: item.part,
      parentKey: item.parent_item_id === null || item.parent_item_id === undefined
        ? null
        : String(item.parent_item_id),
      socketName: item.socket_name || null,
      offset: item.offset || null,
    }))
);

// One part shown on its own, centred (the anchor is ignored so it is not shifted).
export const singlePartItems = (part, modelOverride = null) => (
  part
    ? [{
      key: `single-${part.id ?? 'draft'}`,
      part: modelOverride ? { ...part, model_file: modelOverride } : part,
      parentKey: null,
      socketName: null,
      offset: { free: true },
    }]
    : []
);

export const sumPrice = (items) => (
  items.reduce((total, item) => total + num(item.part?.price), 0)
);

export const itemDepth = (items, key) => {
  const byKey = new Map(items.map((item) => [item.key, item]));
  let depth = 0;
  let current = byKey.get(key);
  while (current?.parentKey && depth < 20) {
    current = byKey.get(current.parentKey);
    depth += 1;
  }
  return depth;
};

export const getSockets = (part) => (Array.isArray(part?.sockets) ? part.sockets : []);

// Sockets on an item's part that no other item is plugged into.
export const freeSockets = (items, item) => {
  const taken = new Set(
    items.filter((other) => other.parentKey === item.key).map((other) => other.socketName)
  );
  return getSockets(item.part).filter((socket) => !taken.has(socket.name));
};

// Parts that fit a socket (matching type, and every tag the socket requires).
export const partsThatFit = (parts, socket) => parts.filter((part) => socketAccepts(socket, part));

// Problems the manager should see before saving: missing sockets, wrong socket types.
export const findIssues = (items) => {
  const byKey = new Map(items.map((item) => [item.key, item]));
  const issues = [];

  items.forEach((item) => {
    if (!item.parentKey) return;
    const parent = byKey.get(item.parentKey);
    if (!parent) {
      issues.push(`${item.part.name} is attached to a part that is no longer in the setup.`);
      return;
    }
    const socket = getSockets(parent.part).find((entry) => entry.name === item.socketName);
    if (!socket) {
      issues.push(`${parent.part.name} has no socket named "${item.socketName}" for ${item.part.name}.`);
    } else if (!socketAccepts(socket, item.part)) {
      issues.push(`${item.part.name} does not fit the ${socket.name} socket on ${parent.part.name}. ${whyNotAccepted(socket, item.part)}`.trim());
    }
  });
  return issues;
};
