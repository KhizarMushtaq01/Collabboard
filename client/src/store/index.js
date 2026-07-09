import { create } from 'zustand';

// ── Board store ───────────────────────────────────────────────────────────────
export const useBoardStore = create((set, get) => ({
  boards: [],
  currentBoard: null,
  isLoading: false,
  onlineUsers: [],
  canvasVersion: 0,

  setBoards: (boards) => set({ boards }),
  setCurrentBoard: (board) => set({ currentBoard: board }),
  setLoading: (v) => set({ isLoading: v }),
  setOnlineUsers: (users) => set({ onlineUsers: users }),

  addUserToBoard: (user) => set((s) => ({
    onlineUsers: [...s.onlineUsers.filter(u => u.userId !== user.userId), user],
  })),
  removeUserFromBoard: (userId) => set((s) => ({
    onlineUsers: s.onlineUsers.filter(u => u.userId !== userId),
  })),
  updateCursor: (userId, x, y) => set((s) => ({
    onlineUsers: s.onlineUsers.map(u => u.userId === userId ? { ...u, cursor: { x, y } } : u),
  })),
}));

// ── UI store ──────────────────────────────────────────────────────────────────
export const useUIStore = create((set) => ({
  theme: localStorage.getItem('theme') || 'light',
  sidebarOpen: true,

  setTheme: (theme) => {
    localStorage.setItem('theme', theme);
    document.documentElement.classList.toggle('dark', theme === 'dark');
    set({ theme });
  },
  toggleTheme: () => {
    const current = localStorage.getItem('theme') || 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    localStorage.setItem('theme', next);
    document.documentElement.classList.toggle('dark', next === 'dark');
    set({ theme: next });
  },
  setSidebarOpen: (v) => set({ sidebarOpen: v }),
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
}));

// ── Canvas tool store ─────────────────────────────────────────────────────────
export const useCanvasStore = create((set) => ({
  activeTool: 'select',
  strokeColor: '#1e293b',
  fillColor: 'transparent',
  strokeWidth: 2,
  fontSize: 16,
  zoom: 1,
  history: [],
  historyIndex: -1,

  setTool: (tool) => set({ activeTool: tool }),
  setStrokeColor: (c) => set({ strokeColor: c }),
  setFillColor: (c) => set({ fillColor: c }),
  setStrokeWidth: (w) => set({ strokeWidth: w }),
  setFontSize: (s) => set({ fontSize: s }),
  setZoom: (z) => set({ zoom: Math.min(Math.max(z, 0.1), 5) }),
  zoomIn: () => set((s) => ({ zoom: Math.min(s.zoom + 0.1, 5) })),
  zoomOut: () => set((s) => ({ zoom: Math.max(s.zoom - 0.1, 0.1) })),
  resetZoom: () => set({ zoom: 1 }),

  pushHistory: (state) => set((s) => {
    const newHistory = s.history.slice(0, s.historyIndex + 1);
    newHistory.push(state);
    return { history: newHistory.slice(-50), historyIndex: newHistory.length - 1 };
  }),
  undo: () => set((s) => ({ historyIndex: Math.max(s.historyIndex - 1, 0) })),
  redo: () => set((s) => ({ historyIndex: Math.min(s.historyIndex + 1, s.history.length - 1) })),
}));
