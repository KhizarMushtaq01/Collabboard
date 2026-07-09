import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Users, Layout, CreditCard,
  BarChart2, ScrollText, Settings, ArrowLeft
} from 'lucide-react';

const NAV = [
  { label: 'Overview', icon: LayoutDashboard, href: '/admin' },
  { label: 'Users', icon: Users, href: '/admin/users' },
  { label: 'Boards', icon: Layout, href: '/admin/boards' },
  { label: 'Subscriptions', icon: CreditCard, href: '/admin/subscriptions' },
  { label: 'Analytics', icon: BarChart2, href: '/admin/analytics' },
  { label: 'Audit Log', icon: ScrollText, href: '/admin/audit-log' },
  { label: 'Settings', icon: Settings, href: '/admin/settings' },
];

export default function AdminLayout() {
  const location = useLocation();
  const isActive = (href) => href === '/admin' ? location.pathname === '/admin' : location.pathname.startsWith(href);

  return (
    <div className="flex h-screen bg-gray-950 overflow-hidden">
      <aside className="w-60 flex-shrink-0 bg-gray-900 border-r border-gray-800 flex flex-col">
        <div className="flex items-center gap-2.5 px-4 h-16 border-b border-gray-800">
          <div className="w-8 h-8 bg-amber-500 rounded-lg flex items-center justify-center text-white font-bold text-sm">⚙</div>
          <span className="font-bold text-white text-base">Admin Panel</span>
        </div>
        <nav className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto">
          {NAV.map(({ label, icon: Icon, href }) => (
            <Link key={href} to={href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${isActive(href)
                ? 'bg-amber-900/30 text-amber-400 font-medium'
                : 'text-gray-400 hover:bg-gray-800 hover:text-white'}`}>
              <Icon size={17} className="flex-shrink-0" />
              {label}
            </Link>
          ))}
        </nav>
        <div className="px-3 py-3 border-t border-gray-800">
          <Link to="/dashboard" className="flex items-center gap-2 px-3 py-2.5 text-sm text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors">
            <ArrowLeft size={17} /> Back to App
          </Link>
        </div>
      </aside>
      <main className="flex-1 overflow-y-auto bg-gray-950 text-white">
        <Outlet />
      </main>
    </div>
  );
}
