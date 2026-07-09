import { Loader2 } from 'lucide-react';
export default function LoadingScreen() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="w-10 h-10 bg-brand-500 rounded-xl flex items-center justify-center text-white font-bold animate-pulse">◈</div>
        <Loader2 size={20} className="animate-spin text-brand-500" />
      </div>
    </div>
  );
}
