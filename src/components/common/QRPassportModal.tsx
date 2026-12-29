import React, { useEffect, useState } from 'react';
import { X, QrCode, ShieldCheck, Sparkles, RefreshCw, Cpu, Award } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useUni } from '../../context/UniContext';
import { sounds } from '../../lib/soundEffects';

interface QRPassportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const QRPassportModal: React.FC<QRPassportModalProps> = ({ isOpen, onClose }) => {
  const { currentUser } = useUni();
  const [rotateX, setRotateX] = useState(0);
  const [rotateY, setRotateY] = useState(0);
  const [attestationHash, setAttestationHash] = useState<string>('');

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined' || !window.crypto?.subtle) return;
    let cancelled = false;
    const raw = `UNISPEC:${currentUser.reg_no}:${currentUser.qr_passport_salt}:${currentUser.dept}:${currentUser.batch_year}`;
    const encoded = new TextEncoder().encode(raw);
    window.crypto.subtle
      .digest('SHA-256', encoded)
      .then((buf) => {
        if (cancelled) return;
        const hex = Array.from(new Uint8Array(buf))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('')
          .toUpperCase();
        setAttestationHash(hex);
      })
      .catch(() => {
        if (!cancelled) setAttestationHash('');
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, currentUser.reg_no, currentUser.qr_passport_salt, currentUser.dept, currentUser.batch_year]);

  if (!isOpen) return null;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const card = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - card.left - card.width / 2;
    const y = e.clientY - card.top - card.height / 2;
    setRotateX(-y * 0.04);
    setRotateY(x * 0.04);
  };

  const handleMouseLeave = () => {
    setRotateX(0);
    setRotateY(0);
  };

  const qrPayload = `UNISPEC:${currentUser.id}:${currentUser.qr_passport_salt}:${Date.now()}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      {/* Floating Modal Close Button */}
      <button 
        onClick={() => {
          sounds.playClick();
          onClose();
        }} 
        className="absolute top-4 right-4 sm:top-8 sm:right-8 w-10 h-10 rounded-full bg-white hover:bg-[#ff66a3] active:scale-95 text-black border-2 border-black shadow-[4px_4px_0_#000] flex items-center justify-center transition-all z-50 cursor-pointer"
        aria-label="Close Passport"
        title="Close Passport (ESC)"
      >
        <X className="w-5 h-5" />
      </button>

      <div className="w-full max-w-sm flex flex-col items-center">
        {/* Physical Lanyard Strap Mockup */}
        <div className="w-8 h-10 bg-[#ff66a3] border-x-2 border-t-2 border-black rounded-t-sm flex items-center justify-center">
          <div className="w-4 h-4 rounded-full border-2 border-black bg-white" />
        </div>

        {/* 3D Tilt PVC Card Container */}
        <div 
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          style={{
            transform: `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`,
            transition: 'transform 0.1s ease-out',
          }}
          className="relative w-full bg-white border-[3px] border-black rounded-2xl overflow-hidden shadow-[10px_10px_0_#000] p-5 text-center text-black"
        >
          {/* Lanyard Hole Cutout */}
          <div className="w-12 h-2.5 mx-auto -mt-2 mb-3 bg-[#e8e9ed] rounded-full border-2 border-black" />

          {/* Subtle Holographic Security Overlay */}
          <div className="absolute inset-0 hologram-shimmer pointer-events-none opacity-25" />

          {/* Card Header */}
          <div className="flex items-center justify-between border-b-2 border-black pb-2.5 mb-3 text-left">
            <div>
              <div className="text-[10px] font-mono-code font-black tracking-widest text-indigo-800 uppercase">
                CAMPUS SMART PASSPORT
              </div>
              <div className="text-[11px] font-black text-black">
                SAVEETHA ENGINEERING / SEC ENCLAVE
              </div>
            </div>
            {/* Gold EMV Chip Mockup */}
            <div className="w-9 h-7 bg-[#ffd400] rounded border-2 border-black flex items-center justify-center p-1">
              <div className="w-full h-full border border-black/60 rounded-xs grid grid-cols-2 grid-rows-2 gap-[1px]">
                <div className="border-r border-b border-black/50" />
                <div className="border-b border-black/50" />
                <div className="border-r border-black/50" />
                <div />
              </div>
            </div>
          </div>

          {/* Avatar & QR Centerpiece */}
          <div className="relative inline-block my-2 p-3 bg-[#f4f4f0] rounded-2xl border-2 border-black shadow-[4px_4px_0_#000]">
            <QRCodeSVG 
              value={qrPayload}
              size={160}
              level="H"
              includeMargin={false}
            />
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-15">
              <span className="font-display font-black text-6xl text-black">U</span>
            </div>
          </div>

          {/* Identity Bar */}
          <div className="mt-3">
            <div className="font-display font-black text-3xl text-black tracking-wide flex items-center justify-center gap-1.5 uppercase">
              <span>@{currentUser.alias}</span>
              <span className="text-sm text-[#db2777]">★</span>
            </div>
            <div className="inline-flex items-center gap-1 mt-1 px-3 py-0.5 rounded-full bg-[#9eff00] border-2 border-black text-black text-xs font-mono-code font-black">
              <ShieldCheck className="w-3.5 h-3.5" />
              {currentUser.dept} &apos;{String(currentUser.batch_year).slice(-2)} • Sec {currentUser.section}
            </div>
          </div>

          {/* Barcode & Security Micro-Details */}
          <div className="mt-4 pt-3 border-t-2 border-black/20 text-left space-y-1">
            <div className="flex items-center justify-between font-mono-code text-[9px] text-slate-700 font-bold">
              <span>SALT: {currentUser.qr_passport_salt.slice(0, 12)}...</span>
              <span className="text-emerald-800 font-black">AUTH: ACTIVE</span>
            </div>
            <div className="font-mono-code text-[9px] text-indigo-800 flex items-center justify-between font-bold">
              <span>SHA-256 ATTESTATION:</span>
              <span className="font-black tracking-wider">
                {attestationHash ? `${attestationHash.slice(0, 16)}...` : 'COMPUTING'}
              </span>
            </div>

            {/* Faux Barcode lines */}
            <div className="h-6 w-full flex items-center justify-between gap-[2px] mt-1.5 opacity-85">
              {Array.from({ length: 42 }).map((_, i) => (
                <div 
                  key={i} 
                  className="bg-black h-full" 
                  style={{ width: `${(i % 3 === 0 ? 3 : i % 2 === 0 ? 1.5 : 2.5)}px` }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Action / Helper Pill */}
        <div className="mt-4 p-3 bg-[#ffd400] border-[3px] border-black shadow-[5px_5px_0_#000] rounded-xl text-center text-xs text-black w-full space-y-1">
          <div className="font-black flex items-center justify-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-black" />
            Walk up to a classmate in canteen or library
          </div>
          <div className="text-[11px] font-semibold">
            When they scan your card: Campus Friend connection + Bingo square checked off + 50 🪙!
          </div>
        </div>
      </div>
    </div>
  );
};
