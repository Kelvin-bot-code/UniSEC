import React, { useState, useEffect } from 'react';
import { 
  ShieldAlert, 
  X, 
  Users, 
  CreditCard, 
  FolderPlus, 
  CheckCircle2, 
  Search, 
  Check, 
  Lock,
  Sliders,
  ShieldCheck
} from 'lucide-react';
import { useUni } from '../../context/UniContext';
import { sounds } from '../../lib/soundEffects';
import { searchRealStudents } from '../../lib/studentDirectory';
import { UserProfile } from '../../types';

interface AdminDashboardModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AdminDashboardModal: React.FC<AdminDashboardModalProps> = ({ isOpen, onClose }) => {
  const { 
    currentUser, 
    allUsers, 
    subCommunityRequests, 
    creditTransactions, 
    adminAdjustCredit, 
    adminApproveSubCommunity 
  } = useUni();

  const [activeTab, setActiveTab] = useState<'roster' | 'credit' | 'requests'>('roster');
  const [searchTerm, setSearchTerm] = useState('');
  const [directoryMatches, setDirectoryMatches] = useState<UserProfile[]>([]);
  const [selectedUserForLimit, setSelectedUserForLimit] = useState<string>('');
  const [newLimit, setNewLimit] = useState<number>(2000);
  const [limitReason, setLimitReason] = useState('Hackathon Finalist Merit Boost');
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (searchTerm.trim().length < 2) {
      setDirectoryMatches([]);
      return;
    }
    let cancelled = false;
    searchRealStudents(searchTerm, 25).then(res => {
      if (!cancelled) setDirectoryMatches(res);
    });
    return () => { cancelled = true; };
  }, [searchTerm, isOpen]);

  if (!isOpen) return null;

  // Merge active registered users with matching records from the 5,040 directory
  const activeFiltered = allUsers.filter(u => 
    u.alias.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.legal_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.reg_no.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.dept.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const seenRegs = new Set(activeFiltered.map(u => u.reg_no));
  const filteredStudents = [
    ...activeFiltered,
    ...directoryMatches.filter(d => !seenRegs.has(d.reg_no))
  ];

  const totalCreditDeployed = allUsers.reduce((acc, u) => acc + (u.credit_used || 0), 0);
  const totalCreditLimitPool = allUsers.reduce((acc, u) => acc + (u.credit_limit || 1000), 0);
  const pendingRequests = subCommunityRequests.filter(r => r.status === 'pending');

  const handleAdjustLimit = (e: React.FormEvent) => {
    e.preventDefault();
    sounds.playClick();

    if (!selectedUserForLimit) {
      setActionNotice('Please select a student.');
      return;
    }

    const res = adminAdjustCredit(selectedUserForLimit, newLimit, limitReason);
    setActionNotice(res.message);
    setTimeout(() => setActionNotice(null), 3000);
  };

  const handleApproveSubComm = (requestId: string) => {
    sounds.playChime();
    adminApproveSubCommunity(requestId);
    setActionNotice('Sub-Community Approved and spawned onto live campus board!');
    setTimeout(() => setActionNotice(null), 3000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-4xl bg-white border-[3px] border-black rounded-2xl overflow-hidden shadow-[10px_10px_0_#000] flex flex-col text-black max-h-[92vh]">
        
        {/* Header */}
        <div className="p-4 sm:p-5 border-b-[3px] border-black flex items-center justify-between bg-[#ffd400]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#ff66a3] border-2 border-black shadow-[2px_2px_0_#000] flex items-center justify-center text-black">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display font-black text-2xl sm:text-3xl text-black uppercase tracking-wide">
                  University Enclave Admin Center
                </h2>
                <span className="text-[10px] font-mono-code font-black px-2 py-0.5 rounded-full bg-black text-[#9eff00]">
                  {currentUser.role?.toUpperCase() || 'ADMIN'}
                </span>
              </div>
              <p className="text-[11px] text-slate-900 font-mono-code font-bold">
                Full Accountability, Credit Line Authorizations &amp; Community Oversight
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

        {/* Global Feedback Alert */}
        {actionNotice && (
          <div className="p-3 bg-[#9eff00] border-b-2 border-black text-black text-xs font-mono-code font-black flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-black shrink-0" />
            <span>{actionNotice}</span>
          </div>
        )}

        {/* Nav Tabs */}
        <div className="grid grid-cols-3 p-1.5 bg-[#f4f4f0] border-b-[3px] border-black text-xs font-mono-code font-black gap-1.5">
          <button
            onClick={() => setActiveTab('roster')}
            className={`py-2 rounded-lg transition-all text-center flex items-center justify-center gap-1.5 border-2 border-black ${
              activeTab === 'roster' ? 'bg-black text-white' : 'bg-white text-black hover:bg-[#e0f2fe]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Student Roster ({allUsers.length})
          </button>
          <button
            onClick={() => setActiveTab('credit')}
            className={`py-2 rounded-lg transition-all text-center flex items-center justify-center gap-1.5 border-2 border-black ${
              activeTab === 'credit' ? 'bg-black text-white' : 'bg-white text-black hover:bg-[#9eff00]'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            Credit Lines (🪙{totalCreditDeployed})
          </button>
          <button
            onClick={() => setActiveTab('requests')}
            className={`py-2 rounded-lg transition-all text-center flex items-center justify-center gap-1.5 border-2 border-black ${
              activeTab === 'requests' ? 'bg-black text-white' : 'bg-white text-black hover:bg-[#ffd400]'
            }`}
          >
            <FolderPlus className="w-3.5 h-3.5" />
            Sub-Community Requests ({pendingRequests.length})
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 overflow-y-auto space-y-5 bg-[#fcfbf6]">
          
          {/* TAB 1: STUDENT ROSTER (LEGAL ACCOUNTABILITY) */}
          {activeTab === 'roster' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white p-3 rounded-xl border-2 border-black">
                <div className="relative flex-1 w-full sm:w-auto">
                  <Search className="w-4 h-4 text-slate-600 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Search by legal name, reg no, alias, or department..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full bg-[#f4f4f0] border-2 border-black rounded-xl pl-9 pr-3 py-2 text-xs font-bold text-black placeholder-slate-500 focus:outline-none focus:bg-white font-mono-code"
                  />
                </div>
                <div className="text-xs text-black font-mono-code font-bold">
                  Showing {filteredStudents.length} of {allUsers.length} Active
                </div>
              </div>

              {/* Students Table */}
              <div className="overflow-x-auto border-2 border-black rounded-xl bg-white">
                <table className="w-full text-left text-xs font-mono-code">
                  <thead className="bg-[#f4f4f0] text-black text-[10px] font-black uppercase border-b-2 border-black">
                    <tr>
                      <th className="p-3">Alias &amp; Avatar</th>
                      <th className="p-3">Verified Legal Name</th>
                      <th className="p-3">Register Number</th>
                      <th className="p-3">Cohort</th>
                      <th className="p-3">Reliability</th>
                      <th className="p-3">Credit Status</th>
                      <th className="p-3">Role</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/10">
                    {filteredStudents.map(student => (
                      <tr key={student.id} className="hover:bg-[#fffbeb] transition-colors">
                        <td className="p-3 font-black text-black flex items-center gap-2">
                          <div 
                            className="w-6 h-6 rounded-full border border-black flex items-center justify-center text-[10px] text-white font-anime"
                            style={{ backgroundColor: student.avatar_color || '#6366f1' }}
                          >
                            {student.alias[0].toUpperCase()}
                          </div>
                          <span>@{student.alias}</span>
                        </td>
                        <td className="p-3 text-slate-900 font-bold">
                          {student.legal_name}
                        </td>
                        <td className="p-3 text-indigo-800 font-black">
                          {student.reg_no}
                        </td>
                        <td className="p-3 text-slate-700 font-bold">
                          {student.dept} &apos;{String(student.batch_year).slice(-2)} Sec {student.section}
                        </td>
                        <td className="p-3">
                          <span className={`inline-flex items-center gap-1 font-black ${
                            student.reliability_score >= 95 ? 'text-emerald-800' : 'text-amber-800'
                          }`}>
                            <ShieldCheck className="w-3.5 h-3.5" />
                            {student.reliability_score}%
                          </span>
                        </td>
                        <td className="p-3">
                          <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border border-black ${
                            student.credit_used > 0 ? 'bg-[#ffd400] text-black' : 'bg-[#9eff00] text-black'
                          }`}>
                            🪙{student.credit_used} / 🪙{student.credit_limit}
                          </span>
                        </td>
                        <td className="p-3">
                          <span className={`text-[10px] px-2 py-0.5 rounded border border-black font-black uppercase ${
                            student.role === 'admin' 
                              ? 'bg-[#ff66a3] text-black' 
                              : student.role === 'dept_rep'
                              ? 'bg-[#e0f2fe] text-black'
                              : 'bg-[#f4f4f0] text-black'
                          }`}>
                            {student.role || 'student'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: CREDIT LINES RISK & ADJUSTMENTS */}
          {activeTab === 'credit' && (
            <div className="space-y-5">
              {/* Pool Metrics */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-4 bg-[#ffd400] border-2 border-black shadow-[3px_3px_0_#000] rounded-xl">
                  <div className="text-[10px] font-mono-code font-black text-black uppercase">Total Campus Credit Deployed</div>
                  <div className="font-display font-black text-3xl text-black mt-1">🪙{totalCreditDeployed.toLocaleString()}</div>
                  <div className="text-[10px] text-slate-900 font-bold mt-0.5 font-mono-code">Active student drawdowns</div>
                </div>

                <div className="p-4 bg-[#9eff00] border-2 border-black shadow-[3px_3px_0_#000] rounded-xl">
                  <div className="text-[10px] font-mono-code font-black text-black uppercase">Total Pool Allocation</div>
                  <div className="font-display font-black text-3xl text-black mt-1">🪙{totalCreditLimitPool.toLocaleString()}</div>
                  <div className="text-[10px] text-slate-900 font-bold mt-0.5 font-mono-code">Authorized campus credit limit</div>
                </div>

                <div className="p-4 bg-[#bae6fd] border-2 border-black shadow-[3px_3px_0_#000] rounded-xl">
                  <div className="text-[10px] font-mono-code font-black text-black uppercase">Default Rate</div>
                  <div className="font-display font-black text-3xl text-black mt-1">0.00%</div>
                  <div className="text-[10px] text-slate-900 font-bold mt-0.5 font-mono-code">Zero campus defaults</div>
                </div>
              </div>

              {/* Adjust Credit Limit Form */}
              <form onSubmit={handleAdjustLimit} className="p-4 bg-white border-2 border-black rounded-xl space-y-3">
                <div className="font-anime font-black text-sm text-black flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-black" />
                  <span>Adjust Student Credit Line Limit</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[10px] font-mono-code font-bold text-slate-800 block mb-1">Select Student</label>
                    <select
                      value={selectedUserForLimit}
                      onChange={(e) => setSelectedUserForLimit(e.target.value)}
                      className="w-full bg-[#f4f4f0] border-2 border-black rounded-xl px-3 py-2 text-xs font-bold text-black font-mono-code focus:outline-none"
                      required
                    >
                      <option value="">-- Choose Student --</option>
                      {allUsers.map(u => (
                        <option key={u.id} value={u.id}>
                          @{u.alias} ({u.legal_name}) - Current: 🪙{u.credit_limit}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-mono-code font-bold text-slate-800 block mb-1">New Credit Limit (🪙)</label>
                    <input
                      type="number"
                      min={0}
                      max={20000}
                      step={100}
                      value={newLimit}
                      onChange={(e) => setNewLimit(Number(e.target.value))}
                      className="w-full bg-[#f4f4f0] border-2 border-black rounded-xl px-3 py-2 text-xs font-bold text-black font-mono-code focus:outline-none"
                      required
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-mono-code font-bold text-slate-800 block mb-1">Reason / Merit Grant</label>
                    <input
                      type="text"
                      value={limitReason}
                      onChange={(e) => setLimitReason(e.target.value)}
                      className="w-full bg-[#f4f4f0] border-2 border-black rounded-xl px-3 py-2 text-xs font-bold text-black font-mono-code focus:outline-none"
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="unisec-neo-window-btn !mt-1"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Update Credit Limit</span>
                </button>
              </form>

              {/* Recent Credit Drawdowns */}
              <div className="space-y-2">
                <div className="text-xs font-mono-code font-black text-black">
                  Campus-Wide Credit Activity Log
                </div>

                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {creditTransactions.map(tx => (
                    <div key={tx.id} className="p-3 bg-white border-2 border-black rounded-xl flex items-center justify-between text-xs font-mono-code">
                      <div className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-lg border border-black flex items-center justify-center font-bold ${
                          tx.type === 'drawdown' ? 'bg-[#ffd400]' : 'bg-[#9eff00]'
                        }`}>
                          🪙
                        </div>
                        <div>
                          <div className="font-black text-black text-xs">
                            @{tx.user_alias}: {tx.purpose}
                          </div>
                          <div className="text-[10px] text-slate-700 font-semibold">
                            Type: {tx.type} • Due: {tx.due_date || 'N/A'} • {tx.created_at}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-black text-black">
                          {tx.type === 'drawdown' ? `+🪙${tx.amount}` : `-🪙${tx.amount}`}
                        </div>
                        <span className="text-[9px] uppercase px-1.5 py-0.2 rounded bg-[#f4f4f0] border border-black text-black font-bold">
                          {tx.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: SUB-COMMUNITY REQUESTS */}
          {activeTab === 'requests' && (
            <div className="space-y-3">
              <div className="p-3 bg-[#e0f2fe] border-2 border-black rounded-xl text-xs font-mono-code font-bold text-black">
                Verified student clubs and department reps can request dedicated sub-community boards. Review and approve legitimate builder petitions below.
              </div>

              {subCommunityRequests.length === 0 ? (
                <div className="p-8 text-center bg-white border-2 border-black rounded-xl text-slate-700 font-mono-code font-bold text-xs">
                  No sub-community requests submitted yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {subCommunityRequests.map(req => (
                    <div key={req.id} className="p-4 bg-white border-2 border-black rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-anime font-black text-base text-black">{req.title}</span>
                          <span className="text-[10px] font-mono-code font-black px-2 py-0.5 rounded-full bg-[#ffd400] text-black border border-black">
                            {req.departmentOrClub}
                          </span>
                          {req.status === 'approved' && (
                            <span className="text-[10px] font-mono-code font-black px-2 py-0.5 rounded-full bg-[#9eff00] text-black border border-black">
                              ACTIVE BOARD
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-800 font-semibold mt-1 font-mono-code">{req.reason}</p>
                        <div className="text-[10px] text-slate-600 font-bold mt-1 font-mono-code">
                          Requested by @{req.requester_alias} • {req.created_at}
                        </div>
                      </div>

                      {req.status === 'pending' ? (
                        <button
                          onClick={() => handleApproveSubComm(req.id)}
                          className="unisec-neo-window-btn !mt-0 whitespace-nowrap"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Approve &amp; Launch Board</span>
                        </button>
                      ) : (
                        <div className="text-emerald-800 font-mono-code text-xs font-black flex items-center gap-1">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Board Live</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="p-4 border-t-[3px] border-black bg-[#f4f4f0] flex items-center justify-between text-[11px] text-black font-mono-code font-bold">
          <span className="flex items-center gap-1 text-black">
            <Lock className="w-3.5 h-3.5" />
            University Enclave Cryptographic Audit Trail
          </span>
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
