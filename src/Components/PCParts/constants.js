import { API_ENDPOINTS } from '../../config/api';

export const PART_TYPES = [
  { value: 'case', label: 'Case' },
  { value: 'motherboard', label: 'Motherboard' },
  { value: 'cpu', label: 'Processor (CPU)' },
  { value: 'cooler', label: 'CPU cooler' },
  { value: 'ram', label: 'Memory (RAM)' },
  { value: 'gpu', label: 'Graphics card (GPU)' },
  { value: 'psu', label: 'Power supply' },
  { value: 'storage', label: 'Storage' },
  { value: 'monitor', label: 'Monitor' },
  { value: 'keyboard', label: 'Keyboard' },
  { value: 'mouse', label: 'Mouse' },
  { value: 'desk', label: 'Desk' },
  { value: 'other', label: 'Other' },
];

export const PART_TYPE_LABELS = Object.fromEntries(PART_TYPES.map((type) => [type.value, type.label]));

// Socket types are free text so the shop can be as specific as it needs
// (for example cpu_socket_am5). These are the suggestions offered in the editor.
export const SOCKET_TYPE_SUGGESTIONS = [
  'mobo_tray',
  'cpu_socket',
  'cooler_mount',
  'ram_slot',
  'pcie_x16',
  'm2_slot',
  'psu_bay',
  'drive_bay',
  'desk_surface',
];

// The socket type each kind of part usually plugs into.
export const SUGGESTED_ANCHOR_TYPE = {
  case: 'desk_surface',
  motherboard: 'mobo_tray',
  cpu: 'cpu_socket',
  cooler: 'cooler_mount',
  ram: 'ram_slot',
  gpu: 'pcie_x16',
  psu: 'psu_bay',
  storage: 'drive_bay',
  monitor: 'desk_surface',
  keyboard: 'desk_surface',
  mouse: 'desk_surface',
};

// Sockets each kind of part usually offers. Positions are set per model in the editor.
export const SUGGESTED_SOCKETS = {
  case: [
    { name: 'motherboard_tray', type: 'mobo_tray' },
    { name: 'psu_bay', type: 'psu_bay' },
    { name: 'drive_bay_1', type: 'drive_bay' },
  ],
  motherboard: [
    { name: 'cpu', type: 'cpu_socket' },
    { name: 'dimm_1', type: 'ram_slot' },
    { name: 'dimm_2', type: 'ram_slot' },
    { name: 'pcie_1', type: 'pcie_x16' },
    { name: 'm2_1', type: 'm2_slot' },
  ],
  cpu: [{ name: 'cooler', type: 'cooler_mount' }],
  desk: [
    { name: 'tower', type: 'desk_surface' },
    { name: 'monitor', type: 'desk_surface' },
    { name: 'keyboard', type: 'desk_surface' },
    { name: 'mouse', type: 'desk_surface' },
  ],
};

const SETUPS_BASE = `${API_ENDPOINTS.PC_PARTS.LIST}/setups`;

export const SETUP_ENDPOINTS = {
  LIST: SETUPS_BASE,
  ADMIN_LIST: `${SETUPS_BASE}/admin`,
  CREATE: SETUPS_BASE,
  UPDATE: (id) => `${SETUPS_BASE}/${id}`,
  DELETE: (id) => `${SETUPS_BASE}/${id}`,
};

export const formatKes = (value) => `KES ${Number(value || 0).toLocaleString('en-KE')}`;
