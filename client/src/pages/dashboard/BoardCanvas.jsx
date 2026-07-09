import { useEffect, useRef, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { fabric } from 'fabric';
import toast from 'react-hot-toast';
import {
  MousePointer2, Pen, Square, Circle, Minus, Type, StickyNote,
  Image, Eraser, Undo2, Redo2, ZoomIn, ZoomOut, Download,
  Share2, Users, Save, ArrowLeft, Loader2, Move
} from 'lucide-react';
import api from '@/lib/api';
import { useBoardSocket } from '@/hooks/useSocket';
import { useBoardStore, useCanvasStore } from '@/store';
import useAuthStore from '@/store/authStore';

const TOOLS = [
  { id: 'select', icon: MousePointer2, label: 'Select (V)' },
  { id: 'pan', icon: Move, label: 'Pan (H)' },
  { id: 'pen', icon: Pen, label: 'Pen (P)' },
  { id: 'rect', icon: Square, label: 'Rectangle (R)' },
  { id: 'circle', icon: Circle, label: 'Circle (C)' },
  { id: 'line', icon: Minus, label: 'Line (L)' },
  { id: 'text', icon: Type, label: 'Text (T)' },
  { id: 'sticky', icon: StickyNote, label: 'Sticky Note (S)' },
  { id: 'eraser', icon: Eraser, label: 'Eraser (E)' },
];

const COLORS = ['#1e293b', '#6366f1', '#ec4899', '#f59e0b', '#10b981', '#3b82f6', '#ef4444', '#ffffff'];
const STICKY_COLORS = ['#fef9c3', '#dcfce7', '#dbeafe', '#fce7f3', '#fee2e2', '#ede9fe'];

export default function BoardCanvas() {
  const { id: boardId } = useParams();
  const navigate = useNavigate();
  const canvasRef = useRef(null);
  const fabricRef = useRef(null);
  const isPanningRef = useRef(false);
  const lastPosRef = useRef({ x: 0, y: 0 });

  const [board, setBoard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [shareUrl, setShareUrl] = useState('');

  const { activeTool, setTool, strokeColor, setStrokeColor, strokeWidth, zoom, setZoom } = useCanvasStore();
  const { onlineUsers } = useBoardStore();
  const { user } = useAuthStore();
  const { emitCanvasUpdate, emitCursorMove, emitSave, onCanvasUpdate } = useBoardSocket(boardId);

  // ── Load board ──────────────────────────────────────────────────────────────
  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get(`/boards/${boardId}`);
        setBoard(data.board);
        setLoading(false);
      } catch (err) {
        toast.error('Board not found or access denied.');
        navigate('/dashboard/boards');
      }
    })();
  }, [boardId]);

  // ── Init Fabric canvas ──────────────────────────────────────────────────────
  useEffect(() => {
    if (loading || !canvasRef.current) return;

    const canvas = new fabric.Canvas(canvasRef.current, {
      isDrawingMode: false,
      width: window.innerWidth - 280,
      height: window.innerHeight - 64,
      backgroundColor: '#fafafa',
      selection: true,
    });

    fabricRef.current = canvas;

    // Load existing canvas data
    if (board?.canvasData && Object.keys(board.canvasData).length > 0) {
      canvas.loadFromJSON(board.canvasData, () => canvas.renderAll());
    }

    // Mouse move → broadcast cursor
    canvas.on('mouse:move', (opt) => {
      const pointer = canvas.getPointer(opt.e);
      emitCursorMove(pointer.x, pointer.y);
    });

    // Object modified → broadcast delta
    canvas.on('object:modified', () => {
      const delta = canvas.toJSON();
      emitCanvasUpdate(delta);
    });
    canvas.on('object:added', () => {
      const delta = canvas.toJSON();
      emitCanvasUpdate(delta);
    });
    canvas.on('object:removed', () => {
      const delta = canvas.toJSON();
      emitCanvasUpdate(delta);
    });

    // Keyboard shortcuts
    const handleKey = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      const map = { v: 'select', h: 'pan', p: 'pen', r: 'rect', c: 'circle', l: 'line', t: 'text', s: 'sticky', e: 'eraser' };
      if (map[e.key.toLowerCase()]) { setTool(map[e.key.toLowerCase()]); }
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') { canvas.undo?.(); }
      if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); handleSave(); }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        const active = canvas.getActiveObjects();
        active.forEach(obj => canvas.remove(obj));
        canvas.discardActiveObject();
        canvas.renderAll();
      }
    };
    window.addEventListener('keydown', handleKey);

    // Resize
    const handleResize = () => {
      canvas.setDimensions({ width: window.innerWidth - 280, height: window.innerHeight - 64 });
    };
    window.addEventListener('resize', handleResize);

    return () => {
      canvas.dispose();
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('resize', handleResize);
    };
  }, [loading, board]);

  // ── Receive canvas updates from other users ─────────────────────────────────
  useEffect(() => {
    const off = onCanvasUpdate((data) => {
      if (!fabricRef.current || data.userId === user?._id?.toString()) return;
      fabricRef.current.loadFromJSON(data.delta, () => fabricRef.current.renderAll());
    });
    return off;
  }, [user]);

  // ── Tool switching ──────────────────────────────────────────────────────────
  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;

    canvas.isDrawingMode = false;
    canvas.selection = true;
    canvas.defaultCursor = 'default';
    isPanningRef.current = false;

    canvas.off('mouse:down');
    canvas.off('mouse:move');
    canvas.off('mouse:up');

    if (activeTool === 'pen') {
      canvas.isDrawingMode = true;
      canvas.freeDrawingBrush.color = strokeColor;
      canvas.freeDrawingBrush.width = strokeWidth;
    }

    if (activeTool === 'pan') {
      canvas.selection = false;
      canvas.defaultCursor = 'grab';
      canvas.on('mouse:down', (opt) => {
        isPanningRef.current = true;
        lastPosRef.current = { x: opt.e.clientX, y: opt.e.clientY };
        canvas.defaultCursor = 'grabbing';
      });
      canvas.on('mouse:move', (opt) => {
        if (!isPanningRef.current) return;
        const vpt = canvas.viewportTransform;
        vpt[4] += opt.e.clientX - lastPosRef.current.x;
        vpt[5] += opt.e.clientY - lastPosRef.current.y;
        lastPosRef.current = { x: opt.e.clientX, y: opt.e.clientY };
        canvas.requestRenderAll();
        emitCursorMove(opt.e.clientX, opt.e.clientY);
      });
      canvas.on('mouse:up', () => {
        isPanningRef.current = false;
        canvas.defaultCursor = 'grab';
      });
    }

    if (activeTool === 'rect') {
      canvas.selection = false;
      let rect, isDown, startX, startY;
      canvas.on('mouse:down', (opt) => {
        isDown = true;
        const p = canvas.getPointer(opt.e);
        startX = p.x; startY = p.y;
        rect = new fabric.Rect({ left: startX, top: startY, width: 0, height: 0, fill: 'transparent', stroke: strokeColor, strokeWidth, selectable: false });
        canvas.add(rect);
      });
      canvas.on('mouse:move', (opt) => {
        if (!isDown) return;
        const p = canvas.getPointer(opt.e);
        rect.set({ width: Math.abs(p.x - startX), height: Math.abs(p.y - startY), left: Math.min(p.x, startX), top: Math.min(p.y, startY) });
        canvas.renderAll();
      });
      canvas.on('mouse:up', () => { isDown = false; rect.selectable = true; setTool('select'); });
    }

    if (activeTool === 'circle') {
      canvas.selection = false;
      let circle, isDown, startX, startY;
      canvas.on('mouse:down', (opt) => {
        isDown = true;
        const p = canvas.getPointer(opt.e);
        startX = p.x; startY = p.y;
        circle = new fabric.Circle({ left: startX, top: startY, radius: 0, fill: 'transparent', stroke: strokeColor, strokeWidth, selectable: false });
        canvas.add(circle);
      });
      canvas.on('mouse:move', (opt) => {
        if (!isDown) return;
        const p = canvas.getPointer(opt.e);
        const radius = Math.sqrt(Math.pow(p.x - startX, 2) + Math.pow(p.y - startY, 2)) / 2;
        circle.set({ radius, left: Math.min(p.x, startX), top: Math.min(p.y, startY) });
        canvas.renderAll();
      });
      canvas.on('mouse:up', () => { isDown = false; circle.selectable = true; setTool('select'); });
    }

    if (activeTool === 'line') {
      canvas.selection = false;
      let line, isDown, startX, startY;
      canvas.on('mouse:down', (opt) => {
        isDown = true;
        const p = canvas.getPointer(opt.e);
        startX = p.x; startY = p.y;
        line = new fabric.Line([startX, startY, startX, startY], { stroke: strokeColor, strokeWidth, selectable: false });
        canvas.add(line);
      });
      canvas.on('mouse:move', (opt) => {
        if (!isDown) return;
        const p = canvas.getPointer(opt.e);
        line.set({ x2: p.x, y2: p.y });
        canvas.renderAll();
      });
      canvas.on('mouse:up', () => { isDown = false; line.selectable = true; setTool('select'); });
    }

    if (activeTool === 'text') {
      canvas.selection = false;
      canvas.on('mouse:down', (opt) => {
        const p = canvas.getPointer(opt.e);
        const text = new fabric.IText('Click to edit', { left: p.x, top: p.y, fontSize: 16, fill: strokeColor, fontFamily: 'Inter, sans-serif' });
        canvas.add(text);
        canvas.setActiveObject(text);
        text.enterEditing();
        setTool('select');
      });
    }

    if (activeTool === 'sticky') {
      canvas.selection = false;
      canvas.on('mouse:down', (opt) => {
        const p = canvas.getPointer(opt.e);
        const bg = STICKY_COLORS[Math.floor(Math.random() * STICKY_COLORS.length)];
        const rect = new fabric.Rect({ width: 160, height: 120, fill: bg, rx: 8, ry: 8, shadow: new fabric.Shadow({ blur: 6, color: 'rgba(0,0,0,0.12)', offsetX: 2, offsetY: 2 }) });
        const text = new fabric.Textbox('Note...', { width: 140, fontSize: 13, fill: '#1e293b', fontFamily: 'Inter, sans-serif', left: 10, top: 10 });
        const group = new fabric.Group([rect, text], { left: p.x - 80, top: p.y - 60 });
        canvas.add(group);
        setTool('select');
      });
    }

    if (activeTool === 'eraser') {
      canvas.selection = false;
      canvas.on('mouse:down', (opt) => {
        const obj = canvas.findTarget(opt.e);
        if (obj) { canvas.remove(obj); canvas.renderAll(); }
      });
    }
  }, [activeTool, strokeColor, strokeWidth]);

  // ── Save canvas ─────────────────────────────────────────────────────────────
  const handleSave = useCallback(async () => {
    if (!fabricRef.current) return;
    setSaving(true);
    try {
      const canvasData = fabricRef.current.toJSON();
      await api.put(`/boards/${boardId}/canvas`, { canvasData });
      emitSave(canvasData);
      toast.success('Board saved');
    } catch { toast.error('Save failed'); }
    finally { setSaving(false); }
  }, [boardId]);

  // ── Export PNG ──────────────────────────────────────────────────────────────
  const exportPNG = () => {
    if (!fabricRef.current) return;
    const url = fabricRef.current.toDataURL({ format: 'png', quality: 1, multiplier: 2 });
    const link = document.createElement('a');
    link.download = `${board?.title || 'board'}.png`;
    link.href = url;
    link.click();
  };

  // ── Share ───────────────────────────────────────────────────────────────────
  const handleShare = async () => {
    try {
      const { data } = await api.post(`/boards/${boardId}/share`);
      setShareUrl(data.shareUrl);
      navigator.clipboard.writeText(data.shareUrl);
      toast.success('Share link copied!');
    } catch { toast.error('Could not generate share link'); }
  };

  if (loading) return (
    <div className="flex items-center justify-center h-screen bg-gray-50 dark:bg-gray-950">
      <Loader2 size={32} className="animate-spin text-brand-500" />
    </div>
  );

  return (
    <div className="flex flex-col h-screen bg-gray-100 dark:bg-gray-900 overflow-hidden">
      {/* Top toolbar */}
      <header className="flex items-center justify-between h-12 px-4 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 flex-shrink-0 z-20">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/dashboard/boards')} className="p-1.5 text-gray-500 hover:text-gray-900 dark:hover:text-white rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800">
            <ArrowLeft size={17} />
          </button>
          <h1 className="text-sm font-semibold text-gray-900 dark:text-white truncate max-w-48">{board?.title}</h1>
        </div>

        {/* Online users */}
        <div className="flex items-center gap-2">
          <div className="flex -space-x-2">
            {onlineUsers.slice(0, 5).map(u => (
              <div key={u.userId} title={u.name}
                style={{ backgroundColor: u.color }}
                className="w-7 h-7 rounded-full border-2 border-white dark:border-gray-900 flex items-center justify-center text-white text-xs font-semibold">
                {u.name?.[0]?.toUpperCase()}
              </div>
            ))}
          </div>
          {onlineUsers.length > 0 && (
            <span className="text-xs text-gray-500 dark:text-gray-400">{onlineUsers.length} online</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button onClick={handleShare} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800">
            <Share2 size={13} /> Share
          </button>
          <button onClick={exportPNG} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800">
            <Download size={13} /> Export
          </button>
          <button onClick={handleSave} disabled={saving} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-brand-500 hover:bg-brand-600 text-white rounded-lg disabled:opacity-60">
            {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
            Save
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Left toolbar */}
        <aside className="w-12 flex-shrink-0 bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800 flex flex-col items-center py-3 gap-1 z-10">
          {TOOLS.map(({ id, icon: Icon, label }) => (
            <button key={id} onClick={() => setTool(id)} title={label}
              className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors ${activeTool === id
                ? 'bg-brand-500 text-white shadow-sm'
                : 'text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white'}`}>
              <Icon size={17} />
            </button>
          ))}

          <div className="border-t border-gray-100 dark:border-gray-800 w-7 my-2" />

          {/* Undo/Redo */}
          <button onClick={() => fabricRef.current?.undo?.()} title="Undo (Ctrl+Z)"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white">
            <Undo2 size={17} />
          </button>
          <button onClick={() => fabricRef.current?.redo?.()}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white">
            <Redo2 size={17} />
          </button>

          <div className="border-t border-gray-100 dark:border-gray-800 w-7 my-2" />

          {/* Zoom */}
          <button onClick={() => { setZoom(zoom + 0.1); fabricRef.current?.setZoom(zoom + 0.1); }}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800">
            <ZoomIn size={17} />
          </button>
          <button onClick={() => { setZoom(zoom - 0.1); fabricRef.current?.setZoom(zoom - 0.1); }}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800">
            <ZoomOut size={17} />
          </button>
        </aside>

        {/* Canvas area */}
        <div className="flex-1 relative overflow-hidden">
          {/* Color picker */}
          <div className="absolute top-3 left-3 z-10 flex items-center gap-1.5 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl p-2 shadow-sm">
            {COLORS.map(c => (
              <button key={c} onClick={() => {
                setStrokeColor(c);
                if (fabricRef.current?.isDrawingMode) {
                  fabricRef.current.freeDrawingBrush.color = c;
                }
              }}
                style={{ backgroundColor: c }}
                className={`w-5 h-5 rounded-full border-2 transition-all ${strokeColor === c ? 'border-brand-500 scale-110' : 'border-gray-200 dark:border-gray-600'}`} />
            ))}
            <input type="color" value={strokeColor} onChange={e => setStrokeColor(e.target.value)}
              className="w-5 h-5 rounded-full cursor-pointer border-0 bg-transparent" title="Custom color" />
          </div>

          {/* Zoom indicator */}
          <div className="absolute bottom-4 left-4 z-10 px-2 py-1 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-xs text-gray-500 dark:text-gray-400 font-mono">
            {Math.round(zoom * 100)}%
          </div>

          {/* Fabric canvas */}
          <canvas ref={canvasRef} className="block" />

          {/* Remote cursors */}
          {onlineUsers.filter(u => u.userId !== user?._id?.toString()).map(u => (
            u.cursor && (
              <div key={u.userId} className="absolute pointer-events-none z-30 transition-all duration-100"
                style={{ left: u.cursor.x * zoom, top: u.cursor.y * zoom, transform: 'translate(-2px, -2px)' }}>
                <svg width="16" height="16" viewBox="0 0 16 16">
                  <path d="M0 0 L0 12 L3.5 9 L6 14 L8 13 L5.5 8 L10 8 Z" fill={u.color} stroke="white" strokeWidth="1" />
                </svg>
                <span className="ml-1 px-1.5 py-0.5 rounded text-[10px] font-medium text-white whitespace-nowrap"
                  style={{ backgroundColor: u.color }}>{u.name}</span>
              </div>
            )
          ))}
        </div>
      </div>
    </div>
  );
}
