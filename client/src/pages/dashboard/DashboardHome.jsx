// ── DashboardHome ─────────────────────────────────────────────────────────────
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Layout, StickyNote, Users, Plus, ArrowRight, TrendingUp, HardDrive } from 'lucide-react';
import api from '@/lib/api';
import useAuthStore from '@/store/authStore';

export function DashboardHome() {
  const { user } = useAuthStore();
  const [stats, setStats] = useState({ boards: 0, notes: 0, teams: 0 });
  const [recentBoards, setRecentBoards] = useState([]);

  useEffect(() => {
    (async () => {
      try {
        const [boardsRes] = await Promise.all([api.get('/boards?limit=6&sort=updatedAt')]);
        setRecentBoards(boardsRes.data.boards || []);
        setStats({ boards: boardsRes.data.total || 0, notes: 0, teams: 0 });
      } catch { /* ignore */ }
    })();
  }, []);

  const storagePercent = Math.round((user?.storageUsed || 0) / (user?.storageLimit || 1073741824) * 100);
  const storageUsedMB = ((user?.storageUsed || 0) / 1048576).toFixed(1);
  const storageLimitGB = ((user?.storageLimit || 1073741824) / 1073741824).toFixed(0);

  return (
    <div className="p-6 lg:p-8 max-w-6xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          Good morning, {user?.name?.split(' ')[0]} 👋
        </h1>
        <p className="text-gray-500 dark:text-gray-400 mt-1 text-sm">Here's what's happening with your workspace.</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Boards', value: stats.boards, icon: Layout, color: 'brand' },
          { label: 'Notes', value: stats.notes, icon: StickyNote, color: 'purple' },
          { label: 'Teams', value: stats.teams, icon: Users, color: 'green' },
          { label: 'Plan', value: user?.subscription?.plan?.toUpperCase() || 'FREE', icon: TrendingUp, color: 'amber' },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-medium text-gray-500 dark:text-gray-400">{label}</span>
              <div className={`w-8 h-8 rounded-lg bg-${color}-50 dark:bg-${color}-900/20 flex items-center justify-center`}>
                <Icon size={16} className={`text-${color}-600 dark:text-${color}-400`} />
              </div>
            </div>
            <p className="text-2xl font-bold text-gray-900 dark:text-white">{value}</p>
          </div>
        ))}
      </div>

      {/* Storage usage */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5 mb-8">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <HardDrive size={16} className="text-gray-500" />
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Storage</span>
          </div>
          <span className="text-xs text-gray-500">{storageUsedMB} MB / {storageLimitGB} GB</span>
        </div>
        <div className="h-2 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
          <div className="h-full bg-brand-500 rounded-full transition-all" style={{ width: `${storagePercent}%` }} />
        </div>
        {storagePercent > 80 && (
          <p className="mt-2 text-xs text-amber-600 dark:text-amber-400">
            Storage almost full. <Link to="/dashboard/billing" className="underline">Upgrade plan</Link>
          </p>
        )}
      </div>

      {/* Recent boards */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-gray-900 dark:text-white">Recent boards</h2>
          <Link to="/dashboard/boards" className="text-sm text-brand-600 dark:text-brand-400 hover:underline flex items-center gap-1">
            View all <ArrowRight size={14} />
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* New board card */}
          <Link to="/dashboard/boards"
            className="flex flex-col items-center justify-center h-40 border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-xl hover:border-brand-300 dark:hover:border-brand-600 hover:bg-brand-50/50 dark:hover:bg-brand-900/10 transition-all group">
            <Plus size={24} className="text-gray-400 group-hover:text-brand-500 mb-2 transition-colors" />
            <span className="text-sm text-gray-500 dark:text-gray-400 group-hover:text-brand-600 dark:group-hover:text-brand-400">New board</span>
          </Link>

          {recentBoards.map(board => (
            <Link key={board._id} to={`/dashboard/board/${board._id}`}
              className="block h-40 bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 hover:border-brand-200 dark:hover:border-brand-700 transition-all hover:shadow-md overflow-hidden group">
              <div className="h-24 bg-gradient-to-br from-brand-50 to-indigo-50 dark:from-gray-800 dark:to-gray-700 flex items-center justify-center text-4xl">
                {board.thumbnail ? <img src={board.thumbnail} alt="" className="w-full h-full object-cover" /> : '◈'}
              </div>
              <div className="p-3">
                <p className="text-sm font-medium text-gray-900 dark:text-white truncate group-hover:text-brand-600 dark:group-hover:text-brand-400">{board.title}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  {new Date(board.updatedAt).toLocaleDateString()}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

export default DashboardHome;
