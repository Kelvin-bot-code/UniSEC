import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Camera,
  Barcode,
  CheckCircle2,
  AlertCircle,
  X,
  Sparkles,
  ShieldCheck,
  Upload,
  RefreshCw,
  Image as ImageIcon,
  Flashlight,
  Zap,
  Search,
} from 'lucide-react';
import { Html5Qrcode } from 'html5-qrcode';
import {
  verifyStudentFromIDCard,
  searchRealStudents,
  VerificationResult,
} from '../../lib/studentDirectory';
import {
  BARCODE_FORMATS,
  canvasToFile,
  decodeBarcodeFromPhoto,
  detectBarcodesNative,
} from '../../lib/barcodeImageDecoder';
import { sounds } from '../../lib/soundEffects';
import { RawStudentEntry, UserProfile } from '../../types';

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
  const [scanStage, setScanStage] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [cameras, setCameras] = useState<CameraDevice[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');
  const [hasTorch, setHasTorch] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [lastScannedRaw, setLastScannedRaw] = useState<string | null>(null);
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [suggestions, setSuggestions] = useState<UserProfile[]>([]);
  const [isVerifying, setIsVerifying] = useState(false);

  const html5QrCodeRef = useRef<Html5Qrcode | null>(null);
  const frameBoosterTimerRef = useRef<number | null>(null);
  const verifyTimerRef = useRef<number | null>(null);
  const handlingHitRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scannerContainerId = 'unisec-id-barcode-scanner';
  const photoDecoderContainerId = 'unisec-photo-decoder-sink';

  const checkPreferredBarcode = useCallback(async (candidate: string): Promise<boolean> => {
    const res = await verifyStudentFromIDCard(candidate);
    return res.success;
  }, []);

  const performVerify = useCallback(async (text: string) => {
    const clean = text.trim();
    if (!clean) {
      setResult(null);
      setSuggestions([]);
      return;
    }

    setIsVerifying(true);
    const [res, matches] = await Promise.all([
      verifyStudentFromIDCard(clean),
      clean.length >= 2 ? searchRealStudents(clean, 8) : Promise.resolve([]),
    ]);
    setResult(res);
    setSuggestions(matches);
    setIsVerifying(false);
  }, []);

  const handleManualChange = (val: string) => {
    setManualInput(val);
    if (verifyTimerRef.current) {
      window.clearTimeout(verifyTimerRef.current);
    }
    if (!val.trim()) {
      setResult(null);
      setSuggestions([]);
      return;
    }
    verifyTimerRef.current = window.setTimeout(() => {
      performVerify(val);
    }, 90);
  };

  const handleSelectCandidate = (candidate: UserProfile) => {
    sounds.playCoin();
    const studentEntry: RawStudentEntry = {
      reg_no: candidate.reg_no,
      name: candidate.legal_name,
      dept: candidate.dept,
      year: String(candidate.batch_year),
    };
    setManualInput(`${candidate.legal_name} (${candidate.reg_no})`);
    setSuggestions([]);
    setResult({
      success: true,
      student: studentEntry,
      profile: candidate,
      confidence: 1.0,
      matchMethod: 'directory_select',
      message: `Selected verified student: ${candidate.legal_name} (${candidate.dept})`,
    });
  };

  const clearFrameBooster = useCallback(() => {
    if (frameBoosterTimerRef.current !== null) {
      window.clearInterval(frameBoosterTimerRef.current);
      frameBoosterTimerRef.current = null;
    }
  }, []);

  const stopCameraScanner = useCallback(async () => {
    clearFrameBooster();
    setTorchOn(false);
    setHasTorch(false);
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
  }, [clearFrameBooster]);

  const handleDetectedBarcode = useCallback(
    async (decodedText: string) => {
      const cleaned = decodedText.trim();
      if (!cleaned || handlingHitRef.current) return;
      handlingHitRef.current = true;
      try {
        sounds.playCoin();
        setLastScannedRaw(cleaned);
        setManualInput(cleaned);
        await performVerify(cleaned);
        await stopCameraScanner();
      } finally {
        handlingHitRef.current = false;
      }
    },
    [performVerify, stopCameraScanner]
  );

  const captureCurrentVideoCanvas = (): HTMLCanvasElement | null => {
    const container = document.getElementById(scannerContainerId);
    const video = container?.querySelector('video') as HTMLVideoElement | null;
    if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) return null;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas;
  };

  const handleSnapAndDeepScan = async () => {
    const frameCanvas = captureCurrentVideoCanvas();
    if (!frameCanvas) {
      setCameraError('Camera frame not ready yet. Hold steady for a moment and try again.');
      return;
    }
    sounds.playClick();
    setIsDecodingPhoto(true);
    setScanStage('Enhancing live camera frame...');
    try {
      const file = await canvasToFile(frameCanvas, 'live_capture.png');
      const nextPreview = URL.createObjectURL(file);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(nextPreview);

      const decoded = await decodeBarcodeFromPhoto(file, photoDecoderContainerId, {
        isPreferredMatch: checkPreferredBarcode,
        onStage: setScanStage,
      });

      if (decoded) {
        await handleDetectedBarcode(decoded);
      } else {
        setCameraError('Could not isolate barcode in that frame. Move slightly closer or brighter lighting, or select your Name below.');
      }
    } catch {
      setCameraError('Frame capture failed. Try moving the card closer or select your Name below.');
    } finally {
      setIsDecodingPhoto(false);
      setScanStage('');
    }
  };

  const handleToggleTorch = async () => {
    if (!html5QrCodeRef.current) return;
    try {
      const caps: any = html5QrCodeRef.current.getRunningTrackCameraCapabilities();
      const torchFeature = caps?.torchFeature?.();
      if (torchFeature && torchFeature.isSupported()) {
        const nextState = !torchOn;
        await torchFeature.apply(nextState);
        setTorchOn(nextState);
        sounds.playClick();
      }
    } catch {
      // Ignore torch error on unsupported browsers
    }
  };

  const startCameraWithId = async (cameraIdOrConstraint: string | { facingMode: string }) => {
    setCameraError(null);
    setLastScannedRaw(null);
    setTorchOn(false);
    setHasTorch(false);
    setIsStartingCamera(true);
    setIsScanning(true);
    handlingHitRef.current = false;
    clearFrameBooster();

    await new Promise((resolve) => setTimeout(resolve, 90));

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

      const buildScanConfig = (withHiResConstraints: boolean) => ({
        fps: 20,
        qrbox: (viewfinderWidth: number, viewfinderHeight: number) => ({
          width: Math.max(180, Math.min(460, Math.floor(viewfinderWidth * 0.9))),
          height: Math.max(96, Math.min(220, Math.floor(viewfinderHeight * 0.52))),
        }),
        ...(withHiResConstraints
          ? {
              videoConstraints:
                typeof cameraIdOrConstraint === 'string'
                  ? {
                      deviceId: { exact: cameraIdOrConstraint },
                      width: { min: 640, ideal: 1920 },
                      height: { min: 480, ideal: 1080 },
                    }
                  : {
                      facingMode: cameraIdOrConstraint.facingMode,
                      width: { min: 640, ideal: 1920 },
                      height: { min: 480, ideal: 1080 },
                    },
            }
          : {}),
      });

      const onSuccess = (decodedText: string) => {
        handleDetectedBarcode(decodedText);
      };

      try {
        await html5QrCode.start(cameraIdOrConstraint, buildScanConfig(true), onSuccess, () => {});
      } catch {
        try {
          await html5QrCode.start(cameraIdOrConstraint, buildScanConfig(false), onSuccess, () => {});
        } catch {
          await html5QrCode.start({ facingMode: 'user' }, buildScanConfig(false), onSuccess, () => {});
        }
      }

      // Apply continuous autofocus + detect torch if hardware supports them
      try {
        const caps: any = html5QrCode.getRunningTrackCameraCapabilities();
        if (caps?.torchFeature?.()?.isSupported?.()) {
          setHasTorch(true);
        }
        const video = containerEl.querySelector('video') as HTMLVideoElement | null;
        const stream = video?.srcObject as MediaStream | null;
        const track = stream?.getVideoTracks?.()[0];
        if (track?.applyConstraints) {
          track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] as any }).catch(() => {});
        }
      } catch {
        // Ignore optional camera capability errors
      }

      // Parallel live frame booster using hardware BarcodeDetector on full-res video frame (every 300ms)
      frameBoosterTimerRef.current = window.setInterval(async () => {
        if (handlingHitRef.current) return;
        const canvas = captureCurrentVideoCanvas();
        if (!canvas) return;
        const hits = await detectBarcodesNative(canvas);
        if (hits.length > 0) {
          let chosen = hits[0];
          for (const h of hits) {
            if (await checkPreferredBarcode(h)) {
              chosen = h;
              break;
            }
          }
          handleDetectedBarcode(chosen);
        }
      }, 300);

      setIsStartingCamera(false);
    } catch (err: any) {
      const msg = err?.message || String(err);
      if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('notallowed')) {
        setCameraError('Camera permission denied. Allow camera access in your browser, upload an ID photo, or enter your Name below.');
      } else if (msg.toLowerCase().includes('notfound') || msg.toLowerCase().includes('device')) {
        setCameraError('No camera detected on this device. Upload an ID card photo or select your Name below.');
      } else {
        setCameraError(`Camera could not start (${msg}). Upload an ID card photo or select your Name below.`);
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
        const backCam = devices.find((d) => /back|rear|environment/i.test(d.label));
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
    setScanStage('Preparing image...');

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const nextPreview = URL.createObjectURL(file);
    setPreviewUrl(nextPreview);

    try {
      if (isScanning) {
        await stopCameraScanner();
      }
      const decoded = await decodeBarcodeFromPhoto(file, photoDecoderContainerId, {
        isPreferredMatch: checkPreferredBarcode,
        onStage: setScanStage,
      });
      if (decoded) {
        sounds.playCoin();
        setLastScannedRaw(decoded);
        setManualInput(decoded);
        await performVerify(decoded);
      } else {
        setCameraError('Could not detect a clear barcode in this photo. Try a sharper/closer shot, or select your Name below.');
      }
    } catch {
      setCameraError('Failed to process photo. Try cropping closer to the barcode or selecting your Name below.');
    } finally {
      setIsDecodingPhoto(false);
      setScanStage('');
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
      clearFrameBooster();
      if (verifyTimerRef.current) window.clearTimeout(verifyTimerRef.current);
      if (html5QrCodeRef.current && html5QrCodeRef.current.isScanning) {
        html5QrCodeRef.current.stop().catch(() => {});
      }
    };
  }, [clearFrameBooster]);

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
                PRO SCAN
              </span>
            </div>
            <p className="text-[11px] text-slate-700 font-semibold font-sans">
              HD live camera, adaptive contrast photo decode, or search &amp; pick your name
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
        <div className="relative rounded-2xl overflow-hidden border-[3px] border-black bg-black min-h-[240px] max-w-md mx-auto">
          <div id={scannerContainerId} className="w-full" />
          {isStartingCamera && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/80 text-xs font-mono-code text-white gap-2">
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>Starting HD barcode camera...</span>
            </div>
          )}
          <div className="absolute inset-x-4 top-1/2 -translate-y-1/2 h-0.5 bg-gradient-to-r from-transparent via-red-500 to-transparent shadow-[0_0_12px_#ef4444] animate-pulse pointer-events-none" />

          {/* Camera Action Overlay Controls */}
          <div className="absolute bottom-2 inset-x-2 z-10 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleSnapAndDeepScan}
              disabled={isDecodingPhoto || isStartingCamera}
              className="px-3 py-1.5 bg-[#9eff00] hover:bg-[#4ade80] text-xs font-black text-black rounded-lg border-2 border-black shadow-[2px_2px_0_#000] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>{isDecodingPhoto ? 'Enhancing...' : 'Snap & Deep-Scan'}</span>
            </button>

            <div className="flex items-center gap-1.5">
              {hasTorch && (
                <button
                  type="button"
                  onClick={handleToggleTorch}
                  className={`p-1.5 rounded-lg border-2 border-black shadow-[2px_2px_0_#000] cursor-pointer ${
                    torchOn ? 'bg-[#ffd400] text-black' : 'bg-white text-black hover:bg-[#ffd400]'
                  }`}
                  title="Toggle Camera Flash / Torch"
                >
                  <Flashlight className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={stopCameraScanner}
                className="px-3 py-1.5 bg-white hover:bg-[#ff66a3] text-xs font-black text-black rounded-lg border-2 border-black shadow-[2px_2px_0_#000] cursor-pointer"
              >
                Stop
              </button>
            </div>
          </div>
        </div>

        {cameras.length > 1 && (
          <div className="max-w-md mx-auto flex items-center gap-2 text-xs font-mono-code">
            <span className="text-black font-bold shrink-0">Camera:</span>
            <select
              value={selectedCameraId}
              onChange={(e) => handleSwitchCamera(e.target.value)}
              className="flex-1 bg-white border-2 border-black rounded-lg px-2 py-1 text-xs font-bold text-black"
            >
              {cameras.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label || `Camera ${c.id.slice(0, 6)}`}
                </option>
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
            <span>Open HD Live Barcode Scanner</span>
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
              isDragging ? 'bg-[#9eff00]' : 'bg-[#f4f4f0] hover:bg-[#fef3c7]'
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
                        <span>{scanStage || 'Deep-scanning barcode...'}</span>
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
                    Auto-levels, glare binarization, multi-crop &amp; 90°/270° rotation rescue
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

      {/* Manual Input / Barcode Gun / Name Search & Select */}
      <div className="space-y-1.5">
        <label className="block text-xs font-black text-black">
          Enter Student Name, Reg No, Ref No, or Scan Barcode:
        </label>
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={manualInput}
            onChange={(e) => handleManualChange(e.target.value)}
            placeholder="Type your name (e.g. Kavin S) or 2122..."
            className="w-full bg-[#f4f4f0] border-2 border-black focus:bg-white rounded-xl pl-8 pr-12 py-2.5 text-xs font-bold text-black placeholder-slate-500 focus:outline-none font-mono-code transition-all"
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
          <span>Type your name &amp; tap your record, or scan barcode</span>
          {isVerifying && <span className="text-indigo-700 font-black animate-pulse font-mono-code">Searching...</span>}
        </div>

        {/* Clickable Candidate Dropdown when typing name */}
        {suggestions.length > 0 && !(result?.success && suggestions.length === 1 && result.student?.reg_no === suggestions[0].reg_no) && (
          <div className="mt-1.5 border-2 border-black rounded-xl bg-white shadow-[3px_3px_0_#000] max-h-44 overflow-y-auto divide-y divide-black/15">
            {suggestions.map((s) => (
              <button
                key={s.reg_no}
                type="button"
                onClick={() => handleSelectCandidate(s)}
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

      {/* Match Result Display */}
      {result && result.success && result.student && (
        <div className="mt-4 p-4 rounded-xl bg-[#9eff00] border-2 border-black shadow-[4px_4px_0_#000] animate-fade-in text-left space-y-3">
          <div className="flex items-start gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-white border-2 border-black flex items-center justify-center text-emerald-700 shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-anime font-black text-sm text-black">{result.student.name}</span>
                <span className="text-[10px] font-mono-code font-black px-2 py-0.5 rounded-full bg-white text-black border border-black flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-emerald-700" />
                  Verified SEC Student
                </span>
              </div>
              <div className="text-xs text-black font-mono-code font-bold mt-0.5">
                Reg No: <span className="font-black">{result.student.reg_no}</span>
                {result.student.ref_no && <span className="text-slate-800 ml-2">(Ref: {result.student.ref_no})</span>}
              </div>
              <div className="text-[11px] text-black mt-1 flex items-center gap-2 font-bold">
                <span className="px-2 py-0.5 rounded bg-white border border-black text-black font-black">
                  {result.student.dept}
                </span>
                <span>•</span>
                <span>Year {result.student.year}</span>
                <span>•</span>
                <span className="font-mono-code text-[10px]">{Math.round(result.confidence * 100)}% Match</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onVerified(result.student!, 'signin')}
              className="py-2 px-3 rounded-xl bg-white hover:bg-[#ffd400] border-2 border-black shadow-[2px_2px_0_#000] text-black font-anime font-black text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>Sign In (Pass: 12345)</span>
            </button>
            <button
              type="button"
              onClick={() => onVerified(result.student!, 'create')}
              className="py-2 px-3 rounded-xl bg-[#4ade80] hover:bg-[#1ac2ff] border-2 border-black shadow-[2px_2px_0_#000] text-black font-anime font-black text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Use for Register</span>
            </button>
          </div>
        </div>
      )}

      {result && !result.success && suggestions.length === 0 && manualInput.length >= 3 && !isVerifying && (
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
