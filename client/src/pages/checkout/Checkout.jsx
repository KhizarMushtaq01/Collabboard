// ── CheckoutSuccess ───────────────────────────────────────────────────────────
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, ArrowRight } from 'lucide-react';

export function CheckoutSuccess() {
  const [params] = useSearchParams();
  const sessionId = params.get('session_id');
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex items-center justify-center p-4">
      <div className="text-center max-w-md">
        <div className="w-20 h-20 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-6">
          <CheckCircle2 size={40} className="text-green-500" />
        </div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-3">Payment successful!</h1>
        <p className="text-gray-500 dark:text-gray-400 mb-8">Your plan has been upgraded. You now have access to all premium features.</p>
        <Link to="/dashboard" className="inline-flex items-center gap-2 px-6 py-3 bg-brand-500 hover:bg-brand-600 text-white font-semibold rounded-xl">
          Go to Dashboard <ArrowRight size={16} />
        </Link>
      </div>
    </div>
  );
}

export function CheckoutCancel() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex items-center justify-center p-4">
      <div className="text-center max-w-md">
        <div className="text-5xl mb-6">😕</div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-3">Payment cancelled</h1>
        <p className="text-gray-500 dark:text-gray-400 mb-8">No worries — you haven't been charged. You can upgrade whenever you're ready.</p>
        <div className="flex gap-3 justify-center">
          <Link to="/pricing" className="px-5 py-2.5 bg-brand-500 hover:bg-brand-600 text-white font-semibold rounded-xl text-sm">View plans</Link>
          <Link to="/dashboard" className="px-5 py-2.5 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 rounded-xl text-sm hover:bg-gray-50 dark:hover:bg-gray-800">Back to dashboard</Link>
        </div>
      </div>
    </div>
  );
}

export function Invoice() {
  return (
    <div className="min-h-screen bg-white p-8 print:p-4">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-brand-500 rounded-lg flex items-center justify-center text-white font-bold text-sm">◈</div>
            <span className="font-bold text-xl">CollabBoard</span>
          </div>
          <div className="text-right text-sm text-gray-500">
            <p>Invoice</p>
            <p>{new Date().toLocaleDateString()}</p>
          </div>
        </div>
        <div className="border-t border-gray-200 pt-6 text-sm text-gray-600">
          <p>Invoice details load from <code>/api/payments/invoices/:id</code></p>
        </div>
        <button onClick={() => window.print()} className="mt-8 px-4 py-2 bg-brand-500 text-white rounded-xl text-sm font-medium print:hidden">Print Invoice</button>
      </div>
    </div>
  );
}

export default CheckoutSuccess;
