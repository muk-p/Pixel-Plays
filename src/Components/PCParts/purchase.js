// Buying helpers. PC parts have independent stock and order lines.

export const getAvailability = (part) => {
  if (part.stock === null || part.stock === undefined) {
    return { state: 'unlisted', stock: 0, canBuy: false, label: 'Not available to buy online yet' };
  }
  if (part.stock <= 0) {
    return { state: 'soldout', stock: 0, canBuy: false, label: 'Sold out' };
  }
  if (part.stock <= 5) {
    return { state: 'low', stock: part.stock, canBuy: true, label: `Only ${part.stock} left` };
  }
  return { state: 'in', stock: part.stock, canBuy: true, label: 'In stock' };
};

// The same item shape the shopping product page puts in the cart.
export const toCartItem = (part, quantity = 1) => ({
  id: part.id,
  pcPartId: part.id,
  cartKey: `pc-part:${part.id}`,
  name: part.name,
  brand: null,
  category: 'PC Parts',
  price: Number(part.price),
  stock: part.stock,
  image_url: part.image,
  quantity,
});

// Groups scene items into parts with how many of each are needed (four RAM sticks = 4).
export const bundleParts = (items) => {
  const bundle = new Map();
  items.forEach((item) => {
    const entry = bundle.get(item.part.id);
    if (entry) entry.quantity += 1;
    else bundle.set(item.part.id, { part: item.part, quantity: 1 });
  });
  return [...bundle.values()];
};

// Lists parts in a bundle that cannot be bought in the quantity needed.
export const bundleProblems = (bundle) => (
  bundle.flatMap(({ part, quantity }) => {
    const availability = getAvailability(part);
    if (!availability.canBuy) return [`${part.name}: ${availability.label.toLowerCase()}`];
    if (quantity > availability.stock) {
      return [`${part.name}: needs ${quantity}, only ${availability.stock} in stock`];
    }
    return [];
  })
);

export const scrollToElement = (node) => {
  if (!node || typeof window === 'undefined') return;
  const reduceMotion = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  node.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
};
