import React, { useState, lazy, Suspense } from 'react';
import { 
  X, 
  ShieldAlert, 
  CheckCircle2, 
  UserPlus, 
  KeyRound, 
  Sparkles, 
  LogIn, 
  ShieldCheck,
  LogOut,
  Barcode
} from 'lucide-react';
import { useUni } from '../../context/UniContext';
import { parseUniversityRegNo } from '../../lib/regNoParser';
import { isLiveSupabaseConfigured } from '../../lib/supabase';
import { sounds } from '../../lib/soundEffects';
import { lookupRealStudent } from '../../lib/studentDirectory';
import { RawStudentEntry } from '../../types';

const IDCardBarcodeScanner = lazy(() =>
  import('./IDCardBarcodeScanner').then(m => ({ default: m.IDCardBarcodeScanner }))
);

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose }) => {
  const { currentUser, isAuthenticated, signIn, signUp, signOut } = useUni();
  const [tab, setTab] = useState<'signin' | 'create' | 'scan'>('signin');
  const [verifiedStudentData, setVerifiedStudentData] = useState<RawStudentEntry | null>(null);

  // Sign in form state
  const [signInIdentifier, setSignInIdentifier] = useState('');
  const [signInPassword, setSignInPassword] = useState('');
  const [signInError, setSignInError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Register form state
  const [regNo, setRegNo] = useState('');
  const [legalName, setLegalName] = useState('');
  const [alias, setAlias] = useState('');
  const [email, setEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [formError, setFormError] = useState('');
  const [realMatchName, setRealMatchName] = useState<string | null>(null);

  if (!isOpen) return null;

  const parsedReg = parseUniversityRegNo(regNo);

  const handleVerifiedFromBarcode = (student: RawStudentEntry, targetMode: 'create' | 'signin' = 'create') => {
    setVerifiedStudentData(student);
    setRegNo(student.reg_no);
    setLegalName(student.name);
    setSignInIdentifier(student.reg_no);
    const clean = student.name.replace(/[^a-zA-Z0-9\s]/g, '').toLowerCase().trim();
    const tokens = clean.split(/\s+/).filter(Boolean);
    const aliasBase = tokens.length > 1 ? `${tokens[0]}_${tokens[tokens.length - 1]}` : (tokens[0] || `sec_${student.reg_no.slice(-4)}`);
    setAlias(aliasBase.slice(0, 20));
    setRealMatchName(student.name);
    setTab(targetMode);
    sounds.playCoin();
  };

  const handleRegChange = async (val: string) => {
    setRegNo(val);
    const clean = val.trim();
    if (clean.length >= 10) {
      const found = await lookupRealStudent(clean);
      if (found) {
        setRealMatchName(found.legal_name);
        if (!legalName) setLegalName(found.legal_name);
        if (!alias) setAlias(found.alias);
      } else {
        setRealMatchName(null);
      }
    } else {
      setRealMatchName(null);
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setSignInError('');
    setIsSubmitting(true);
    sounds.playClick();

    if (!signInIdentifier.trim()) {
      setSignInError('Please enter your Register Number, @alias, or Email.');
      setIsSubmitting(false);
      return;
    }

    const res = await signIn(signInIdentifier, signInPassword);
    setIsSubmitting(false);

    if (res.success) {
      onClose();
    } else {
      setSignInError(res.error || 'Invalid credentials.');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    sounds.playClick();

    if (!parsedReg.isValid) {
      setFormError(parsedReg.errorMessage || 'Invalid Register Number format.');
      return;
    }
    if (!legalName.trim()) {
      setFormError('Official student name is required (held strictly private).');
      return;
    }
    if (!alias.trim() || alias.length < 3) {
      setFormError('Alias handle must be at least 3 characters.');
      return;
    }
    if (regPassword.length < 6) {
      setFormError('Password must be at least 6 characters.');
      return;
    }

    const studentEmail = email.trim() || `${alias.toLowerCase()}@saveetha.ac.in`;

    setIsSubmitting(true);
    const res = await signUp({
      email: studentEmail,
      password: regPassword,
      regNo,
      legalName,
      alias
    });
    setIsSubmitting(false);

    if (res.success) {
      onClose();
    } else {
      setFormError(res.error || `Registration failed for @${alias}.`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white border-[3px] border-black rounded-2xl w-full max-w-lg overflow-hidden shadow-[10px_10px_0_#000] flex flex-col text-black max-h-[90vh]">
        
        {/* Header */}
        <div className="p-4 sm:p-5 border-b-[3px] border-black flex items-center justify-between bg-[#e0e7ff]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#ffd400] border-2 border-black shadow-[2px_2px_0_#000] flex items-center justify-center text-black">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display font-black text-2xl sm:text-3xl text-black uppercase tracking-wide">
                Saveetha Student Identity
              </h2>
              <p className="text-[11px] text-slate-800 font-mono-code font-bold">
                {isLiveSupabaseConfigured ? '🟢 Live Supabase PostgreSQL & Auth' : '⚠️ Offline Directory Mode'}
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

        {/* Active Account Banner */}
        {isAuthenticated && (
          <div className="px-5 py-3 bg-[#9eff00] border-b-[3px] border-black flex items-center justify-between gap-3 text-xs font-mono-code">
            <div>
              <div className="text-black font-black flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                Signed in as @{currentUser.alias}
              </div>
              <div className="text-[11px] text-slate-900 font-bold mt-0.5">
                {currentUser.legal_name} • {currentUser.reg_no} ({currentUser.dept} • {currentUser.role?.toUpperCase() || 'STUDENT'})
              </div>
            </div>
            <button
              type="button"
              onClick={async () => {
                sounds.playClick();
                await signOut();
                onClose();
              }}
              className="px-3 py-1.5 rounded-lg bg-[#ff66a3] hover:bg-rose-400 border-2 border-black shadow-[2px_2px_0_#000] text-black font-black flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        )}

        {/* 3-Tab switcher */}
        <div className="grid grid-cols-3 p-1.5 bg-[#f4f4f0] border-b-[3px] border-black text-xs font-mono-code font-black gap-1.5">
          <button
            onClick={() => setTab('signin')}
            className={`py-2 px-2 rounded-lg transition-all text-center flex items-center justify-center gap-1.5 border-2 ${
              tab === 'signin' ? 'bg-black text-white border-black' : 'bg-white text-black border-black hover:bg-[#ffd400]'
            }`}
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Sign In</span>
          </button>
          <button
            onClick={() => setTab('create')}
            className={`py-2 px-2 rounded-lg transition-all text-center flex items-center justify-center gap-1.5 border-2 ${
              tab === 'create' ? 'bg-black text-white border-black' : 'bg-white text-black border-black hover:bg-[#4ade80]'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Register</span>
          </button>
          <button
            onClick={() => setTab('scan')}
            className={`py-2 px-2 rounded-lg transition-all text-center flex items-center justify-center gap-1.5 border-2 ${
              tab === 'scan' ? 'bg-[#1ac2ff] text-black border-black shadow-[2px_2px_0_#000]' : 'bg-white text-black border-black hover:bg-[#ff66a3]'
            }`}
          >
            <Barcode className="w-3.5 h-3.5" />
            <span>ID Barcode</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto max-h-[72vh] space-y-4 bg-[#fcfbf6]">
          
          {/* TAB: ID CARD BARCODE SCANNER */}
          {tab === 'scan' && (
            <div className="space-y-4">
              <Suspense fallback={<div className="p-8 text-center text-xs text-slate-700 font-mono-code font-bold">Loading barcode scanner...</div>}>
                <IDCardBarcodeScanner onVerified={handleVerifiedFromBarcode} />
              </Suspense>
              <div className="p-3 bg-[#f4f4f0] border-2 border-black rounded-xl text-xs text-slate-800 font-mono-code space-y-1">
                <div className="font-black text-black">Why verify by Name &amp; Barcode?</div>
                <div>Saveetha physical ID cards encode your Roll/Reference number in the barcode. Matching runs case-free across all 5,040 verified SEC student records with spelling tolerance.</div>
              </div>
            </div>
          )}

          {/* TAB 1: SIGN IN */}
          {tab === 'signin' && (
            <form onSubmit={handleSignIn} className="space-y-4">
              <button
                type="button"
                onClick={() => setTab('scan')}
                className="w-full p-2.5 rounded-xl bg-[#ffd400] hover:bg-[#1ac2ff] border-2 border-black shadow-[3px_3px_0_#000] text-xs font-mono-code font-black text-black flex items-center justify-between transition-all cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <Barcode className="w-4 h-4 text-black" />
                  <span>First time? Scan Physical ID Card / Verify by Name</span>
                </div>
                <span className="text-[10px] text-white bg-black px-2 py-0.5 rounded-full">
                  Verify →
                </span>
              </button>

              {signInError && (
                <div className="p-3 bg-[#ffe4e6] border-2 border-black rounded-xl text-xs font-mono-code font-bold text-black flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0 text-rose-700" />
                  <span>{signInError}</span>
                </div>
              )}

              <div>
                <label className="text-xs font-mono-code font-black text-black block mb-1">
                  Register Number, @alias, or Email
                </label>
                <input
                  type="text"
                  placeholder="e.g. 212224080025 or @alias"
                  value={signInIdentifier}
                  onChange={(e) => setSignInIdentifier(e.target.value)}
                  className="w-full bg-white border-2 border-black rounded-xl px-3 py-2.5 text-xs text-black placeholder-slate-500 focus:outline-none font-mono-code font-semibold"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-mono-code font-black text-black block mb-1">
                  Password
                </label>
                <input
                  type="password"
                  placeholder="Enter your password"
                  value={signInPassword}
                  onChange={(e) => setSignInPassword(e.target.value)}
                  className="w-full bg-white border-2 border-black rounded-xl px-3 py-2.5 text-xs text-black placeholder-slate-500 focus:outline-none font-mono-code font-semibold"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="unisec-neo-window-btn w-full justify-center !mt-2"
              >
                <LogIn className="w-4 h-4" />
                <span>{isSubmitting ? 'Authenticating...' : 'Sign In to UniSEC Enclave'}</span>
              </button>

              <div className="pt-1 text-center text-xs font-mono-code font-bold text-slate-700">
                New Saveetha student?{' '}
                <button
                  type="button"
                  onClick={() => setTab('create')}
                  className="text-indigo-700 hover:underline font-black"
                >
                  Create verified account →
                </button>
              </div>
            </form>
          )}

          {/* TAB 2: REGISTER */}
          {tab === 'create' && (
            <form onSubmit={handleCreate} className="space-y-4">
              <button
                type="button"
                onClick={() => setTab('scan')}
                className="w-full p-2.5 rounded-xl bg-[#9eff00] hover:bg-[#1ac2ff] border-2 border-black shadow-[3px_3px_0_#000] text-xs font-mono-code font-black text-black flex items-center justify-between transition-all cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <Barcode className="w-4 h-4 text-black" />
                  <span>Scan Physical ID Card Barcode / Verify by Name</span>
                </div>
                <span className="text-[10px] text-white bg-black px-2 py-0.5 rounded-full font-bold">
                  Auto-Fill →
                </span>
              </button>

              {verifiedStudentData && (
                <div className="p-3 bg-[#dcfce7] border-2 border-black rounded-xl text-xs font-mono-code text-black flex items-center gap-2 font-bold">
                  <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                  <div>
                    <span className="font-black">ID Card Verified:</span> {verifiedStudentData.name} ({verifiedStudentData.dept} • Year {verifiedStudentData.year})
                  </div>
                </div>
              )}

              {formError && (
                <div className="p-3 bg-[#ffe4e6] border-2 border-black rounded-xl text-xs font-mono-code font-bold text-black flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0 text-rose-700" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Register Number Input */}
              <div>
                <label className="text-xs font-mono-code font-black text-black block mb-1">
                  University Register Number (12-digit SEC)
                </label>
                <input 
                  type="text" 
                  placeholder="e.g. 212224040001" 
                  value={regNo}
                  onChange={(e) => handleRegChange(e.target.value)}
                  className="w-full bg-white border-2 border-black rounded-xl px-3 py-2 text-xs font-mono-code font-bold text-black placeholder-slate-500 focus:outline-none"
                  required
                />
                {regNo && (
                  <div className="mt-1.5 text-[11px] font-mono-code space-y-0.5">
                    {parsedReg.isValid ? (
                      <div className="text-emerald-800 flex items-center gap-1 font-black">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Locked Cohort: {parsedReg.dept} Class of &apos;{String(parsedReg.batchYear).slice(-2)} (Sec {parsedReg.section})</span>
                      </div>
                    ) : (
                      <span className="text-amber-800 font-bold">
                        {parsedReg.errorMessage || 'Enter 12-digit Saveetha Reg No e.g. 212224040001'}
                      </span>
                    )}
                    {realMatchName && (
                      <div className="text-indigo-800 flex items-center gap-1 font-bold">
                        <Sparkles className="w-3.5 h-3.5 text-indigo-700" />
                        <span>Saveetha Student Verified: <strong>{realMatchName}</strong></span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Legal Name */}
              <div>
                <label className="text-xs font-mono-code font-black text-black block mb-1">
                  Legal Student Name <span className="text-amber-800 text-[10px] font-bold">(Private)</span>
                </label>
                <input 
                  type="text" 
                  placeholder="Official name on your college ID card" 
                  value={legalName}
                  onChange={(e) => setLegalName(e.target.value)}
                  className="w-full bg-white border-2 border-black rounded-xl px-3 py-2 text-xs font-bold text-black placeholder-slate-500 focus:outline-none"
                  required
                />
              </div>

              {/* Public Alias */}
              <div>
                <label className="text-xs font-mono-code font-black text-black block mb-1">
                  Public Alias <span className="text-indigo-800 text-[10px] font-bold">(Visible on threads &amp; boards)</span>
                </label>
                <div className="flex items-center bg-white border-2 border-black rounded-xl px-3 py-2">
                  <span className="text-slate-600 font-mono-code font-black text-xs mr-1">@</span>
                  <input 
                    type="text" 
                    placeholder="your_alias" 
                    value={alias}
                    onChange={(e) => setAlias(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                    className="w-full bg-transparent text-xs font-bold text-black placeholder-slate-500 focus:outline-none font-mono-code"
                    required
                  />
                </div>
              </div>

              {/* Email */}
              <div>
                <label className="text-xs font-mono-code font-black text-black block mb-1">
                  Student Email <span className="text-slate-600 text-[10px] font-bold">(Optional • defaults to @saveetha.ac.in)</span>
                </label>
                <input 
                  type="email" 
                  placeholder={alias ? `${alias}@saveetha.ac.in` : 'student@saveetha.ac.in'} 
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-white border-2 border-black rounded-xl px-3 py-2 text-xs font-semibold text-black placeholder-slate-500 focus:outline-none font-mono-code"
                />
              </div>

              {/* Password */}
              <div>
                <label className="text-xs font-mono-code font-black text-black block mb-1">
                  Password (min 6 chars)
                </label>
                <input 
                  type="password" 
                  placeholder="Create a strong password" 
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  className="w-full bg-white border-2 border-black rounded-xl px-3 py-2 text-xs font-semibold text-black placeholder-slate-500 focus:outline-none font-mono-code"
                  minLength={6}
                  required
                />
              </div>

              <button 
                type="submit"
                disabled={!parsedReg.isValid || isSubmitting}
                className="unisec-neo-window-btn w-full justify-center disabled:opacity-40"
              >
                <UserPlus className="w-4 h-4" />
                <span>{isSubmitting ? 'Registering...' : 'Create Account & Claim 🪙1,000 Credit Line'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
