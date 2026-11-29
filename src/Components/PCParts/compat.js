// Compatibility between a socket and a part's plug-in point (anchor).
//
// A part fits a socket when:
//   1. the part's anchor type equals the socket type (for example pcie_x16), AND
//   2. the part's anchor tags include every tag the socket requires (for example am5, ddr5).
// Sockets with no required tags accept any part of the right type, so parts saved before tags
// existed keep working. The server applies the same rule when a setup is saved.

export const TAG_PATTERN = /^[a-z0-9_-]{1,30}$/i;
export const MAX_TAGS = 10;

// "AM5, ddr5 , am5" -> ['am5', 'ddr5']
export const parseTags = (text) => {
  const list = Array.isArray(text) ? text : String(text || '').split(/[,;\n]/);
  const tags = [];
  list.forEach((entry) => {
    const tag = String(entry).trim().toLowerCase();
    if (tag && !tags.includes(tag)) tags.push(tag);
  });
  return tags;
};

export const missingTags = (socket, part) => {
  const have = Array.isArray(part?.anchor?.tags) ? part.anchor.tags : [];
  return (Array.isArray(socket?.requires) ? socket.requires : []).filter((tag) => !have.includes(tag));
};

export const socketAccepts = (socket, part) => {
  const type = part?.anchor?.type;
  return Boolean(type) && type === socket?.type && missingTags(socket, part).length === 0;
};

// Human wording for why a part does not fit a socket ('' when it does).
export const whyNotAccepted = (socket, part) => {
  const type = part?.anchor?.type;
  if (!type) return `${part?.name || 'This part'} has no plug-in point.`;
  if (type !== socket?.type) return `${part.name} plugs into ${type}, not ${socket?.type}.`;
  const lacking = missingTags(socket, part);
  return lacking.length ? `${part.name} is missing: ${lacking.join(', ')}.` : '';
};
