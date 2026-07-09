import { useEffect } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import useAuthStore from '@/store/authStore';
import { useUIStore } from '@/store';

// Layouts
import PublicLayout from '@/components/layout/PublicLayout';
import DashboardLayout from '@/components/layout/DashboardLayout';
import AdminLayout from '@/components/layout/AdminLayout';

// Public pages
import Landing from '@/pages/public/Landing';
import Features from '@/pages/public/Features';
import Pricing from '@/pages/public/Pricing';
import About from '@/pages/public/About';
import Contact from '@/pages/public/Contact';
import Blog from '@/pages/public/Blog';
import BlogPost from '@/pages/public/BlogPost';
import Changelog from '@/pages/public/Changelog';
import Roadmap from '@/pages/public/Roadmap';
import Terms from '@/pages/public/Terms';
import Privacy from '@/pages/public/Privacy';
import Cookies from '@/pages/public/Cookies';
import Security from '@/pages/public/Security';
import Status from '@/pages/public/Status';

// Auth pages
import Login from '@/pages/auth/Login';
import Register from '@/pages/auth/Register';
import ForgotPassword from '@/pages/auth/ForgotPassword';
import ResetPassword from '@/pages/auth/ResetPassword';
import VerifyEmail from '@/pages/auth/VerifyEmail';
import MagicLink from '@/pages/auth/MagicLink';
import OtpVerify from '@/pages/auth/OtpVerify';

// Dashboard pages
import DashboardHome from '@/pages/dashboard/DashboardHome';
import Boards from '@/pages/dashboard/Boards';
import BoardCanvas from '@/pages/dashboard/BoardCanvas';
import Notes from '@/pages/dashboard/Notes';
import NoteEditor from '@/pages/dashboard/NoteEditor';
import Team from '@/pages/dashboard/Team';
import SharedBoards from '@/pages/dashboard/SharedBoards';
import Templates from '@/pages/dashboard/Templates';
import Profile from '@/pages/dashboard/Profile';
import Settings from '@/pages/dashboard/Settings';
import Billing from '@/pages/dashboard/Billing';
import Notifications from '@/pages/dashboard/Notifications';
import Activity from '@/pages/dashboard/Activity';

// Admin pages
import AdminOverview from '@/pages/admin/AdminOverview';
import AdminUsers from '@/pages/admin/AdminUsers';
import AdminBoards from '@/pages/admin/AdminBoards';
import AdminSubscriptions from '@/pages/admin/AdminSubscriptions';
import AdminAnalytics from '@/pages/admin/AdminAnalytics';
import AdminAuditLog from '@/pages/admin/AdminAuditLog';
import AdminSettings from '@/pages/admin/AdminSettings';

// Checkout pages
import Checkout from '@/pages/checkout/Checkout';
import CheckoutSuccess from '@/pages/checkout/CheckoutSuccess';
import CheckoutCancel from '@/pages/checkout/CheckoutCancel';
import Invoice from '@/pages/checkout/Invoice';

// Public board viewer
import PublicBoard from '@/pages/public/PublicBoard';

// Misc
import NotFound from '@/pages/NotFound';
import LoadingScreen from '@/components/ui/LoadingScreen';

// Route guard
const ProtectedRoute = ({ children, adminRequired = false }) => {
  const { isAuthenticated, isLoading, user } = useAuthStore();
  if (isLoading) return <LoadingScreen />;
  if (!isAuthenticated) return <Navigate to="/auth/login" replace />;
  if (adminRequired && user?.role !== 'admin') return <Navigate to="/dashboard" replace />;
  return children;
};

const GuestRoute = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuthStore();
  if (isLoading) return <LoadingScreen />;
  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  return children;
};

export default function App() {
  const navigate = useNavigate();
  const { init } = useAuthStore();
  const { theme } = useUIStore();

  useEffect(() => {
    init();
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [init, theme]); // added proper dependencies

  // ── Listen for logout event from api.js ──────────────────────────────
  useEffect(() => {
    const handleLogout = () => {
      // Clear any auth‑related state (already cleared in api.js)
      navigate('/auth/login', { replace: true });
    };

    window.addEventListener('auth:logout', handleLogout);
    return () => window.removeEventListener('auth:logout', handleLogout);
  }, [navigate]);

  return (
    <>
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: { borderRadius: '10px', background: '#1e293b', color: '#f8fafc', fontSize: '14px' },
          success: { iconTheme: { primary: '#6366f1', secondary: '#fff' } },
        }}
      />

      <Routes>
        {/* ── Public Marketing ─────────────────────────────────────── */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<Landing />} />
          <Route path="/features" element={<Features />} />
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/blog" element={<Blog />} />
          <Route path="/blog/:slug" element={<BlogPost />} />
          <Route path="/changelog" element={<Changelog />} />
          <Route path="/roadmap" element={<Roadmap />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/cookies" element={<Cookies />} />
          <Route path="/security" element={<Security />} />
          <Route path="/status" element={<Status />} />
        </Route>

        {/* ── Auth ────────────────────────────────────────────────── */}
        <Route path="/auth/login" element={<GuestRoute><Login /></GuestRoute>} />
        <Route path="/auth/register" element={<GuestRoute><Register /></GuestRoute>} />
        <Route path="/auth/forgot-password" element={<ForgotPassword />} />
        <Route path="/auth/reset-password/:token" element={<ResetPassword />} />
        <Route path="/auth/verify-email/:token" element={<VerifyEmail />} />
        <Route path="/auth/magic-link" element={<MagicLink />} />
        <Route path="/auth/otp" element={<OtpVerify />} />

        {/* ── Dashboard ───────────────────────────────────────────── */}
        <Route path="/dashboard" element={<ProtectedRoute><DashboardLayout /></ProtectedRoute>}>
          <Route index element={<DashboardHome />} />
          <Route path="boards" element={<Boards />} />
          <Route path="board/:id" element={<BoardCanvas />} />
          <Route path="notes" element={<Notes />} />
          <Route path="note/:id" element={<NoteEditor />} />
          <Route path="team" element={<Team />} />
          <Route path="shared" element={<SharedBoards />} />
          <Route path="templates" element={<Templates />} />
          <Route path="profile" element={<Profile />} />
          <Route path="settings" element={<Settings />} />
          <Route path="billing" element={<Billing />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="activity" element={<Activity />} />
        </Route>

        {/* ── Admin ───────────────────────────────────────────────── */}
        <Route path="/admin" element={<ProtectedRoute adminRequired><AdminLayout /></ProtectedRoute>}>
          <Route index element={<AdminOverview />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="boards" element={<AdminBoards />} />
          <Route path="subscriptions" element={<AdminSubscriptions />} />
          <Route path="analytics" element={<AdminAnalytics />} />
          <Route path="audit-log" element={<AdminAuditLog />} />
          <Route path="settings" element={<AdminSettings />} />
        </Route>

        {/* ── Checkout ────────────────────────────────────────────── */}
        <Route path="/checkout" element={<ProtectedRoute><Checkout /></ProtectedRoute>} />
        <Route path="/checkout/success" element={<ProtectedRoute><CheckoutSuccess /></ProtectedRoute>} />
        <Route path="/checkout/cancel" element={<CheckoutCancel />} />
        <Route path="/checkout/invoice/:id" element={<ProtectedRoute><Invoice /></ProtectedRoute>} />

        {/* ── Public Board ────────────────────────────────────────── */}
        <Route path="/board/public/:shareToken" element={<PublicBoard />} />
        <Route path="/board/guest/:shareToken" element={<PublicBoard guest />} />

        {/* ── 404 ─────────────────────────────────────────────────── */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}