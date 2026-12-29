import React, { useState, useEffect, useRef } from 'react';
import { Camera, Barcode, CheckCircle2, AlertCircle, X, Sparkles, ShieldCheck, Upload, RefreshCw, Image as ImageIcon } from 'lucide-react';
import { Html5Qrcode } from 'html5-qrcode';
import { verifyStudentFromIDCard, VerificationResult } from '../../lib/studentDirectory';
import { BARCODE_FORMATS, decodeBarcodeFromPhoto } from '../../lib/barcodeImageDecoder';
import { RawStudentEntry } from '../../types';

interface IDCardBarcodeScannerProps {
  onVerified: (student: RawStudentEntry, targetMode?: 'create' | 'signin') => void;
  onClose?: () => void;
}

interface CameraDevice {
  id: string;
  label: string;
}

export const IDCardBarcodeScanner: React.FC<IDCardBarcodeScannerProps> = ({ onVerified, onClose }) => {
  const [manualInput, setManualInput] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [isStartingCamera, setIsStartingCamera] = useState(false);
  const [isDecodingPhoto, setIsDecodingPhoto] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [cameras, setCameras] = useState<CameraDevice[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [lastScannedRaw, setLastScannedRaw] = useState<string | null>(null);
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  const html5QrCodeRef = useRef<Html5Qrcode | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scannerContainerId = 'unisec-id-barcode-scanner';
  const photoDecoderContainerId = 'unisec-photo-decoder-sink';

  const performVerify = async (text: string) => {
    if (!text.trim()) {
      setResult(null);
      return;
    }
    setIsVerifying(true);
    const res = await verifyStudentFromIDCard(text);
    setResult(res);
    setIsVerifying(false);
  };

  const handleManualChange = (val: string) => {
    setManualInput(val);
    performVerify(val);
  };

  const stopCameraScanner = async () => {
    if (html5QrCodeRef.current) {
      try {
        if (html5QrCodeRef.current.isScanning) {
          await html5QrCodeRef.current.stop();
        }
        html5QrCodeRef.current.clear();
      } catch (e) {
        console.warn('Error stopping scanner:', e);
      }
    }
    setIsScanning(false);
    setIsStartingCamera(false);
  };

  const startCameraWithId = async (cameraIdOrConstraint: string | { facingMode: string }) => {
    setCameraError(null);
    setLastScannedRaw(null);
    setIsStartingCamera(true);
    setIsScanning(true);

    // Wait for React commit & layout so the container div is visible with non-zero dimensions
    await new Promise(resolve => setTimeout(resolve, 80));

    try {
      const containerEl = document.getElementById(scannerContainerId);
      if (!containerEl) {
        throw new Error('Scanner viewport not ready.');
      }

      if (html5QrCodeRef.current) {
        try {
          if (html5QrCodeRef.current.isScanning) {
            await html5QrCodeRef.current.stop();
          }
          html5QrCodeRef.current.clear();
        } catch {
          // ignore cleanup error
        }
      }

      const html5QrCode = new Html5Qrcode(scannerContainerId, {
        formatsToSupport: BARCODE_FORMATS,
        experimentalFeatures: {
          useBarCodeDetectorIfSupported: true,
        },
        verbose: false,
      });
      html5QrCodeRef.current = html5QrCode;

      const scanConfig = {
        fps: 15,
        qrbox: (viewfinderWidth: number, viewfinderHeight: number) => ({
          width: Math.max(120, Math.min(320, Math.floor(viewfinderWidth * 0.85))),
          height: Math.max(80, Math.min(180, Math.floor(viewfinderHeight * 0.55))),
        }),
      };

      const onSuccess = async (decodedText: string) => {
        setLastScannedRaw(decodedText);
        setManualInput(decodedText);
        await performVerify(decodedText);
        await stopCameraScanner();
      };

      try {
        await html5QrCode.start(cameraIdOrConstraint, scanConfig, onSuccess, () => {});
      } catch {
        await html5QrCode.start({ facingMode: 'user' }, scanConfig, onSuccess, () => {});
      }

      setIsStartingCamera(false);
    } catch (err: any) {
      const msg = err?.message || String(err);
      if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('notallowed')) {
        setCameraError('Camera permission denied. Allow camera access in Chrome, or upload an ID card photo / type your name below.');
      } else if (msg.toLowerCase().includes('notfound') || msg.toLowerCase().includes('device')) {
        setCameraError('No camera detected on this device. Upload an ID card photo or type your name below.');
      } else {
        setCameraError(`Camera could not start (${msg}). Upload an ID card photo or type your name below.`);
      }
      setIsScanning(false);
      setIsStartingCamera(false);
    }
  };

  const handleOpenCameraClick = async () => {
    setCameraError(null);
    try {
      const devices = await Html5Qrcode.getCameras();
      if (devices && devices.length > 0) {
        setCameras(devices);
        const backCam = devices.find(d => /back|rear|environment/i.test(d.label));
        const chosen = backCam || devices[0];
        setSelectedCameraId(chosen.id);
        await startCameraWithId(chosen.id);
      } else {
        await startCameraWithId({ facingMode: 'environment' });
      }
    } catch {
      await startCameraWithId({ facingMode: 'environment' });
    }
  };

  const handleSwitchCamera = async (newId: string) => {
    setSelectedCameraId(newId);
    if (isScanning) {
      await startCameraWithId(newId);
    }
  };

  const processUploadedFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setCameraError('Please upload a valid image file (PNG, JPG, WEBP).');
      return;
    }

    setCameraError(null);
    setLastScannedRaw(null);
    setIsDecodingPhoto(true);

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const nextPreview = URL.createObjectURL(file);
    setPreviewUrl(nextPreview);

    try {
      if (isScanning) {
        await stopCameraScanner();
      }
      const decoded = await decodeBarcodeFromPhoto(file, photoDecoderContainerId);
      if (decoded) {
        setLastScannedRaw(decoded);
        setManualInput(decoded);
        await performVerify(decoded);
      } else {
        setCameraError('Could not detect a clear barcode in this photo. Crop closer to the barcode strip, or type your Name below.');
      }
    } catch {
      setCameraError('Failed to process photo. Try cropping closer to the barcode or typing your Name below.');
    } finally {
      setIsDecodingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handlePhotoInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processUploadedFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processUploadedFile(file);
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith('image/')) {
        const file = items[i].getAsFile();
        if (file) {
          e.preventDefault();
          processUploadedFile(file);
          return;
        }
      }
    }
  };

  useEffect(() => {
    return () => {
      if (html5QrCodeRef.current && html5QrCodeRef.current.isScanning) {
        html5QrCodeRef.current.stop().catch(() => {});
      }
    };
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  return (
    <div
      onPaste={handlePaste}
      className="bg-white border-2 border-black shadow-[4px_4px_0_#000] rounded-2xl p-4 sm:p-5 text-black relative overflow-hidden"
    >
      {/* Hidden sink element for offscreen photo barcode decoding */}
      <div id={photoDecoderContainerId} className="hidden" />

      {/* Top Header */}
      <div className="flex items-center justify-between pb-3 mb-4 border-b-2 border-black/15">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-[#ffd400] text-black border-2 border-black">
            <Barcode className="w-5 h-5" />
          </div>
          <div>
            <div className="font-anime font-black text-sm text-black flex items-center gap-1.5">
              <span>Quick ID Card Barcode Scan</span>
              <span className="text-[10px] font-mono-code font-black px-1.5 py-0.2 rounded bg-[#9eff00] text-black border border-black">
                SAVEETHA SEC
              </span>
            </div>
            <p className="text-[11px] text-slate-700 font-semibold font-sans">
              Scan via camera, upload/drop ID card photo, or enter student name
            </p>
          </div>
        </div>
        {onClose && (
          <button onClick={onClose} className="p-1 rounded-lg text-black hover:bg-[#ff66a3] border border-black">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Persistent Camera Scanner DOM Container */}
      <div className={isScanning ? 'mb-4 space-y-2' : 'hidden'}>
        <div className="relative rounded-2xl overflow-hidden border-[3px] border-black bg-black min-h-[220px] max-w-sm mx-auto">
          <div id={scannerContainerId} className="w-full" />
          {isStartingCamera && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/80 text-xs font-mono-code text-white gap-2">
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>Starting camera...</span>
            </div>
          )}
          <div className="absolute inset-x-4 top-1/2 -translate-y-1/2 h-0.5 bg-gradient-to-r from-transparent via-red-500 to-transparent shadow-[0_0_12px_#ef4444] animate-pulse pointer-events-none" />
          <button
            type="button"
            onClick={stopCameraScanner}
            className="absolute bottom-2 right-2 z-10 px-3 py-1 bg-white hover:bg-[#ffd400] text-xs font-black text-black rounded-lg border-2 border-black cursor-pointer"
          >
            Stop Camera
          </button>
        </div>

        {cameras.length > 1 && (
          <div className="max-w-sm mx-auto flex items-center gap-2 text-xs font-mono-code">
            <span className="text-black font-bold shrink-0">Camera:</span>
            <select
              value={selectedCameraId}
              onChange={(e) => handleSwitchCamera(e.target.value)}
              className="flex-1 bg-white border-2 border-black rounded-lg px-2 py-1 text-xs font-bold text-black"
            >
              {cameras.map(c => (
                <option key={c.id} value={c.id}>{c.label || `Camera ${c.id.slice(0, 6)}`}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Camera + Drag/Drop Photo Upload Area */}
      {!isScanning && (
        <div className="space-y-2.5 mb-4">
          <button
            type="button"
            onClick={handleOpenCameraClick}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#bae6fd] hover:bg-[#1ac2ff] border-2 border-black shadow-[3px_3px_0_#000] text-black text-xs font-black transition-all cursor-pointer"
          >
            <Camera className="w-4 h-4 text-black" />
            <span>Open Live Camera Scanner</span>
          </button>

          {/* Drag & Drop / Paste / Click Photo Dropzone */}
          <div
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`relative rounded-xl border-2 border-dashed border-black p-3.5 text-center transition-all cursor-pointer flex items-center justify-center gap-3 ${
              isDragging
                ? 'bg-[#9eff00]'
                : 'bg-[#f4f4f0] hover:bg-[#fef3c7]'
            }`}
          >
            {previewUrl ? (
              <div className="flex items-center gap-3 w-full text-left">
                <img
                  src={previewUrl}
                  alt="Uploaded ID Card"
                  className="w-14 h-12 object-cover rounded-lg border-2 border-black shrink-0 bg-white"
                />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-black text-black flex items-center gap-1.5">
                    {isDecodingPhoto ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 text-black animate-spin" />
                        <span>Scanning barcode (multi-angle)...</span>
                      </>
                    ) : (
                      <>
                        <ImageIcon className="w-3.5 h-3.5 text-emerald-700" />
                        <span>ID Card Photo Loaded</span>
                      </>
                    )}
                  </div>
                  <div className="text-[10px] text-slate-700 font-semibold mt-0.5 truncate">
                    Click, drop, or Ctrl+V to replace photo
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2.5 py-0.5">
                <div className="p-2 rounded-lg bg-[#9eff00] text-black border-2 border-black">
                  <Upload className="w-4 h-4" />
                </div>
                <div className="text-left">
                  <div className="text-xs font-black text-black">
                    Upload ID Card Photo (Click, Drag &amp; Drop, or Ctrl+V)
                  </div>
                  <div className="text-[10px] text-slate-700 font-semibold">
                    Supports rotated &amp; vertical ID card barcodes automatically
                  </div>
                </div>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoInputChange}
              className="hidden"
            />
          </div>
        </div>
      )}

      {cameraError && (
        <div className="mb-3 p-2.5 rounded-xl bg-[#ffd400] border-2 border-black text-black text-xs font-bold flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{cameraError}</span>
        </div>
      )}

      {lastScannedRaw && (
        <div className="mb-3 p-2 rounded-lg bg-[#e0f2fe] border-2 border-black text-[11px] font-mono-code font-bold text-black">
          Barcode Read: <span className="font-black">{lastScannedRaw}</span>
        </div>
      )}

      {/* Manual Input / Barcode Gun / Name Verification Input */}
      <div className="space-y-1.5">
        <label className="block text-xs font-black text-black">
          Student Name, Reference No, or Scanned Barcode:
        </label>
        <div className="relative">
          <input
            type="text"
            value={manualInput}
            onChange={(e) => handleManualChange(e.target.value)}
            placeholder="e.g. KAVIN S, 24013639, or scan barcode..."
            className="w-full bg-[#f4f4f0] border-2 border-black focus:bg-white rounded-xl px-3.5 py-2.5 text-xs font-bold text-black placeholder-slate-500 focus:outline-none font-mono-code transition-all"
            autoFocus
          />
          {manualInput && (
            <button
              type="button"
              onClick={() => handleManualChange('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-black font-black text-xs cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
        <div className="text-[10px] text-slate-700 font-semibold flex items-center justify-between">
          <span>Case-free &amp; flexible with initials, spacing, and minor spelling diffs</span>
          {isVerifying && <span className="text-indigo-700 font-black animate-pulse font-mono-code">Matching...</span>}
        </div>
      </div>

      {/* Match Result Display */}
      {result && result.success && result.student && (
        <div className="mt-4 p-4 rounded-xl bg-[#9eff00] border-2 border-black shadow-[4px_4px_0_#000] animate-fade-in text-left space-y-3">
          <div className="flex items-start gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-white border-2 border-black flex items-center justify-center text-emerald-700 shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-anime font-black text-sm text-black">
                  {result.student.name}
                </span>
                <span className="text-[10px] font-mono-code font-black px-2 py-0.5 rounded-full bg-white text-black border border-black flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-emerald-700" />
                  Verified SEC Student
                </span>
              </div>
              <div className="text-xs text-black font-mono-code font-bold mt-0.5">
                Reg No: <span className="font-black">{result.student.reg_no}</span>
                {result.student.ref_no && (
                  <span className="text-slate-800 ml-2">(Ref: {result.student.ref_no})</span>
                )}
              </div>
              <div className="text-[11px] text-black mt-1 flex items-center gap-2 font-bold">
                <span className="px-2 py-0.5 rounded bg-white border border-black text-black font-black">
                  {result.student.dept}
                </span>
                <span>•</span>
                <span>Year {result.student.year}</span>
                <span>•</span>
                <span className="font-mono-code text-[10px]">
                  {Math.round(result.confidence * 100)}% Match
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onVerified(result.student!, 'create')}
              className="py-2 px-3 rounded-xl bg-[#4ade80] hover:bg-[#1ac2ff] border-2 border-black shadow-[2px_2px_0_#000] text-black font-anime font-black text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Use for Register</span>
            </button>
            <button
              type="button"
              onClick={() => onVerified(result.student!, 'signin')}
              className="py-2 px-3 rounded-xl bg-white hover:bg-[#ffd400] border-2 border-black shadow-[2px_2px_0_#000] text-black font-anime font-black text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>Use for Sign In</span>
            </button>
          </div>
        </div>
      )}

      {result && !result.success && manualInput.length >= 3 && !isVerifying && (
        <div className="mt-3 p-3 rounded-xl bg-[#ffe4e6] border-2 border-black text-black font-bold text-xs flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-700" />
          <span>
            {lastScannedRaw
              ? `Barcode "${lastScannedRaw}" isn't in the registry. Type your Name above instead to verify!`
              : result.message}
          </span>
        </div>
      )}
    </div>
  );
};
