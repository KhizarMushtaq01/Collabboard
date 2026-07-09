const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Board = require('../models/Board');
const logger = require('../config/logger');

// In-memory room presence: { boardId: { userId: { name, avatar, color, cursor } } }
const boardPresence = new Map();

const CURSOR_COLORS = ['#6366F1', '#EC4899', '#F59E0B', '#10B981', '#3B82F6', '#8B5CF6', '#EF4444', '#14B8A6'];

let io;

const initSocket = (server) => {
  io = new Server(server, {
    cors: {
      origin: process.env.CLIENT_URL,
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  // ── Auth middleware for socket ──────────────────────────────────────────────
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.split(' ')[1];

      if (token) {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        socket.user = await User.findById(decoded.id).select('name avatar email _id');
      } else {
        // Anonymous guest
        socket.user = {
          _id: `guest_${socket.id}`,
          name: `Guest ${Math.floor(Math.random() * 1000)}`,
          avatar: null,
          isGuest: true,
        };
      }
      next();
    } catch (err) {
      socket.user = { _id: `guest_${socket.id}`, name: 'Guest', isGuest: true };
      next();
    }
  });

  io.on('connection', (socket) => {
    logger.info(`Socket connected: ${socket.id} (${socket.user?.name})`);

    // ── Join Board Room ───────────────────────────────────────────────────────
    socket.on('board:join', async ({ boardId }) => {
      if (!boardId) return;

      // Verify board access
      const board = await Board.findById(boardId).catch(() => null);
      if (!board) return socket.emit('error', { message: 'Board not found.' });

      if (!board.isPublic && !socket.user.isGuest) {
        const role = board.getUserRole(socket.user._id);
        if (!role) return socket.emit('error', { message: 'Access denied.' });
      }

      socket.join(boardId);
      socket.currentBoardId = boardId;

      // Add to presence
      if (!boardPresence.has(boardId)) boardPresence.set(boardId, new Map());
      const room = boardPresence.get(boardId);
      const colorIndex = room.size % CURSOR_COLORS.length;

      room.set(socket.user._id.toString(), {
        userId: socket.user._id.toString(),
        name: socket.user.name,
        avatar: socket.user.avatar,
        color: CURSOR_COLORS[colorIndex],
        cursor: { x: 0, y: 0 },
        socketId: socket.id,
      });

      // Send current presence to the joining user
      socket.emit('board:presence', { users: Array.from(room.values()) });

      // Notify others
      socket.to(boardId).emit('board:user-joined', {
        user: {
          userId: socket.user._id.toString(),
          name: socket.user.name,
          avatar: socket.user.avatar,
          color: CURSOR_COLORS[colorIndex],
        },
      });

      // Send current canvas state
      const freshBoard = await Board.findById(boardId).select('canvasData canvasVersion');
      socket.emit('board:state', {
        canvasData: freshBoard.canvasData,
        canvasVersion: freshBoard.canvasVersion,
      });

      logger.info(`${socket.user.name} joined board ${boardId}`);
    });

    // ── Leave Board Room ──────────────────────────────────────────────────────
    socket.on('board:leave', ({ boardId }) => {
      handleLeave(socket, boardId);
    });

    // ── Canvas Delta Update ───────────────────────────────────────────────────
    // Broadcast canvas changes to all other users in the board
    socket.on('canvas:update', async ({ boardId, delta, version }) => {
      if (!boardId || !delta) return;

      // Broadcast to all others in room (not sender)
      socket.to(boardId).emit('canvas:update', {
        delta,
        version,
        userId: socket.user._id.toString(),
        userName: socket.user.name,
      });

      // Persist to DB (debounce handled client-side — we persist every explicit save)
    });

    // ── Save Canvas ───────────────────────────────────────────────────────────
    socket.on('canvas:save', async ({ boardId, canvasData }) => {
      try {
        const board = await Board.findById(boardId);
        if (!board) return;
        if (!board.isPublic && !board.canEdit(socket.user._id)) return;

        board.canvasData = canvasData;
        board.canvasVersion += 1;
        board.lastEditedBy = socket.user._id;
        board.lastEditedAt = new Date();
        await board.save();

        // Confirm save to all users in room
        io.to(boardId).emit('canvas:saved', { version: board.canvasVersion, savedBy: socket.user.name });
      } catch (err) {
        logger.error(`Canvas save error: ${err.message}`);
        socket.emit('error', { message: 'Failed to save canvas.' });
      }
    });

    // ── Cursor Movement ───────────────────────────────────────────────────────
    socket.on('cursor:move', ({ boardId, x, y }) => {
      if (!boardId) return;

      const room = boardPresence.get(boardId);
      if (room?.has(socket.user._id.toString())) {
        room.get(socket.user._id.toString()).cursor = { x, y };
      }

      socket.to(boardId).emit('cursor:move', {
        userId: socket.user._id.toString(),
        x, y,
      });
    });

    // ── Object Lock (prevent concurrent editing of same object) ───────────────
    socket.on('object:lock', ({ boardId, objectId }) => {
      socket.to(boardId).emit('object:locked', {
        objectId,
        userId: socket.user._id.toString(),
        userName: socket.user.name,
      });
    });

    socket.on('object:unlock', ({ boardId, objectId }) => {
      socket.to(boardId).emit('object:unlocked', { objectId });
    });

    // ── Chat / Comments ───────────────────────────────────────────────────────
    socket.on('chat:message', ({ boardId, message }) => {
      if (!boardId || !message?.trim()) return;
      io.to(boardId).emit('chat:message', {
        id: Date.now().toString(),
        userId: socket.user._id.toString(),
        userName: socket.user.name,
        avatar: socket.user.avatar,
        message: message.substring(0, 500),
        timestamp: new Date().toISOString(),
      });
    });

    // ── Disconnect ────────────────────────────────────────────────────────────
    socket.on('disconnect', () => {
      if (socket.currentBoardId) {
        handleLeave(socket, socket.currentBoardId);
      }
      logger.info(`Socket disconnected: ${socket.id}`);
    });
  });

  return io;
};

const handleLeave = (socket, boardId) => {
  socket.leave(boardId);
  const room = boardPresence.get(boardId);
  if (room) {
    room.delete(socket.user._id.toString());
    if (room.size === 0) boardPresence.delete(boardId);
  }
  socket.to(boardId).emit('board:user-left', {
    userId: socket.user._id.toString(),
  });
};

const getIO = () => io;

module.exports = { initSocket, getIO };
