import { useEffect, useRef, useCallback } from 'react';
import { io } from 'socket.io-client';
import { useBoardStore } from '@/store';
import useAuthStore from '@/store/authStore';

let socket = null;

export const getSocket = () => socket;

export const useSocket = () => {
  const { user } = useAuthStore();
  const socketRef = useRef(null);

  useEffect(() => {
    if (!socket) {
      socket = io(import.meta.env.VITE_SOCKET_URL || '', {
        auth: { token: localStorage.getItem('accessToken') },
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 1000,
      });

      socket.on('connect', () => console.log('Socket connected:', socket.id));
      socket.on('disconnect', () => console.log('Socket disconnected'));
      socket.on('connect_error', (err) => console.error('Socket error:', err.message));
    }

    socketRef.current = socket;
    return () => {};
  }, []);

  return socketRef.current;
};

export const useBoardSocket = (boardId) => {
  const { setOnlineUsers, addUserToBoard, removeUserFromBoard, updateCursor } = useBoardStore();

  useEffect(() => {
    if (!socket || !boardId) return;

    socket.emit('board:join', { boardId });

    socket.on('board:presence', ({ users }) => setOnlineUsers(users));
    socket.on('board:user-joined', ({ user }) => addUserToBoard(user));
    socket.on('board:user-left', ({ userId }) => removeUserFromBoard(userId));
    socket.on('cursor:move', ({ userId, x, y }) => updateCursor(userId, x, y));

    return () => {
      socket.emit('board:leave', { boardId });
      socket.off('board:presence');
      socket.off('board:user-joined');
      socket.off('board:user-left');
      socket.off('cursor:move');
    };
  }, [boardId]);

  const emitCanvasUpdate = useCallback((delta) => {
    if (!socket) return;
    socket.emit('canvas:update', { boardId, delta });
  }, [boardId]);

  const emitCursorMove = useCallback((x, y) => {
    if (!socket) return;
    socket.emit('cursor:move', { boardId, x, y });
  }, [boardId]);

  const emitSave = useCallback((canvasData) => {
    if (!socket) return;
    socket.emit('canvas:save', { boardId, canvasData });
  }, [boardId]);

  const onCanvasUpdate = useCallback((cb) => {
    socket?.on('canvas:update', cb);
    return () => socket?.off('canvas:update', cb);
  }, []);

  const onCanvasSaved = useCallback((cb) => {
    socket?.on('canvas:saved', cb);
    return () => socket?.off('canvas:saved', cb);
  }, []);

  return { emitCanvasUpdate, emitCursorMove, emitSave, onCanvasUpdate, onCanvasSaved };
};
