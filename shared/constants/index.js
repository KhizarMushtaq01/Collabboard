// ── Plans ─────────────────────────────────────────────────────────────────────
const PLANS = {
  FREE: 'free',
  PRO: 'pro',
  TEAM: 'team',
};

const PLAN_LIMITS = {
  free: { boards: 3, collaboratorsPerBoard: 5, storageMB: 1024 },
  pro: { boards: Infinity, collaboratorsPerBoard: 50, storageMB: 51200 },
  team: { boards: Infinity, collaboratorsPerBoard: Infinity, storageMB: 256000 },
};

// ── Roles ─────────────────────────────────────────────────────────────────────
const BOARD_ROLES = {
  OWNER: 'owner',
  ADMIN: 'admin',
  EDITOR: 'editor',
  VIEWER: 'viewer',
};

const TEAM_ROLES = {
  OWNER: 'owner',
  ADMIN: 'admin',
  EDITOR: 'editor',
  VIEWER: 'viewer',
};

// ── Canvas tools ──────────────────────────────────────────────────────────────
const CANVAS_TOOLS = ['select', 'pan', 'pen', 'rect', 'circle', 'line', 'text', 'sticky', 'arrow', 'eraser', 'image'];

// ── Notification types ────────────────────────────────────────────────────────
const NOTIFICATION_TYPES = {
  BOARD_INVITE: 'board_invite',
  BOARD_SHARED: 'board_shared',
  TEAM_INVITE: 'team_invite',
  COMMENT: 'comment',
  MENTION: 'mention',
  PAYMENT: 'payment',
  SYSTEM: 'system',
};

// ── API base paths ────────────────────────────────────────────────────────────
const API_PATHS = {
  AUTH: '/api/auth',
  USERS: '/api/users',
  BOARDS: '/api/boards',
  NOTES: '/api/notes',
  TEAMS: '/api/teams',
  PAYMENTS: '/api/payments',
  ADMIN: '/api/admin',
  UPLOADS: '/api/uploads',
};

// ── Socket events ─────────────────────────────────────────────────────────────
const SOCKET_EVENTS = {
  // Board
  BOARD_JOIN: 'board:join',
  BOARD_LEAVE: 'board:leave',
  BOARD_PRESENCE: 'board:presence',
  BOARD_USER_JOINED: 'board:user-joined',
  BOARD_USER_LEFT: 'board:user-left',
  BOARD_STATE: 'board:state',
  // Canvas
  CANVAS_UPDATE: 'canvas:update',
  CANVAS_SAVE: 'canvas:save',
  CANVAS_SAVED: 'canvas:saved',
  // Cursor
  CURSOR_MOVE: 'cursor:move',
  // Objects
  OBJECT_LOCK: 'object:lock',
  OBJECT_LOCKED: 'object:locked',
  OBJECT_UNLOCK: 'object:unlock',
  OBJECT_UNLOCKED: 'object:unlocked',
  // Chat
  CHAT_MESSAGE: 'chat:message',
};

// ── Error messages ────────────────────────────────────────────────────────────
const ERRORS = {
  UNAUTHORIZED: 'Not authenticated. Please log in.',
  FORBIDDEN: 'You do not have permission to perform this action.',
  NOT_FOUND: 'The requested resource was not found.',
  VALIDATION: 'Validation failed. Please check your input.',
  SERVER: 'An unexpected error occurred. Please try again.',
  RATE_LIMIT: 'Too many requests. Please slow down.',
};

module.exports = {
  PLANS,
  PLAN_LIMITS,
  BOARD_ROLES,
  TEAM_ROLES,
  CANVAS_TOOLS,
  NOTIFICATION_TYPES,
  API_PATHS,
  SOCKET_EVENTS,
  ERRORS,
};
