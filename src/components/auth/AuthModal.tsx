import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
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
  Barcode,
  Search,
  Lock,
} from 'lucide-react';
import { useUni } from '../../context/UniContext';
import { parseUniversityRegNo } from '../../lib/regNoParser';
import { isLiveSupabaseConfigured } from '../../lib/supabase';
import { sounds } from '../../lib/soundEffects';
import { lookupRealStudent, searchRealStudents, entryToUserProfile } from '../../lib/studentDirectory';
import { RawStudentEntry, UserProfile } from '../../types';

const IDCardBarcodeScanner = lazy(() =>
  import('./IDCardBarcodeScanner').then((m) => ({ default: m.IDCardBarcodeScanner }))
);

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  required?: boolean;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, required = false }) => {
  const { currentUser, allUsers, isAuthenticated, signIn, signUp, signOut } = useUni();
  const [tab, setTab] = useState<'signin' | 'create' | 'scan'>('signin');
  const [verifiedStudentData, setVerifiedStudentData] = useState<RawStudentEntry | null>(null);

  // Sign in form state
  const [signInIdentifier, setSignInIdentifier] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<UserProfile | null>(null);
  const [nameSuggestions, setNameSuggestions] = useState<UserProfile[]>([]);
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

  const searchTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (searchTimerRef.current) window.clearTimeout(searchTimerRef.current);
    };
  }, []);

  if (!isOpen) return null;

  const parsedReg = parseUniversityRegNo(regNo);

  const handleIdentifierInputChange = (val: string) => {
    setSignInIdentifier(val);
    setSelectedStudent(null);
    setSignInError('');

    if (searchTimerRef.current) window.clearTimeout(searchTimerRef.current);
    const clean = val.trim();
    if (clean.length < 2) {
      setNameSuggestions([]);
      return;
    }

    searchTimerRef.current = window.setTimeout(async () => {
      const cleanLower = clean.replace(/^@/, '').toLowerCase();
      const [dirMatches] = await Promise.all([searchRealStudents(clean, 10)]);
      const liveMatches = allUsers.filter(
        (u) =>
          u.legal_name.toLowerCase().includes(cleanLower) ||
          u.alias.toLowerCase().includes(cleanLower) ||
          u.reg_no.toLowerCase().includes(cleanLower)
      );

      // Merge live accounts first, deduplicated by reg_no
      const seen = new Set<string>();
      const merged: UserProfile[] = [];
      for (const item of [...liveMatches, ...dirMatches]) {
        if (!seen.has(item.reg_no)) {
          seen.add(item.reg_no);
          merged.push(item);
        }
      }
      setNameSuggestions(merged.slice(0, 10));
    }, 80);
  };

  const handlePickStudent = (student: UserProfile) => {
    sounds.playCoin();
    setSelectedStudent(student);
    setSignInIdentifier(student.legal_name);
    setNameSuggestions([]);
    setSignInError('');
    if (!signInPassword) {
      setSignInPassword('12345');
    }
  };

  const handleVerifiedFromBarcode = async (
    student: RawStudentEntry,
    targetMode: 'create' | 'signin' = 'signin'
  ) => {
    setVerifiedStudentData(student);
    setRegNo(student.reg_no);
    setLegalName(student.name);
    const profile = entryToUserProfile(student);
    setSelectedStudent(profile);
    setSignInIdentifier(student.name);
    setNameSuggestions([]);
    setAlias(profile.alias);
    setRealMatchName(student.name);
    sounds.playCoin();

    if (targetMode === 'signin') {
      setTab('signin');
      setSignInPassword('12345');
      setSignInError('');
      setIsSubmitting(true);
      const res = await signIn(student.reg_no, '12345');
      setIsSubmitting(false);
      if (res.success) {
        onClose();
      } else {
        setSignInError(res.error || 'Could not authenticate scanned ID.');
      }
    } else {
      setTab('create');
    }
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

    const lookupTarget = selectedStudent?.reg_no || signInIdentifier.trim();
    if (!lookupTarget) {
      setSignInError('Please select your name, enter Reg No / @alias, or scan your ID Card.');
      return;
    }
    if (!signInPassword.trim()) {
      setSignInError('Please enter password (12345 is universal pass for all verified students).');
      return;
    }

    setIsSubmitting(true);
    sounds.playClick();
    const res = await signIn(lookupTarget, signInPassword);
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
    if (regPassword.trim() !== '12345' && regPassword.length < 6) {
      setFormError('Enter universal pass 12345 or a custom password of at least 6 characters.');
      return;
    }

    const studentEmail = email.trim() || `${alias.toLowerCase()}@saveetha.ac.in`;

    setIsSubmitting(true);
    const res = await signUp({
      email: studentEmail,
      password: regPassword,
      regNo,
      legalName,
      alias,
    });
    setIsSubmitting(false);

    if (res.success) {
      onClose();
    } else {
      setFormError(res.error || `Registration failed for @${alias}.`);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in ${
        required ? 'bg-black/75 backdrop-blur-md' : 'bg-black/60 backdrop-blur-sm'
      }`}
    >
      <div className="bg-white border-[3px] border-black rounded-2xl w-full max-w-lg overflow-hidden shadow-[10px_10px_0_#000] flex flex-col text-black max-h-[92vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b-[3px] border-black flex items-center justify-between bg-[#e0e7ff]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#ffd400] border-2 border-black shadow-[2px_2px_0_#000] flex items-center justify-center text-black shrink-0">
              {required ? <Lock className="w-5 h-5" /> : <KeyRound className="w-5 h-5" />}
            </div>
            <div>
              <h2 className="font-display font-black text-xl sm:text-2xl text-black uppercase tracking-wide flex items-center gap-2">
                <span>Saveetha Student Sign In</span>
                {required && (
                  <span className="text-[10px] font-mono-code font-black px-2 py-0.5 rounded bg-[#ff66a3] text-black border border-black">
                    REQUIRED
                  </span>
                )}
              </h2>
              <p className="text-[11px] text-slate-800 font-mono-code font-bold">
                {isLiveSupabaseConfigured ? '🟢 Campus Auth Active • Scan ID or Select Name' : '🎓 Verified SEC Directory • Select Name or Scan ID'}
              </p>
            </div>
          </div>
          {!required && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-black bg-white hover:bg-[#ff66a3] border-2 border-black shadow-[2px_2px_0_#000] cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          )}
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
                if (!required) onClose();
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
            type="button"
            onClick={() => setTab('signin')}
            className={`py-2 px-2 rounded-lg transition-all text-center flex items-center justify-center gap-1.5 border-2 cursor-pointer ${
              tab === 'signin' ? 'bg-black text-white border-black' : 'bg-white text-black border-black hover:bg-[#ffd400]'
            }`}
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Name / Sign In</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('scan')}
            className={`py-2 px-2 rounded-lg transition-all text-center flex items-center justify-center gap-1.5 border-2 cursor-pointer ${
              tab === 'scan'
                ? 'bg-[#1ac2ff] text-black border-black shadow-[2px_2px_0_#000]'
                : 'bg-white text-black border-black hover:bg-[#9eff00]'
            }`}
          >
            <Barcode className="w-3.5 h-3.5" />
            <span>ID Barcode</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('create')}
            className={`py-2 px-2 rounded-lg transition-all text-center flex items-center justify-center gap-1.5 border-2 cursor-pointer ${
              tab === 'create' ? 'bg-black text-white border-black' : 'bg-white text-black border-black hover:bg-[#4ade80]'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Register</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto max-h-[72vh] space-y-4 bg-[#fcfbf6]">
          {/* TAB: ID CARD BARCODE SCANNER */}
          {tab === 'scan' && (
            <div className="space-y-4">
              <Suspense
                fallback={
                  <div className="p-8 text-center text-xs text-slate-700 font-mono-code font-bold">
                    Loading barcode scanner...
                  </div>
                }
              >
                <IDCardBarcodeScanner onVerified={handleVerifiedFromBarcode} />
              </Suspense>
            </div>
          )}

          {/* TAB 1: SIGN IN WITH NAME SELECT OR IDENTIFIER + PASS 12345 */}
          {tab === 'signin' && (
            <form onSubmit={handleSignIn} className="space-y-4">
              <button
                type="button"
                onClick={() => setTab('scan')}
                className="w-full p-2.5 rounded-xl bg-[#ffd400] hover:bg-[#1ac2ff] border-2 border-black shadow-[3px_3px_0_#000] text-xs font-mono-code font-black text-black flex items-center justify-between transition-all cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <Barcode className="w-4 h-4 text-black" />
                  <span>Scan Physical ID Card Barcode (Auto Sign-In)</span>
                </div>
                <span className="text-[10px] text-white bg-black px-2 py-0.5 rounded-full">Scan ID →</span>
              </button>

              {signInError && (
                <div className="p-3 bg-[#ffe4e6] border-2 border-black rounded-xl text-xs font-mono-code font-bold text-black flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0 text-rose-700" />
                  <span>{signInError}</span>
                </div>
              )}

              {/* Search Name / Reg No / Ref No + Instant Pick Dropdown */}
              <div className="relative">
                <label className="text-xs font-mono-code font-black text-black block mb-1">
                  Enter Your Name &amp; Select (or Reg No / @alias)
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Type student name (e.g. Kavin S) or 2122..."
                    value={signInIdentifier}
                    onChange={(e) => handleIdentifierInputChange(e.target.value)}
                    className="w-full bg-white border-2 border-black rounded-xl pl-8 pr-14 py-2.5 text-xs text-black placeholder-slate-500 focus:outline-none font-mono-code font-bold"
                    autoComplete="off"
                    required
                  />
                  {signInIdentifier && (
                    <button
                      type="button"
                      onClick={() => {
                        setSignInIdentifier('');
                        setSelectedStudent(null);
                        setNameSuggestions([]);
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-black text-black hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {/* Selected Student Pill */}
                {selectedStudent && (
                  <div className="mt-2 p-2.5 rounded-xl bg-[#9eff00] border-2 border-black flex items-center justify-between gap-2 text-xs font-mono-code">
                    <div className="min-w-0">
                      <div className="font-black text-black truncate flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-800 shrink-0" />
                        <span>{selectedStudent.legal_name}</span>
                      </div>
                      <div className="text-[10px] font-bold text-slate-900">
                        {selectedStudent.reg_no} • {selectedStudent.dept} • @{selectedStudent.alias}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedStudent(null);
                        setSignInIdentifier('');
                      }}
                      className="text-[10px] font-black bg-white px-2 py-0.5 rounded border border-black shrink-0 cursor-pointer"
                    >
                      Change
                    </button>
                  </div>
                )}

                {/* Instant Clickable Student Suggestions */}
                {nameSuggestions.length > 0 && !selectedStudent && (
                  <div className="mt-1.5 border-2 border-black rounded-xl bg-white shadow-[4px_4px_0_#000] max-h-48 overflow-y-auto divide-y divide-black/15">
                    {nameSuggestions.map((s) => (
                      <button
                        key={s.reg_no}
                        type="button"
                        onClick={() => handlePickStudent(s)}
                        className="w-full text-left px-3 py-2 hover:bg-[#9eff00] transition-colors flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-black text-black truncate">{s.legal_name}</div>
                          <div className="text-[10px] font-mono-code text-slate-700">
                            {s.reg_no} • @{s.alias}
                          </div>
                        </div>
                        <span className="text-[10px] font-mono-code font-black px-2 py-0.5 rounded bg-[#f4f4f0] border border-black shrink-0">
                          {s.dept}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Universal Passcode + Custom Password Input */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-mono-code font-black text-black">
                    Password <span className="text-emerald-700">(Universal Pass: 12345)</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setSignInPassword('12345')}
                    className="text-[10px] font-mono-code font-black px-2 py-0.5 rounded bg-[#e0e7ff] hover:bg-[#9eff00] border border-black cursor-pointer"
                  >
                    Use 12345
                  </button>
                </div>
                <input
                  type="password"
                  placeholder="Enter 12345 (pass for all) or your password"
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
                <span>{isSubmitting ? 'Signing In...' : 'Sign In to UniSEC Enclave'}</span>
              </button>

              <div className="pt-1 text-center text-xs font-mono-code font-bold text-slate-700">
                Want custom alias or password?{' '}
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
                <span className="text-[10px] text-white bg-black px-2 py-0.5 rounded-full font-bold">Auto-Fill →</span>
              </button>

              {verifiedStudentData && (
                <div className="p-3 bg-[#dcfce7] border-2 border-black rounded-xl text-xs font-mono-code text-black flex items-center gap-2 font-bold">
                  <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                  <div>
                    <span className="font-black">ID Card Verified:</span> {verifiedStudentData.name} ({verifiedStudentData.dept} • Year{' '}
                    {verifiedStudentData.year})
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
                        <span>
                          Locked Cohort: {parsedReg.dept} Class of &apos;{String(parsedReg.batchYear).slice(-2)} (Sec {parsedReg.section})
                        </span>
                      </div>
                    ) : (
                      <span className="text-amber-800 font-bold">
                        {parsedReg.errorMessage || 'Enter 12-digit Saveetha Reg No e.g. 212224040001'}
                      </span>
                    )}
                    {realMatchName && (
                      <div className="text-indigo-800 flex items-center gap-1 font-bold">
                        <Sparkles className="w-3.5 h-3.5 text-indigo-700" />
                        <span>
                          Saveetha Student Verified: <strong>{realMatchName}</strong>
                        </span>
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
                  Password (use 12345 or 6+ chars)
                </label>
                <input
                  type="password"
                  placeholder="Enter 12345 or create a password"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  className="w-full bg-white border-2 border-black rounded-xl px-3 py-2 text-xs font-semibold text-black placeholder-slate-500 focus:outline-none font-mono-code"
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
