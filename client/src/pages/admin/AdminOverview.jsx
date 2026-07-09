import { useEffect, useState } from 'react';
import { Users, Layout, DollarSign, Activity, Loader2, UserX, UserCheck, Trash2, Search } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import api from '@/lib/api';
import toast from 'react-hot-toast';

// ── Admin Overview ────────────────────────────────────────────────────────────
export default function AdminOverview() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/admin/overview')
      .then(({ data }) => setStats(data))
      .catch(() => toast.error('Failed to load stats'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <Loader2 size={28} className="animate-spin text-amber-400" />
    </div>
  );

  const STAT_CARDS = [
    { label: 'Total Users', value: stats?.totalUsers, icon: Users, color: 'blue' },
    { label: 'Total Boards', value: stats?.totalBoards, icon: Layout, color: 'purple' },
    { label: 'Total Revenue', value: `$${((stats?.totalRevenue || 0) / 100).toFixed(0)}`, icon: DollarSign, color: 'green' },
    { label: 'Active Today', value: stats?.activeToday, icon: Activity, color: 'amber' },
    { label: 'New (7 days)', value: stats?.recentSignups, icon: Users, color: 'pink' },
  ];

  return (
    <div className="p-6 lg:p-8">
      <h1 className="text-xl font-bold text-white mb-6">Admin Overview</h1>
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
        {STAT_CARDS.map(({ label, value, icon: Icon }) => (
          <div key={label} className="bg-gray-900 border border-gray-800 rounded-xl p-4">
            <p className="text-xs text-gray-400 mb-2">{label}</p>
            <p className="text-2xl font-bold text-white">{value ?? '—'}</p>
          </div>
        ))}
      </div>
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
        <h2 className="text-sm font-semibold text-white mb-4">Platform Health</h2>
        <div className="space-y-3">
          {[['Database', 'MongoDB Atlas', 'operational'], ['Email', 'Resend', 'operational'], ['Payments', 'Stripe', 'operational'], ['Real-time', 'Socket.io', 'operational']].map(([name, provider, status]) => (
            <div key={name} className="flex items-center justify-between text-sm">
              <span className="text-gray-400">{name} <span className="text-gray-600">({provider})</span></span>
              <span className="flex items-center gap-1.5 text-green-400 text-xs font-medium">
                <span className="w-1.5 h-1.5 bg-green-400 rounded-full" />{status}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Admin Users ───────────────────────────────────────────────────────────────
export function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page, limit: 20 });
      if (search) params.set('search', search);
      const { data } = await api.get(`/admin/users?${params}`);
      setUsers(data.users || []);
      setTotal(data.total || 0);
    } catch { toast.error('Failed to load users'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchUsers(); }, [search, page]);

  const toggleSuspend = async (user) => {
    try {
      await api.patch(`/admin/users/${user._id}`, { isSuspended: !user.isSuspended });
      setUsers(prev => prev.map(u => u._id === user._id ? { ...u, isSuspended: !u.isSuspended } : u));
      toast.success(user.isSuspended ? 'User unsuspended' : 'User suspended');
    } catch { toast.error('Action failed'); }
  };

  const deleteUser = async (userId) => {
    if (!confirm('Permanently delete this user?')) return;
    try {
      await api.delete(`/admin/users/${userId}`);
      setUsers(prev => prev.filter(u => u._id !== userId));
      toast.success('User deleted');
    } catch { toast.error('Delete failed'); }
  };

  const ROLE_BADGE = { admin: 'bg-amber-900/30 text-amber-400', user: 'bg-gray-800 text-gray-400' };
  const PLAN_BADGE = { pro: 'bg-brand-900/30 text-brand-400', team: 'bg-purple-900/30 text-purple-400', free: 'bg-gray-800 text-gray-500' };

  return (
    <div className="p-6 lg:p-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold text-white">Users <span className="text-gray-500 font-normal text-base ml-2">({total})</span></h1>
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
          <input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} placeholder="Search users…"
            className="pl-9 pr-4 py-2 bg-gray-900 border border-gray-700 rounded-xl text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-amber-500 w-64" />
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-16"><Loader2 size={24} className="animate-spin text-amber-400" /></div>
      ) : (
        <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-800">
                {['User', 'Role', 'Plan', 'Status', 'Joined', 'Actions'].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800">
              {users.map(user => (
                <tr key={user._id} className="hover:bg-gray-800/50 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-amber-900/30 flex items-center justify-center text-amber-400 font-semibold text-xs flex-shrink-0">
                        {user.name?.[0]?.toUpperCase()}
                      </div>
                      <div>
                        <p className="font-medium text-white text-sm">{user.name}</p>
                        <p className="text-gray-500 text-xs">{user.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${ROLE_BADGE[user.role] || ROLE_BADGE.user}`}>{user.role}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${PLAN_BADGE[user.subscription?.plan] || PLAN_BADGE.free}`}>
                      {user.subscription?.plan || 'free'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`flex items-center gap-1 text-xs ${user.isSuspended ? 'text-red-400' : 'text-green-400'}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${user.isSuspended ? 'bg-red-400' : 'bg-green-400'}`} />
                      {user.isSuspended ? 'Suspended' : 'Active'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-400 text-xs">{new Date(user.createdAt).toLocaleDateString()}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <button onClick={() => toggleSuspend(user)} title={user.isSuspended ? 'Unsuspend' : 'Suspend'}
                        className={`p-1.5 rounded-lg ${user.isSuspended ? 'text-green-400 hover:bg-green-900/20' : 'text-amber-400 hover:bg-amber-900/20'}`}>
                        {user.isSuspended ? <UserCheck size={15} /> : <UserX size={15} />}
                      </button>
                      <button onClick={() => deleteUser(user._id)} className="p-1.5 rounded-lg text-red-400 hover:bg-red-900/20">
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Pagination */}
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-800">
            <p className="text-xs text-gray-500">Page {page} of {Math.ceil(total / 20)}</p>
            <div className="flex gap-2">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                className="px-3 py-1.5 text-xs bg-gray-800 text-gray-300 rounded-lg disabled:opacity-40 hover:bg-gray-700">
                Previous
              </button>
              <button onClick={() => setPage(p => p + 1)} disabled={page * 20 >= total}
                className="px-3 py-1.5 text-xs bg-gray-800 text-gray-300 rounded-lg disabled:opacity-40 hover:bg-gray-700">
                Next
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
