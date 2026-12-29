import React, { useState, lazy, Suspense } from 'react';
import { X, Camera, Check } from 'lucide-react';
import { useUni } from '../../context/UniContext';
import { RawStudentEntry } from '../../types';

const IDCardBarcodeScanner = lazy(() =>
  import('../auth/IDCardBarcodeScanner').then(m => ({ default: m.IDCardBarcodeScanner }))
);

interface QRScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetSquareIndex: number;
}

export const QRScannerModal: React.FC<QRScannerModalProps> = ({ 
  isOpen, 
  onClose, 
  targetSquareIndex 
}) => {
  const { allUsers, currentUser, scanBingoQR } = useUni();
  const [scanResult, setScanResult] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const eligiblePeers = allUsers.filter(u => u.id !== currentUser.id && u.id !== 'guest');

  const handlePeerQRScan = async (peerId: string) => {
    const peer = eligiblePeers.find(u => u.id === peerId);
    if (!peer) return;

    const qrData = `UNISPEC:${peer.id}:${peer.qr_passport_salt}`;
    const result = await scanBingoQR(qrData, targetSquareIndex);

    if (result.success) {
      setScanResult(result.message);
      setTimeout(() => {
        setScanResult(null);
        onClose();
      }, 1500);
    } else {
      setErrorMessage(result.message);
    }
  };

  const handleVerifiedStudent = async (student: RawStudentEntry) => {
    setErrorMessage(null);
    const qrData = `UNISPEC:sec-${student.reg_no}:salt-${student.reg_no.slice(-6)}`;
    const result = await scanBingoQR(qrData, targetSquareIndex);
    if (result.success) {
      setScanResult(result.message);
      setTimeout(() => {
        setScanResult(null);
        onClose();
      }, 1500);
    } else {
      setErrorMessage(result.message);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white border-[3px] border-black rounded-2xl w-full max-w-md overflow-hidden shadow-[10px_10px_0_#000] text-center max-h-[90vh] flex flex-col text-black">
        {/* Header */}
        <div className="p-4 border-b-[3px] border-black flex items-center justify-between bg-[#ffd400]">
          <div className="flex items-center gap-2">
            <Camera className="w-5 h-5 text-black" />
            <h2 className="font-display font-black text-2xl text-black uppercase tracking-wide">In-Person Friend Scanner</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-black bg-white hover:bg-[#ff66a3] border-2 border-black shadow-[2px_2px_0_#000] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto bg-[#fcfbf6]">
          <Suspense fallback={<div className="p-6 text-xs text-slate-700 font-mono-code font-bold">Loading camera scanner...</div>}>
            <IDCardBarcodeScanner onVerified={(student) => handleVerifiedStudent(student)} />
          </Suspense>

          {eligiblePeers.length > 0 && (
            <div className="space-y-2 pt-2 border-t-2 border-black/15 text-left">
              <div className="text-xs font-black text-black">
                Or select a registered peer on campus:
              </div>
              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                {eligiblePeers.map(peer => (
                  <button
                    key={peer.id}
                    onClick={() => handlePeerQRScan(peer.id)}
                    className="w-full p-2.5 rounded-lg bg-white hover:bg-[#9eff00] border-2 border-black text-left flex items-center justify-between text-xs transition-colors cursor-pointer"
                  >
                    <div>
                      <span className="font-black text-black">@{peer.alias}</span>
                      <span className="text-[10px] text-slate-700 font-bold ml-2">{peer.dept} &apos;{String(peer.batch_year).slice(-2)}</span>
                    </div>
                    <span className="text-[10px] bg-black text-white px-2 py-0.5 rounded font-black">Stamp →</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {scanResult && (
            <div className="p-3 bg-[#9eff00] border-2 border-black rounded-xl text-xs text-black font-black flex items-center justify-center gap-1.5 animate-fade-in">
              <Check className="w-4 h-4" />
              {scanResult}
            </div>
          )}

          {errorMessage && (
            <div className="p-3 bg-[#ffe4e6] border-2 border-black rounded-xl text-xs font-bold text-black">
              {errorMessage}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
