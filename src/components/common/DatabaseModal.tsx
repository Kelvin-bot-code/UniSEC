import React, { useState, useEffect } from 'react';
import { 
  Database, 
  X, 
  CheckCircle2, 
  AlertTriangle, 
  Copy, 
  ExternalLink, 
  RefreshCw, 
  Terminal, 
  ShieldCheck,
  Server,
  Zap,
  Check
} from 'lucide-react';
import {
  checkSupabaseHealth,
  isUsingCustomSupabaseOverride,
  normalizeSupabaseUrl,
  SupabaseHealth
} from '../../lib/supabase';
import { sounds } from '../../lib/soundEffects';

interface DatabaseModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DatabaseModal: React.FC<DatabaseModalProps> = ({ isOpen, onClose }) => {
  const [health, setHealth] = useState<SupabaseHealth | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [copiedSeed, setCopiedSeed] = useState(false);
  const [customUrl, setCustomUrl] = useState('');
  const [customKey, setCustomKey] = useState('');
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadHealth();
      try {
        const saved = localStorage.getItem('unisec_custom_supabase_config');
        if (saved) {
          const parsed = JSON.parse(saved);
          setCustomUrl(parsed.url || '');
          setCustomKey(parsed.anonKey || '');
        }
      } catch (e) {
        // ignore
      }
    }
  }, [isOpen]);

  const loadHealth = async () => {
    setIsLoading(true);
    const res = await checkSupabaseHealth();
    setHealth(res);
    setIsLoading(false);
  };

  if (!isOpen) return null;

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    sounds.playClick();

    const normalizedUrl = normalizeSupabaseUrl(customUrl);
    if (normalizedUrl && customKey.trim()) {
      localStorage.setItem('unisec_custom_supabase_config', JSON.stringify({
        url: normalizedUrl,
        anonKey: customKey.trim()
      }));
      setSaveSuccess(true);
      setTimeout(() => {
        setSaveSuccess(false);
        window.location.reload();
      }, 1000);
    } else {
      localStorage.removeItem('unisec_custom_supabase_config');
      window.location.reload();
    }
  };

  const handleClearOverride = () => {
    sounds.playClick();
    localStorage.removeItem('unisec_custom_supabase_config');
    window.location.reload();
  };

  const handleCopyEnvSnippet = () => {
    sounds.playClick();
    const snippet = `VITE_SUPABASE_URL=${customUrl || 'https://YOUR_PROJECT_ID.supabase.co'}\nVITE_SUPABASE_ANON_KEY=${customKey || 'YOUR_SUPABASE_ANON_PUBLIC_KEY'}`;
    navigator.clipboard.writeText(snippet);
    setCopiedSeed(true);
    setTimeout(() => setCopiedSeed(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-xl bg-white border-[3px] border-black rounded-2xl overflow-hidden shadow-[10px_10px_0_#000] flex flex-col text-black max-h-[90vh]">
        
        {/* Header */}
        <div className="p-5 border-b-[3px] border-black flex items-center justify-between bg-[#e0f2fe]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#9eff00] border-2 border-black shadow-[2px_2px_0_#000] flex items-center justify-center text-black">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display font-black text-2xl sm:text-3xl text-black uppercase tracking-wide flex items-center gap-2">
                <span>Database &amp; Architecture</span>
                <span className="text-[10px] font-mono-code font-black px-2 py-0.5 rounded-full bg-black text-[#9eff00]">
                  $0 STACK
                </span>
              </h2>
              <p className="text-[11px] text-slate-800 font-mono-code font-bold">
                Supabase / Neon PostgreSQL + Realtime Data Sync
              </p>
            </div>
          </div>
          <button 
            onClick={onClose} 
            className="p-1.5 rounded-lg text-black bg-white hover:bg-[#ff66a3] border-2 border-black shadow-[2px_2px_0_#000] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body Content */}
        <div className="p-5 overflow-y-auto space-y-5 text-xs font-mono-code bg-[#fcfbf6]">
          
          {/* Live Status Pill Card */}
          <div className={`p-4 rounded-xl border-2 border-black shadow-[4px_4px_0_#000] flex items-center justify-between ${
            health?.connected ? 'bg-[#9eff00] text-black' : 'bg-[#ffd400] text-black'
          }`}>
            <div className="flex items-center gap-3">
              {health?.connected ? (
                <CheckCircle2 className="w-6 h-6 text-black shrink-0" />
              ) : (
                <Zap className="w-6 h-6 text-black shrink-0" />
              )}
              <div>
                <div className="font-anime font-black text-sm text-black flex items-center gap-2">
                  <span>{health?.connected ? 'Supabase Live Connected' : 'Local Offline Engine Active'}</span>
                  {health?.latencyMs ? (
                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-black text-white font-bold">
                      {health.latencyMs}ms
                    </span>
                  ) : null}
                </div>
                <div className="text-[11px] text-slate-900 font-bold mt-0.5">
                  {health?.message || 'Ready for live PostgreSQL connection'}
                </div>
              </div>
            </div>

            <button 
              onClick={loadHealth}
              disabled={isLoading}
              className="p-2 rounded-lg bg-white hover:bg-[#1ac2ff] text-black border-2 border-black shadow-[2px_2px_0_#000] flex items-center gap-1 transition-all font-black cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span className="text-[10px] hidden sm:inline">Test Ping</span>
            </button>
          </div>

          {/* Quick Connect Form */}
          <form onSubmit={handleSaveConfig} className="p-4 bg-white border-2 border-black rounded-xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-black text-black flex items-center gap-1.5">
                <Server className="w-3.5 h-3.5 text-black" />
                Connect Live Supabase Project
              </span>
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-800 block mb-1">
                Project URL (e.g. https://xyzcompany.supabase.co)
              </label>
              <input
                type="text"
                placeholder="https://YOUR_PROJECT_ID.supabase.co"
                value={customUrl}
                onChange={(e) => setCustomUrl(e.target.value)}
                className="w-full bg-[#f4f4f0] border-2 border-black rounded-lg px-3 py-2 text-xs font-bold text-black placeholder-slate-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-800 block mb-1">
                Anon Public Key (eyJhbGciOiJIUzI1NiIsInR5cCI...)
              </label>
              <input
                type="password"
                placeholder="eyJhbGciOiJIUzI1NiIs..."
                value={customKey}
                onChange={(e) => setCustomKey(e.target.value)}
                className="w-full bg-[#f4f4f0] border-2 border-black rounded-lg px-3 py-2 text-xs font-bold text-black placeholder-slate-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between pt-1 gap-2">
              <button
                type="submit"
                className="px-4 py-2 bg-[#4ade80] hover:bg-[#1ac2ff] border-2 border-black shadow-[3px_3px_0_#000] text-black font-anime font-black rounded-lg transition-all text-xs flex items-center gap-1.5 cursor-pointer"
              >
                {saveSuccess ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Saved &amp; Reloading...</span>
                  </>
                ) : (
                  <>
                    <Zap className="w-3.5 h-3.5" />
                    <span>Apply Credentials</span>
                  </>
                )}
              </button>

              {isUsingCustomSupabaseOverride && (
                <button
                  type="button"
                  onClick={handleClearOverride}
                  className="px-3 py-2 bg-[#ff66a3] hover:bg-rose-400 text-black font-black border-2 border-black rounded-lg text-xs cursor-pointer"
                >
                  Reset Override
                </button>
              )}

              <button
                type="button"
                onClick={handleCopyEnvSnippet}
                className="px-3 py-2 bg-[#f4f4f0] hover:bg-[#ffd400] text-black font-bold border-2 border-black rounded-lg text-xs flex items-center gap-1.5 cursor-pointer"
              >
                {copiedSeed ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedSeed ? 'Copied .env' : 'Copy .env snippet'}</span>
              </button>
            </div>
          </form>

          {/* Database Setup Steps */}
          <div className="space-y-2.5">
            <div className="text-xs font-black text-black flex items-center gap-1.5">
              <Terminal className="w-3.5 h-3.5 text-black" />
              Supabase Setup Steps
            </div>

            <div className="p-3 bg-white border-2 border-black rounded-xl space-y-2 text-slate-800 text-[11px] leading-relaxed font-semibold">
              <div className="flex items-start gap-2">
                <span className="w-4 h-4 rounded-full bg-[#ffd400] border border-black text-black text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">1</span>
                <div>
                  <strong className="text-black font-black">Create Supabase Project:</strong> Open{' '}
                  <a href="https://supabase.com" target="_blank" rel="noreferrer" className="text-indigo-800 font-bold underline inline-flex items-center gap-0.5">
                    supabase.com <ExternalLink className="w-3 h-3" />
                  </a>{' '}
                  and spin up a free project (Choose closest region e.g. Mumbai / Singapore).
                </div>
              </div>

              <div className="flex items-start gap-2">
                <span className="w-4 h-4 rounded-full bg-[#ffd400] border border-black text-black text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">2</span>
                <div>
                  <strong className="text-black font-black">Run Lightweight Schema SQL (27 KB):</strong> Open Supabase SQL Editor and run{' '}
                  <code className="text-black font-black bg-[#f4f4f0] border border-black px-1 py-0.5 rounded">supabase/01_schema_only.sql</code> (creates all tables, RLS, and credit line functions).
                </div>
              </div>

              <div className="flex items-start gap-2">
                <span className="w-4 h-4 rounded-full bg-[#ffd400] border border-black text-black text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">3</span>
                <div>
                  <strong className="text-black font-black">Import 5,040 Students via CSV:</strong> Open <strong>Table Editor</strong> → <code className="text-black font-black bg-[#9eff00] border border-black px-1 py-0.5 rounded">student_directory</code> → <strong>Insert</strong> → <strong>Import data from CSV</strong> and upload{' '}
                  <code className="text-black font-black bg-[#f4f4f0] border border-black px-1 py-0.5 rounded">supabase/students_directory.csv</code>.
                </div>
              </div>

              <div className="flex items-start gap-2">
                <span className="w-4 h-4 rounded-full bg-[#ffd400] border border-black text-black text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">4</span>
                <div>
                  <strong className="text-black font-black">Copy API Keys:</strong> Go to Project Settings → API, copy Project URL &amp; anon key, paste them above, and click Apply!
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t-[3px] border-black bg-[#f4f4f0] flex items-center justify-between text-[11px] text-black font-bold">
          <div className="flex items-center gap-1.5 text-emerald-800">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Private Names Protected</span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-white hover:bg-[#ff66a3] text-black border-2 border-black shadow-[2px_2px_0_#000] rounded-lg text-xs font-black transition-all cursor-pointer"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};
