import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Plus, Search, Grid3X3, List, Star, StarOff, Trash2,
  Share2, MoreHorizontal, Loader2, Layout, Filter
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '@/lib/api';

export default function Boards() {
  const [boards, setBoards] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [view, setView] = useState('grid');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all'); // all | starred
  const [openMenu, setOpenMenu] = useState(null);
  const navigate = useNavigate();

  const fetchBoards = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ sort: 'updatedAt', order: 'desc', limit: 30 });
      if (search) params.set('search', search);
      if (filter === 'starred') params.set('starred', 'true');
      const { data } = await api.get(`/boards?${params}`);
      setBoards(data.boards || []);
      setTotal(data.total || 0);
    } catch { toast.error('Failed to load boards'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchBoards(); }, [search, filter]);

  const createBoard = async () => {
    setCreating(true);
    try {
      const { data } = await api.post('/boards', { title: 'Untitled Board' });
      toast.success('Board created!');
      navigate(`/dashboard/board/${data._id}`);
    } catch { toast.error('Failed to create board'); setCreating(false); }
  };

  const toggleStar = async (e, boardId) => {
    e.preventDefault(); e.stopPropagation();
    try {
      const { data } = await api.post(`/boards/${boardId}/star`);
      setBoards(prev => prev.map(b => b._id === boardId
        ? { ...b, starred: data.starred ? [...(b.starred || []), 'me'] : [] }
        : b));
    } catch { toast.error('Failed to update star'); }
  };

  const deleteBoard = async (boardId) => {
    if (!confirm('Delete this board? This cannot be undone.')) return;
    try {
      await api.delete(`/boards/${boardId}`);
      setBoards(prev => prev.filter(b => b._id !== boardId));
      toast.success('Board deleted');
    } catch { toast.error('Failed to delete board'); }
    setOpenMenu(null);
  };

  const copyShareLink = async (e, boardId) => {
    e.preventDefault(); e.stopPropagation();
    try {
      const { data } = await api.post(`/boards/${boardId}/share`);
      navigator.clipboard.writeText(data.shareUrl);
      toast.success('Share link copied!');
    } catch { toast.error('Could not generate link'); }
    setOpenMenu(null);
  };

  const BoardCard = ({ board }) => {
    const isStarred = board.starred?.length > 0;
    return (
      <div className="relative group">
        <Link to={`/dashboard/board/${board._id}`}
          className="block bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 hover:border-brand-200 dark:hover:border-brand-700 transition-all hover:shadow-md overflow-hidden">
          {/* Thumbnail */}
          <div className="h-36 bg-gradient-to-br from-brand-50 to-indigo-50 dark:from-gray-800 dark:to-gray-700 flex items-center justify-center text-5xl text-gray-300 dark:text-gray-600 relative">
            {board.thumbnail
              ? <img src={board.thumbnail} alt="" className="w-full h-full object-cover" />
              : <Layout size={40} className="text-gray-300 dark:text-gray-600" />}

            {/* Overlay actions */}
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/5 transition-colors" />
            <button onClick={(e) => toggleStar(e, board._id)}
              className="absolute top-2 right-2 p-1.5 rounded-lg bg-white/90 dark:bg-gray-800/90 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-white dark:hover:bg-gray-800">
              {isStarred
                ? <Star size={14} className="text-amber-400 fill-amber-400" />
                : <StarOff size={14} className="text-gray-400" />}
            </button>
          </div>

          <div className="p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-semibold text-sm text-gray-900 dark:text-white truncate group-hover:text-brand-600 dark:group-hover:text-brand-400">
                  {board.title}
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  Edited {new Date(board.updatedAt).toLocaleDateString()}
                </p>
              </div>

              {/* Menu */}
              <div className="relative flex-shrink-0">
                <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpenMenu(openMenu === board._id ? null : board._id); }}
                  className="p-1 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 opacity-0 group-hover:opacity-100 transition-opacity">
                  <MoreHorizontal size={15} />
                </button>
                {openMenu === board._id && (
                  <div className="absolute right-0 top-7 w-44 bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl shadow-lg py-1 z-30">
                    <button onClick={(e) => copyShareLink(e, board._id)}
                      className="flex items-center gap-2 w-full px-3 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700">
                      <Share2 size={14} /> Share
                    </button>
                    <button onClick={() => deleteBoard(board._id)}
                      className="flex items-center gap-2 w-full px-3 py-2 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20">
                      <Trash2 size={14} /> Delete
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Tags */}
            {board.tags?.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-2">
                {board.tags.slice(0, 3).map(tag => (
                  <span key={tag} className="px-1.5 py-0.5 bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 text-xs rounded-md">{tag}</span>
                ))}
              </div>
            )}
          </div>
        </Link>
      </div>
    );
  };

  const BoardRow = ({ board }) => (
    <Link to={`/dashboard/board/${board._id}`}
      className="flex items-center justify-between px-4 py-3 bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 hover:border-brand-200 dark:hover:border-brand-700 transition-all group">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-10 h-10 rounded-lg bg-brand-50 dark:bg-brand-900/30 flex items-center justify-center flex-shrink-0">
          <Layout size={18} className="text-brand-500" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-gray-900 dark:text-white truncate group-hover:text-brand-600 dark:group-hover:text-brand-400">{board.title}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">{board.collaborators?.length || 0} collaborators</p>
        </div>
      </div>
      <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400">
        <span className="hidden sm:block">{new Date(board.updatedAt).toLocaleDateString()}</span>
        <button onClick={(e) => toggleStar(e, board._id)}>
          {board.starred?.length > 0
            ? <Star size={15} className="text-amber-400 fill-amber-400" />
            : <StarOff size={15} className="text-gray-300 hover:text-amber-400" />}
        </button>
        <button onClick={(e) => { e.preventDefault(); deleteBoard(board._id); }}
          className="text-gray-300 hover:text-red-500 transition-colors">
          <Trash2 size={15} />
        </button>
      </div>
    </Link>
  );

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto" onClick={() => setOpenMenu(null)}>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Boards</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{total} board{total !== 1 ? 's' : ''}</p>
        </div>
        <button onClick={createBoard} disabled={creating}
          className="flex items-center gap-2 px-4 py-2.5 bg-brand-500 hover:bg-brand-600 disabled:opacity-60 text-white font-semibold rounded-xl text-sm transition-colors">
          {creating ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
          New board
        </button>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-3 mb-6 flex-wrap">
        <div className="relative flex-1 min-w-60">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search boards…"
            className="w-full pl-9 pr-4 py-2.5 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-500 transition" />
        </div>

        <div className="flex border border-gray-200 dark:border-gray-700 rounded-xl p-1 bg-white dark:bg-gray-900">
          <button onClick={() => setFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${filter === 'all' ? 'bg-brand-500 text-white' : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'}`}>
            All
          </button>
          <button onClick={() => setFilter('starred')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors flex items-center gap-1 ${filter === 'starred' ? 'bg-brand-500 text-white' : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'}`}>
            <Star size={12} /> Starred
          </button>
        </div>

        <div className="flex border border-gray-200 dark:border-gray-700 rounded-xl p-1 bg-white dark:bg-gray-900">
          <button onClick={() => setView('grid')}
            className={`p-1.5 rounded-lg transition-colors ${view === 'grid' ? 'bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white' : 'text-gray-400 hover:text-gray-600'}`}>
            <Grid3X3 size={15} />
          </button>
          <button onClick={() => setView('list')}
            className={`p-1.5 rounded-lg transition-colors ${view === 'list' ? 'bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white' : 'text-gray-400 hover:text-gray-600'}`}>
            <List size={15} />
          </button>
        </div>
      </div>

      {/* Boards */}
      {loading ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 size={28} className="animate-spin text-brand-500" />
        </div>
      ) : boards.length === 0 ? (
        <div className="text-center py-24">
          <Layout size={48} className="text-gray-200 dark:text-gray-700 mx-auto mb-4" />
          <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-2">
            {search ? 'No boards match your search' : 'No boards yet'}
          </h3>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
            {search ? 'Try a different search term.' : 'Create your first board to get started.'}
          </p>
          {!search && (
            <button onClick={createBoard} className="px-5 py-2.5 bg-brand-500 hover:bg-brand-600 text-white font-semibold rounded-xl text-sm">
              Create a board
            </button>
          )}
        </div>
      ) : view === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          <button onClick={createBoard} disabled={creating}
            className="flex flex-col items-center justify-center h-52 border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-xl hover:border-brand-300 dark:hover:border-brand-600 hover:bg-brand-50/50 dark:hover:bg-brand-900/10 transition-all group">
            <Plus size={24} className="text-gray-300 dark:text-gray-600 group-hover:text-brand-500 mb-2 transition-colors" />
            <span className="text-sm text-gray-400 dark:text-gray-500 group-hover:text-brand-600 dark:group-hover:text-brand-400">New board</span>
          </button>
          {boards.map(board => <BoardCard key={board._id} board={board} />)}
        </div>
      ) : (
        <div className="space-y-2">
          {boards.map(board => <BoardRow key={board._id} board={board} />)}
        </div>
      )}
    </div>
  );
}
