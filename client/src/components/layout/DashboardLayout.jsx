import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import {
  LayoutDashboard, Layout, StickyNote, Users, Share2, Layers,
  User, Settings, CreditCard, Bell, Activity, ChevronLeft,
  ChevronRight, Moon, Sun, LogOut, Menu, X, Plus
} from 'lucide-react';
import useAuthStore from '@/store/authStore';
import { useUIStore } from '@/store';
import toast from 'react-hot-toast';

const NAV = [
  { label: 'Overview', icon: LayoutDashboard, href: '/dashboard' },
  { label: 'Boards', icon: Layout, href: '/dashboard/boards' },
  { label: 'Notes', icon: StickyNote, href: '/dashboard/notes' },
  { label: 'Team', icon: Users, href: '/dashboard/team' },
  { label: 'Shared with me', icon: Share2, href: '/dashboard/shared' },
  { label: 'Templates', icon: Layers, href: '/dashboard/templates' },
];

const NAV_BOTTOM = [
  { label: 'Notifications', icon: Bell, href: '/dashboard/notifications' },
  { label: 'Activity', icon: Activity, href: '/dashboard/activity' },
  { label: 'Profile', icon: User, href: '/dashboard/profile' },
  { label: 'Settings', icon: Settings, href: '/dashboard/settings' },
  { label: 'Billing', icon: CreditCard, href: '/dashboard/billing' },
];

export default function DashboardLayout() {
  const { user, logout } = useAuthStore();
  const { theme, toggleTheme, sidebarOpen, toggleSidebar } = useUIStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    toast.success('Logged out');
    navigate('/');
  };

  const isActive = (href) => href === '/dashboard'
    ? location.pathname === '/dashboard'
    : location.pathname.startsWith(href);

  const SidebarContent = ({ collapsed = false }) => (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className={`flex items-center gap-2.5 px-4 h-16 border-b border-gray-100 dark:border-gray-800 flex-shrink-0 ${collapsed ? 'justify-center' : ''}`}>
        <div className="w-8 h-8 bg-brand-500 rounded-lg flex items-center justify-center text-white font-bold text-sm flex-shrink-0">◈</div>
        {!collapsed && <span className="font-bold text-gray-900 dark:text-white text-lg">CollabBoard</span>}
      </div>

      {/* New Board CTA */}
      <div className={`px-3 py-4 border-b border-gray-100 dark:border-gray-800`}>
        <button
          onClick={() => navigate('/dashboard/boards')}
          className={`flex items-center gap-2 w-full bg-brand-500 hover:bg-brand-600 text-white text-sm font-medium rounded-lg px-3 py-2.5 transition-colors ${collapsed ? 'justify-center px-2' : ''}`}>
          <Plus size={16} />
          {!collapsed && 'New Board'}
        </button>
      </div>

      {/* Primary nav */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
        {NAV.map(({ label, icon: Icon, href }) => (
          <Link key={href} to={href}
            onClick={() => setMobileOpen(false)}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors group ${isActive(href)
              ? 'bg-brand-50 dark:bg-brand-900/30 text-brand-600 dark:text-brand-400 font-medium'
              : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white'} ${collapsed ? 'justify-center' : ''}`}>
            <Icon size={18} className="flex-shrink-0" />
            {!collapsed && label}
          </Link>
        ))}
      </nav>

      {/* Bottom nav */}
      <div className="px-3 py-3 border-t border-gray-100 dark:border-gray-800 space-y-0.5">
        {NAV_BOTTOM.map(({ label, icon: Icon, href }) => (
          <Link key={href} to={href}
            onClick={() => setMobileOpen(false)}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${isActive(href)
              ? 'bg-brand-50 dark:bg-brand-900/30 text-brand-600 dark:text-brand-400 font-medium'
              : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white'} ${collapsed ? 'justify-center' : ''}`}>
            <Icon size={18} className="flex-shrink-0" />
            {!collapsed && label}
          </Link>
        ))}

        {/* User card */}
        <div className={`flex items-center gap-3 px-3 py-2.5 mt-2 rounded-lg border border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50 ${collapsed ? 'justify-center' : ''}`}>
          <div className="w-7 h-7 rounded-full bg-brand-100 dark:bg-brand-900 flex items-center justify-center text-brand-600 dark:text-brand-400 font-semibold text-xs flex-shrink-0">
            {user?.name?.[0]?.toUpperCase() || 'U'}
          </div>
          {!collapsed && (
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-gray-900 dark:text-white truncate">{user?.name}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400 capitalize">{user?.subscription?.plan || 'free'}</p>
            </div>
          )}
          {!collapsed && (
            <div className="flex items-center gap-1">
              <button onClick={toggleTheme} className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded" aria-label="Toggle theme">
                {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
              </button>
              <button onClick={handleLogout} className="p-1 text-gray-400 hover:text-red-500 rounded" aria-label="Logout">
                <LogOut size={14} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen bg-gray-50 dark:bg-gray-950 overflow-hidden">
      {/* Desktop sidebar */}
      <aside className={`hidden lg:flex flex-col flex-shrink-0 bg-white dark:bg-gray-900 border-r border-gray-100 dark:border-gray-800 transition-all duration-300 ${sidebarOpen ? 'w-64' : 'w-16'}`}>
        <SidebarContent collapsed={!sidebarOpen} />
      </aside>

      {/* Mobile sidebar overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <aside className="absolute left-0 top-0 bottom-0 w-64 bg-white dark:bg-gray-900 shadow-2xl">
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top bar */}
        <header className="flex items-center justify-between h-16 px-4 lg:px-6 border-b border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 flex-shrink-0">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileOpen(true)} className="lg:hidden p-2 text-gray-500 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800">
              <Menu size={20} />
            </button>
            <button onClick={toggleSidebar} className="hidden lg:flex p-2 text-gray-500 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Toggle sidebar">
              {sidebarOpen ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}
            </button>
          </div>
          <div className="flex items-center gap-3">
            {user?.role === 'admin' && (
              <Link to="/admin" className="px-3 py-1.5 text-xs font-medium bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 rounded-full hover:bg-amber-200 transition-colors">
                Admin Panel
              </Link>
            )}
            <button onClick={toggleTheme} className="p-2 text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800">
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </header>

        {/* Page */}
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
