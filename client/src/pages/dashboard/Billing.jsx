import { useEffect, useState } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import { PayPalScriptProvider, PayPalButtons } from '@paypal/react-paypal-js';
import { CheckCircle2, Zap, Users, Crown, Loader2, CreditCard, Receipt } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import useAuthStore from '@/store/authStore';

const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY);

const PLANS = [
  { id: 'free', name: 'Free', price: 0, period: 'forever', icon: Zap, features: ['3 boards', '5 collaborators/board', '1 GB storage', 'Public sharing'] },
  { id: 'pro', name: 'Pro', price: 9, period: '/month', icon: Crown, highlight: true, features: ['Unlimited boards', '50 GB storage', 'Priority support', 'Custom templates', 'Version history', 'Export PNG/PDF'] },
  { id: 'team', name: 'Team', price: 29, period: '/month', icon: Users, features: ['Everything in Pro', 'Up to 25 members', 'Admin dashboard', 'SSO & SAML', 'Audit log'] },
];

export default function Billing() {
  const { user, updateUser } = useAuthStore();
  const [invoices, setInvoices] = useState([]);
  const [loadingInvoices, setLoadingInvoices] = useState(true);
  const [processing, setProcessing] = useState(null);
  const currentPlan = user?.subscription?.plan || 'free';

  useEffect(() => {
    api.get('/payments/invoices')
      .then(({ data }) => setInvoices(data.payments || []))
      .catch(() => {})
      .finally(() => setLoadingInvoices(false));
  }, []);

  const handleStripeCheckout = async (plan) => {
    setProcessing(plan);
    try {
      const stripe = await stripePromise;
      const { data } = await api.post('/payments/create-checkout-session', { plan });
      if (data.url) { window.location.href = data.url; return; }
      await stripe.redirectToCheckout({ sessionId: data.sessionId });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Checkout failed. Please try again.');
    } finally { setProcessing(null); }
  };

  const handleCancel = async () => {
    if (!confirm('Cancel subscription? You keep access until the billing period ends.')) return;
    try {
      await api.post('/payments/cancel-subscription');
      updateUser({ subscription: { ...user.subscription, cancelAtPeriodEnd: true } });
      toast.success('Subscription will cancel at period end.');
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  };

  return (
    <PayPalScriptProvider options={{ 'client-id': import.meta.env.VITE_PAYPAL_CLIENT_ID || 'test', currency: 'USD' }}>
      <div className="p-6 lg:p-8 max-w-5xl mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Billing & Plans</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Current plan: <span className="font-semibold text-brand-600 dark:text-brand-400 capitalize">{currentPlan}</span>
          </p>
        </div>

        {/* Plans */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-10">
          {PLANS.map(({ id, name, price, period, icon: Icon, features, highlight }) => {
            const isCurrent = currentPlan === id;
            return (
              <div key={id} className={`rounded-2xl border p-6 relative ${highlight ? 'bg-brand-500 border-brand-600 shadow-xl shadow-brand-500/20' : 'bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700'}`}>
                {highlight && <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 bg-amber-400 text-amber-900 text-xs font-bold rounded-full">POPULAR</span>}
                {isCurrent && <span className={`absolute top-3 right-3 px-2 py-0.5 text-xs font-semibold rounded-full ${highlight ? 'bg-white/20 text-white' : 'bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-400'}`}>✓ Active</span>}

                <div className={`w-10 h-10 rounded-xl mb-4 flex items-center justify-center ${highlight ? 'bg-white/20' : 'bg-gray-50 dark:bg-gray-800'}`}>
                  <Icon size={20} className={highlight ? 'text-white' : 'text-brand-500'} />
                </div>
                <h3 className={`text-lg font-bold mb-1 ${highlight ? 'text-white' : 'text-gray-900 dark:text-white'}`}>{name}</h3>
                <div className="flex items-end gap-1 mb-5">
                  <span className={`text-3xl font-bold ${highlight ? 'text-white' : 'text-gray-900 dark:text-white'}`}>${price}</span>
                  <span className={`text-sm mb-1 ${highlight ? 'text-brand-200' : 'text-gray-500'}`}>{period}</span>
                </div>
                <ul className="space-y-2 mb-7">
                  {features.map(f => (
                    <li key={f} className={`flex items-center gap-2 text-sm ${highlight ? 'text-brand-100' : 'text-gray-600 dark:text-gray-300'}`}>
                      <CheckCircle2 size={14} className={highlight ? 'text-brand-200 flex-shrink-0' : 'text-brand-500 flex-shrink-0'} />
                      {f}
                    </li>
                  ))}
                </ul>

                {!isCurrent && id !== 'free' && (
                  <div className="space-y-2">
                    <button onClick={() => handleStripeCheckout(id)} disabled={!!processing}
                      className={`w-full py-2.5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 ${highlight ? 'bg-white text-brand-600 hover:bg-brand-50' : 'bg-brand-500 text-white hover:bg-brand-600'} disabled:opacity-60`}>
                      {processing === id ? <Loader2 size={14} className="animate-spin" /> : <CreditCard size={14} />}
                      Pay with Card
                    </button>
                    <div className="rounded-xl overflow-hidden">
                      <PayPalButtons style={{ layout: 'horizontal', height: 40, tagline: false }}
                        createOrder={async () => {
                          const { data } = await api.post('/payments/paypal/create-order', { plan: id });
                          return data.orderId;
                        }}
                        onApprove={async (data) => {
                          await api.post('/payments/paypal/capture-order', { orderId: data.orderID });
                          toast.success(`Upgraded to ${name}!`);
                          updateUser({ subscription: { plan: id, status: 'active' } });
                        }}
                        onError={() => toast.error('PayPal payment failed.')}
                      />
                    </div>
                  </div>
                )}
                {isCurrent && id !== 'free' && !user?.subscription?.cancelAtPeriodEnd && (
                  <button onClick={handleCancel} className="w-full py-2 text-sm text-red-500 hover:bg-red-50 dark:hover:bg-red-900/10 rounded-xl border border-red-200 dark:border-red-800 mt-2">
                    Cancel subscription
                  </button>
                )}
                {id === 'free' && <p className={`text-center text-sm mt-2 ${highlight ? 'text-brand-200' : 'text-gray-400'}`}>No payment required</p>}
              </div>
            );
          })}
        </div>

        {/* Invoices */}
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-2 px-5 py-4 border-b border-gray-100 dark:border-gray-800">
            <Receipt size={16} className="text-gray-500" />
            <h2 className="font-semibold text-gray-900 dark:text-white text-sm">Payment history</h2>
          </div>
          {loadingInvoices ? (
            <div className="flex justify-center py-8"><Loader2 size={22} className="animate-spin text-brand-500" /></div>
          ) : invoices.length === 0 ? (
            <p className="text-center py-8 text-sm text-gray-500 dark:text-gray-400">No payments yet.</p>
          ) : (
            <div className="divide-y divide-gray-100 dark:divide-gray-800">
              {invoices.map(inv => (
                <div key={inv._id} className="flex items-center justify-between px-5 py-3">
                  <div>
                    <p className="text-sm font-medium text-gray-900 dark:text-white capitalize">{inv.plan} Plan</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{new Date(inv.createdAt).toLocaleDateString()} · {inv.provider}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${inv.status === 'succeeded' ? 'bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400' : 'bg-red-50 text-red-600'}`}>
                      {inv.status}
                    </span>
                    <span className="text-sm font-semibold text-gray-900 dark:text-white">${(inv.amount / 100).toFixed(2)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </PayPalScriptProvider>
  );
}
