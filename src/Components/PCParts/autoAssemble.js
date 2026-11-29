// Turns "the parts a customer picked" into a connected 3D build.
//
// Input:  picks   [{ uid, part, target? }]   target = { parentUid, socketName } when the customer
//                                              chose a specific slot
//         catalog every part in the shop (used for suggestions and the open-slot lists)
// Output: items       scene items for the 3D viewer (see items.js), parents before children
//         unplaced    picks that cannot attach, each with a reason and suggested parts
//         openSockets free sockets on the build, each with the parts that would fit
//
// No three.js in here, so it is cheap to import and easy to test.
import { socketAccepts, whyNotAccepted } from './compat';
import { getSockets } from './items';

const ROOT_SPACING = 0.7; // metres between base parts when there is no desk or case to hold them
const MAX_PICKS = 40;

// Words in a socket's name that suggest which part belongs there. Only used to choose between
// several sockets that all accept the part (a monitor goes to the "monitor" spot on a desk,
// not simply the first desk slot).
const NAME_HINTS = {
  case: ['tower', 'case'],
  motherboard: ['tray', 'mobo', 'motherboard'],
  cpu: ['cpu', 'processor'],
  cooler: ['cooler', 'fan'],
  ram: ['dimm', 'ram', 'memory'],
  gpu: ['pcie', 'gpu', 'graphics'],
  psu: ['psu', 'power'],
  storage: ['m2', 'nvme', 'drive', 'ssd', 'bay'],
  monitor: ['monitor', 'display', 'screen'],
  keyboard: ['keyboard'],
  mouse: ['mouse'],
};

const slotScore = (socket, part) => {
  const name = String(socket.name || '').toLowerCase();
  const hints = [part.part_type, ...(NAME_HINTS[part.part_type] || [])].filter(Boolean);
  return hints.some((hint) => name.includes(hint)) ? 1 : 0;
};

const slotKey = (uid, socketName) => `${uid}::${socketName}`;

export function autoAssemble(picks, catalog = []) {
  const list = (Array.isArray(picks) ? picks : []).filter((pick) => pick?.part).slice(0, MAX_PICKS);
  const placed = []; // { pick, parentUid, socketName, offset }
  const used = new Set();
  const remaining = [...list];

  const takeOut = (pick) => remaining.splice(remaining.indexOf(pick), 1);
  const freeSocketsOf = (entry) => getSockets(entry.pick.part).filter(
    (socket) => !used.has(slotKey(entry.pick.uid, socket.name))
  );
  // True when `host` has any socket of the type `child` plugs into, whatever its tags or whether it is
  // taken. That is what decides if a part is a base: a CPU that does not fit the picked motherboard is
  // reported as not fitting, rather than being shown on its own next to the build.
  const offersType = (host, child) => getSockets(host.part).some((socket) => socket.type === child.part.anchor?.type);

  // 1. Base parts: nothing for them to plug into. A case or desk has no plug-in point; if none was
  //    picked, a part is a base when no other pick has a socket of its type (a lone motherboard, a monitor).
  let bases = list.filter((pick) => !pick.part.anchor?.type);
  if (!bases.length && list.length) {
    bases = list.filter((pick) => !list.some((other) => other !== pick && offersType(other, pick)));
    if (!bases.length) {
      // Parts that only fit each other: start from the one with the most sockets.
      bases = [[...list].sort((a, b) => getSockets(b.part).length - getSockets(a.part).length)[0]];
    }
  }
  bases.forEach((pick, index) => {
    const x = (index - (bases.length - 1) / 2) * ROOT_SPACING;
    placed.push({ pick, parentUid: null, socketName: null, offset: { position: [x, 0, 0], rotation_y: 0 } });
    takeOut(pick);
  });

  // 2. Everything else snaps into a free compatible socket on something already placed.
  const bestSlot = (pick) => {
    let best = null;
    placed.forEach((host) => {
      freeSocketsOf(host).forEach((socket) => {
        if (!socketAccepts(socket, pick.part)) return;
        const score = slotScore(socket, pick.part);
        if (!best || score > best.score) best = { host, socket, score }; // earlier slots win ties
      });
    });
    return best;
  };

  const tryPlace = (pick, honorTargets) => {
    let slot = null;
    if (honorTargets && pick.target) {
      const host = placed.find((entry) => entry.pick.uid === pick.target.parentUid);
      if (!host) return false; // the part it was meant for is not in the build (yet)
      const socket = freeSocketsOf(host).find(
        (candidate) => candidate.name === pick.target.socketName && socketAccepts(candidate, pick.part)
      );
      if (socket) slot = { host, socket };
    }
    slot = slot || bestSlot(pick);
    if (!slot) return false;

    placed.push({ pick, parentUid: slot.host.pick.uid, socketName: slot.socket.name, offset: null });
    used.add(slotKey(slot.host.pick.uid, slot.socket.name));
    takeOut(pick);
    return true;
  };

  const settle = (honorTargets) => {
    let progress = true;
    while (progress) {
      progress = false;
      // Parts the customer sent to a specific slot go first so nothing else takes that slot.
      const order = [...remaining].sort((a, b) => Number(Boolean(b.target)) - Number(Boolean(a.target)));
      order.forEach((pick) => {
        if (remaining.includes(pick) && tryPlace(pick, honorTargets)) progress = true;
      });
    }
  };
  settle(true);
  settle(false); // picks whose chosen slot could not be used fall back to the best free one

  // 3. Explain whatever could not attach.
  const providersOf = (pick) => catalog
    .filter((candidate) => candidate.id !== pick.part.id
      && getSockets(candidate).some((socket) => socketAccepts(socket, pick.part)))
    .slice(0, 3);

  const explain = (pick) => {
    const type = pick.part.anchor?.type;
    const sameType = placed.flatMap((entry) => getSockets(entry.pick.part)
      .filter((socket) => socket.type === type)
      .map((socket) => ({ entry, socket })));

    if (!sameType.length) {
      return { reason: `needs a ${type} socket`, suggestions: providersOf(pick) };
    }
    const free = sameType.filter(({ entry, socket }) => !used.has(slotKey(entry.pick.uid, socket.name)));
    if (!free.length) {
      return { reason: `every ${type} socket is already in use`, suggestions: providersOf(pick) };
    }
    const { entry, socket } = free[0];
    return {
      reason: `does not fit ${entry.pick.part.name} (${whyNotAccepted(socket, pick.part)
        .replace(`${pick.part.name} `, '')})`,
      suggestions: providersOf(pick),
    };
  };

  const unplaced = remaining.map((pick) => ({ pick, ...explain(pick) }));

  const openSockets = placed.flatMap((entry) => freeSocketsOf(entry).map((socket) => ({
    hostUid: entry.pick.uid,
    hostName: entry.pick.part.name,
    socket,
    candidates: catalog.filter((candidate) => socketAccepts(socket, candidate)),
  })));

  return {
    items: placed.map((entry) => ({
      key: entry.pick.uid,
      part: entry.pick.part,
      parentKey: entry.parentUid,
      socketName: entry.socketName,
      offset: entry.offset,
    })),
    unplaced,
    openSockets,
  };
}
