// ── Register ──────────────────────────────────────────────────────────────────
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import useAuthStore from '@/store/authStore';

const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().email('Valid email required'),
  password: z.string().min(8, 'Minimum 8 characters')
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, 'Must include uppercase, lowercase, and number'),
  confirmPassword: z.string(),
}).refine(d => d.password === d.confirmPassword, { message: 'Passwords do not match', path: ['confirmPassword'] });

const SERVER = import.meta.env.VITE_API_URL?.replace('/api', '') || '';

export function Register() {
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { register: registerUser } = useAuthStore();
  const navigate = useNavigate();

  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(registerSchema) });

  const onSubmit = async (data) => {
    setIsLoading(true);
    try {
      await registerUser({ name: data.name, email: data.email, password: data.password });
      toast.success('Account created! Please verify your email.');
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Registration failed.');
    } finally { setIsLoading(false); }
  };

  const Field = ({ name, label, type = 'text', placeholder, extra }) => (
    <div>
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">{label}</label>
      {extra ? (
        <div className="relative">
          <input {...register(name)} type={showPassword ? 'text' : type} placeholder={placeholder}
            className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-500 transition" />
          <button type="button" onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
      ) : (
        <input {...register(name)} type={type} placeholder={placeholder}
          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-500 transition" />
      )}
      {errors[name] && <p className="mt-1 text-xs text-red-500">{errors[name].message}</p>}
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 shadow-xl p-8">
          <div className="flex justify-center mb-8">
            <Link to="/" className="flex items-center gap-2 text-lg font-bold text-gray-900 dark:text-white">
              <div className="w-8 h-8 bg-brand-500 rounded-lg flex items-center justify-center text-white font-bold text-sm">◈</div>
              CollabBoard
            </Link>
          </div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white text-center mb-2">Create your account</h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm text-center mb-8">Free forever. No credit card required.</p>

          {/* OAuth */}
          <div className="grid grid-cols-3 gap-2 mb-6">
            <a href={`${SERVER}/api/auth/google`} className="flex items-center justify-center py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
              <svg width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
            </a>
            <a href={`${SERVER}/api/auth/facebook`} className="flex items-center justify-center py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="#1877F2"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
            </a>
            <a href={`${SERVER}/api/auth/twitter`} className="flex items-center justify-center py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" className="text-gray-800 dark:text-white"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
            </a>
          </div>

          <div className="relative mb-6">
            <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-200 dark:border-gray-700" /></div>
            <div className="relative flex justify-center text-xs text-gray-400 bg-white dark:bg-gray-900 px-2">or with email</div>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <Field name="name" label="Full name" placeholder="John Smith" />
            <Field name="email" label="Email" type="email" placeholder="you@company.com" />
            <Field name="password" label="Password" type="password" placeholder="Min. 8 chars with upper, lower, number" extra />
            <Field name="confirmPassword" label="Confirm password" type={showPassword ? 'text' : 'password'} placeholder="Repeat password" />

            <button type="submit" disabled={isLoading}
              className="w-full py-2.5 bg-brand-500 hover:bg-brand-600 disabled:opacity-60 text-white font-semibold rounded-xl text-sm flex items-center justify-center gap-2 mt-2">
              {isLoading && <Loader2 size={16} className="animate-spin" />}
              {isLoading ? 'Creating account…' : 'Create account'}
            </button>
          </form>

          <p className="mt-4 text-xs text-center text-gray-400">
            By signing up you agree to our{' '}
            <Link to="/terms" className="text-brand-600 hover:underline">Terms</Link> and{' '}
            <Link to="/privacy" className="text-brand-600 hover:underline">Privacy Policy</Link>.
          </p>
          <p className="mt-4 text-sm text-center text-gray-500 dark:text-gray-400">
            Already have an account?{' '}
            <Link to="/auth/login" className="text-brand-600 dark:text-brand-400 font-medium hover:underline">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

// ── Forgot Password ───────────────────────────────────────────────────────────
export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const api = (await import('@/lib/api')).default;
      await api.post('/auth/forgot-password', { email });
      setSent(true);
    } catch { toast.error('Request failed. Try again.'); }
    finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 shadow-xl p-8">
        <div className="flex justify-center mb-8">
          <Link to="/" className="flex items-center gap-2 text-lg font-bold text-gray-900 dark:text-white">
            <div className="w-8 h-8 bg-brand-500 rounded-lg flex items-center justify-center text-white font-bold text-sm">◈</div>
            CollabBoard
          </Link>
        </div>
        {sent ? (
          <div className="text-center">
            <div className="text-5xl mb-4">📧</div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Check your inbox</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">We emailed a password reset link to <strong>{email}</strong>. The link expires in 1 hour.</p>
            <Link to="/auth/login" className="mt-6 inline-block text-sm text-brand-600 hover:underline">Back to login</Link>
          </div>
        ) : (
          <>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white text-center mb-2">Forgot password?</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 text-center mb-8">Enter your email and we'll send a reset link.</p>
            <form onSubmit={submit} className="space-y-4">
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@company.com" required
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500" />
              <button type="submit" disabled={loading}
                className="w-full py-2.5 bg-brand-500 hover:bg-brand-600 disabled:opacity-60 text-white font-semibold rounded-xl text-sm flex items-center justify-center gap-2">
                {loading && <Loader2 size={16} className="animate-spin" />}
                Send reset link
              </button>
            </form>
            <p className="mt-4 text-sm text-center"><Link to="/auth/login" className="text-brand-600 dark:text-brand-400 hover:underline">Back to login</Link></p>
          </>
        )}
      </div>
    </div>
  );
}

// ── Reset Password ────────────────────────────────────────────────────────────
export function ResetPassword() {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const navigate = useNavigate();
  const { token } = useParams();

  const submit = async (e) => {
    e.preventDefault();
    if (password !== confirm) { toast.error('Passwords do not match'); return; }
    if (password.length < 8) { toast.error('Password must be at least 8 characters'); return; }
    setLoading(true);
    try {
      const api = (await import('@/lib/api')).default;
      await api.post(`/auth/reset-password/${token}`, { password });
      setDone(true);
      toast.success('Password reset successful!');
      setTimeout(() => navigate('/auth/login'), 2000);
    } catch (err) { toast.error(err.response?.data?.error || 'Reset failed.'); }
    finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 shadow-xl p-8">
        <div className="flex justify-center mb-8">
          <div className="w-8 h-8 bg-brand-500 rounded-lg flex items-center justify-center text-white font-bold text-sm">◈</div>
        </div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white text-center mb-2">Set new password</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 text-center mb-8">Choose a strong password for your account.</p>
        <form onSubmit={submit} className="space-y-4">
          <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="New password" required
            className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500" />
          <input type="password" value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="Confirm new password" required
            className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500" />
          <button type="submit" disabled={loading || done}
            className="w-full py-2.5 bg-brand-500 hover:bg-brand-600 disabled:opacity-60 text-white font-semibold rounded-xl text-sm flex items-center justify-center gap-2">
            {loading && <Loader2 size={16} className="animate-spin" />}
            {done ? 'Redirecting…' : 'Reset password'}
          </button>
        </form>
      </div>
    </div>
  );
}

// ── Verify Email ──────────────────────────────────────────────────────────────
export function VerifyEmail() {
  const { token } = useParams();
  const [status, setStatus] = useState('loading');
  const navigate = useNavigate();

  useEffect(async () => {
    try {
      const api = (await import('@/lib/api')).default;
      await api.get(`/auth/verify-email/${token}`);
      setStatus('success');
      setTimeout(() => navigate('/dashboard'), 3000);
    } catch { setStatus('error'); }
  }, [token]);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex items-center justify-center p-4">
      <div className="text-center">
        {status === 'loading' && <><Loader2 size={32} className="animate-spin text-brand-500 mx-auto mb-4" /><p className="text-gray-600 dark:text-gray-300">Verifying your email…</p></>}
        {status === 'success' && <><div className="text-6xl mb-4">✅</div><h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Email verified!</h2><p className="text-gray-500 dark:text-gray-400">Redirecting to your dashboard…</p></>}
        {status === 'error' && <><div className="text-6xl mb-4">❌</div><h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Verification failed</h2><p className="text-gray-500 dark:text-gray-400 mb-4">This link may have expired.</p><Link to="/auth/login" className="text-brand-600 hover:underline">Back to login</Link></>}
      </div>
    </div>
  );
}

export function MagicLink() { return <MagicLinkPage />; }
export function OtpVerify() { return <OtpPage />; }

function MagicLinkPage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [status, setStatus] = useState(token ? 'loading' : 'form');
  const [email, setEmail] = useState('');

  useEffect(() => {
    if (!token) return;
    (async () => {
      try {
        const api = (await import('@/lib/api')).default;
        const { data } = await api.get(`/auth/magic-link/${token}`);
        if (data.accessToken) localStorage.setItem('accessToken', data.accessToken);
        setStatus('success');
        navigate('/dashboard');
      } catch { setStatus('error'); }
    })();
  }, [token]);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 shadow-xl p-8 text-center">
        {status === 'loading' && <><Loader2 size={32} className="animate-spin text-brand-500 mx-auto mb-4" /><p>Signing you in…</p></>}
        {status === 'success' && <p>Signed in! Redirecting…</p>}
        {status === 'error' && <><p className="text-red-500 font-medium mb-3">Invalid or expired magic link.</p><Link to="/auth/login" className="text-brand-600 hover:underline text-sm">Request a new one</Link></>}
        {status === 'form' && <p className="text-gray-500 dark:text-gray-400 text-sm">Use the Login page Magic Link tab to request a link.</p>}
      </div>
    </div>
  );
}

function OtpPage() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 shadow-xl p-8 text-center">
        <p className="text-gray-500 dark:text-gray-400 text-sm">Use the Login page Phone tab to verify your OTP.</p>
        <Link to="/auth/login" className="mt-3 inline-block text-brand-600 hover:underline text-sm">Back to login</Link>
      </div>
    </div>
  );
}

// Missing imports for sub-pages that use useParams/useEffect
import { useParams, useEffect } from 'react';

export default Register;
