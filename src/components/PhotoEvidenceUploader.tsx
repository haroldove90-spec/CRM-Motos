import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Upload,
  Trash2,
  X,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  RefreshCw,
  ShieldAlert,
  Check,
} from 'lucide-react';
import { captureVideoFrameAsJpeg, compressImageFile } from '../lib/imageCompression';

interface PhotoEvidenceUploaderProps {
  photos: string[];
  onChange?: (nextPhotos: string[]) => void;
  title?: string;
  subtitle?: string;
  maxPhotos?: number;
  readOnly?: boolean;
  compact?: boolean;
  emptyText?: string;
}

type CameraStatus = 'idle' | 'requesting' | 'active' | 'denied' | 'unsupported' | 'error';

export const PhotoEvidenceUploader: React.FC<PhotoEvidenceUploaderProps> = ({
  photos,
  onChange,
  title = 'Evidencia Fotográfica',
  subtitle,
  maxPhotos = 10,
  readOnly = false,
  compact = false,
  emptyText = 'Aún no se han cargado fotografías de evidencia.',
}) => {
  const nativeCameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [brokenIndexes, setBrokenIndexes] = useState<Record<number, boolean>>({});

  // Live camera modal state (triggers real browser/device camera permission prompt)
  const [cameraModalOpen, setCameraModalOpen] = useState(false);
  const [cameraStatus, setCameraStatus] = useState<CameraStatus>('idle');
  const [cameraErrorDetail, setCameraErrorDetail] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [justCapturedFlash, setJustCapturedFlash] = useState(false);

  const safePhotos = Array.isArray(photos) ? photos : [];
  const remainingSlots = Math.max(0, maxPhotos - safePhotos.length);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCameraStream = useCallback(
    async (requestedFacing: 'environment' | 'user') => {
      stopCameraStream();
      setCameraErrorDetail(null);

      if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraStatus('unsupported');
        setCameraErrorDetail(
          'Este navegador no soporta cámara web directa o requiere conexión segura (HTTPS). Puedes usar la cámara nativa del dispositivo.'
        );
        return;
      }

      setCameraStatus('requesting');

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: requestedFacing },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          });
        } catch (firstErr: any) {
          // If rear camera constraint isn't available (e.g. desktop webcam), retry with generic video
          if (
            firstErr?.name === 'OverconstrainedError' ||
            firstErr?.name === 'NotFoundError' ||
            firstErr?.name === 'DevicesNotFoundError'
          ) {
            stream = await navigator.mediaDevices.getUserMedia({
              video: true,
              audio: false,
            });
          } else {
            throw firstErr;
          }
        }

        streamRef.current = stream;
        setCameraStatus('active');

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch (err: any) {
        const errName = err?.name || '';
        if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError' || errName === 'SecurityError') {
          setCameraStatus('denied');
          setCameraErrorDetail(
            'El permiso de cámara fue bloqueado o rechazado. Habilita el acceso a la cámara en el icono del candado/ajustes del navegador y presiona Reintentar, o usa la cámara nativa.'
          );
        } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
          setCameraStatus('error');
          setCameraErrorDetail('No se detectó ninguna cámara disponible en este dispositivo.');
        } else if (errName === 'NotReadableError' || errName === 'TrackStartError') {
          setCameraStatus('error');
          setCameraErrorDetail('La cámara está siendo utilizada por otra aplicación. Ciérrala e intenta nuevamente.');
        } else {
          setCameraStatus('error');
          setCameraErrorDetail(err?.message || 'No se pudo iniciar la cámara del dispositivo.');
        }
      }
    },
    [stopCameraStream]
  );

  // Attach active MediaStream to <video> element once rendered
  useEffect(() => {
    if (cameraModalOpen && cameraStatus === 'active' && streamRef.current && videoRef.current) {
      if (videoRef.current.srcObject !== streamRef.current) {
        videoRef.current.srcObject = streamRef.current;
        void videoRef.current.play().catch(() => {});
      }
    }
  }, [cameraModalOpen, cameraStatus]);

  // Ensure camera hardware stops when modal closes or component unmounts
  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, [stopCameraStream]);

  const handleOpenLiveCamera = () => {
    if (readOnly || !onChange || remainingSlots === 0) return;
    setErrorMsg(null);
    setCameraModalOpen(true);
    void startCameraStream(facingMode);
  };

  const handleCloseLiveCamera = () => {
    stopCameraStream();
    setCameraModalOpen(false);
    setCameraStatus('idle');
    setCameraErrorDetail(null);
  };

  const handleSwitchCamera = () => {
    const nextMode = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextMode);
    void startCameraStream(nextMode);
  };

  const handleCaptureFrame = () => {
    if (!videoRef.current || !onChange || remainingSlots === 0) return;
    try {
      const dataUrl = captureVideoFrameAsJpeg(videoRef.current, 1280, 0.8);
      const nextPhotos = [...safePhotos, dataUrl];
      onChange(nextPhotos);
      setJustCapturedFlash(true);
      window.setTimeout(() => setJustCapturedFlash(false), 350);

      // Automatically close modal if max photo limit reached
      if (nextPhotos.length >= maxPhotos) {
        window.setTimeout(() => handleCloseLiveCamera(), 400);
      }
    } catch (err) {
      setCameraErrorDetail(err instanceof Error ? err.message : 'No se pudo capturar la fotografía.');
    }
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || !onChange || readOnly) return;
    setErrorMsg(null);

    const files = Array.from(fileList).slice(0, remainingSlots);
    if (files.length === 0) {
      setErrorMsg(`Límite máximo de ${maxPhotos} fotografías alcanzado.`);
      return;
    }

    setIsProcessing(true);
    try {
      const compressedList: string[] = [];
      for (const file of files) {
        const dataUrl = await compressImageFile(file, 1280, 0.78);
        compressedList.push(dataUrl);
      }
      onChange([...safePhotos, ...compressedList]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo procesar la imagen.');
    } finally {
      setIsProcessing(false);
      if (nativeCameraInputRef.current) nativeCameraInputRef.current.value = '';
      if (galleryInputRef.current) galleryInputRef.current.value = '';
    }
  };

  const handleRemove = (index: number) => {
    if (!onChange || readOnly) return;
    onChange(safePhotos.filter((_, idx) => idx !== index));
    if (lightboxIndex !== null) {
      setLightboxIndex(null);
    }
  };

  const openPrev = () => {
    if (lightboxIndex === null || safePhotos.length === 0) return;
    setLightboxIndex((lightboxIndex - 1 + safePhotos.length) % safePhotos.length);
  };

  const openNext = () => {
    if (lightboxIndex === null || safePhotos.length === 0) return;
    setLightboxIndex((lightboxIndex + 1) % safePhotos.length);
  };

  return (
    <div className="space-y-3">
      {/* Header & Upload Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h4 className="font-bold text-xs text-[#010101]">{title}</h4>
            <span className="text-[11px] font-mono tabular-nums text-neutral-500">
              {safePhotos.length}
              {!readOnly ? ` / ${maxPhotos}` : ''}
            </span>
          </div>
          {subtitle && <p className="text-[11px] text-neutral-500 mt-0.5">{subtitle}</p>}
        </div>

        {!readOnly && onChange && (
          <div className="flex items-center gap-2">
            {/* Hidden fallback native camera input */}
            <input
              ref={nativeCameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => void handleFilesSelected(e.target.files)}
              className="hidden"
            />
            {/* Hidden gallery / multi-file input */}
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => void handleFilesSelected(e.target.files)}
              className="hidden"
            />

            <button
              type="button"
              disabled={isProcessing || remainingSlots === 0}
              onClick={handleOpenLiveCamera}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#DD040F] hover:bg-[#b5030c] text-white text-xs font-bold transition whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              {isProcessing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Camera className="w-3.5 h-3.5" />
              )}
              <span>Tomar Foto</span>
            </button>

            <button
              type="button"
              disabled={isProcessing || remainingSlots === 0}
              onClick={() => galleryInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#010101] hover:bg-neutral-800 text-white text-xs font-bold transition whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Subir Galería</span>
            </button>
          </div>
        )}
      </div>

      {errorMsg && (
        <p className="text-xs font-semibold text-[#DD040F] bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {errorMsg}
        </p>
      )}

      {/* Thumbnails Grid */}
      {safePhotos.length === 0 ? (
        <div
          className={`rounded-xl border border-dashed border-neutral-300 bg-neutral-50/70 text-center flex flex-col items-center justify-center gap-1.5 ${
            compact ? 'p-4' : 'p-6'
          }`}
        >
          <ImageIcon className="w-5 h-5 text-neutral-400" />
          <p className="text-xs text-neutral-500">{emptyText}</p>
        </div>
      ) : (
        <div
          className={`grid gap-2.5 ${
            compact ? 'grid-cols-3 sm:grid-cols-4' : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4'
          }`}
        >
          {safePhotos.map((src, idx) => (
            <div
              key={`${idx}-${src.slice(-16)}`}
              className="group relative aspect-4/3 rounded-xl overflow-hidden border border-neutral-200 bg-neutral-100"
            >
              {brokenIndexes[idx] ? (
                <div className="w-full h-full flex flex-col items-center justify-center text-neutral-400 p-2 text-center">
                  <ImageIcon className="w-5 h-5 mb-1" />
                  <span className="text-[10px] font-medium">Imagen no disponible</span>
                </div>
              ) : (
                <img
                  src={src}
                  alt={`Evidencia fotográfica ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  onError={() => setBrokenIndexes((prev) => ({ ...prev, [idx]: true }))}
                  onClick={() => setLightboxIndex(idx)}
                  className="w-full h-full object-cover cursor-pointer transition-transform duration-200 group-hover:scale-105"
                />
              )}

              {/* Subtle overlay actions */}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-2 py-1.5 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setLightboxIndex(idx)}
                  className="inline-flex items-center gap-1 text-[10px] font-bold text-white hover:underline cursor-pointer"
                  title="Ampliar fotografía"
                >
                  <Maximize2 className="w-3 h-3" />
                  <span className="font-mono tabular-nums">#{idx + 1}</span>
                </button>

                {!readOnly && onChange && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRemove(idx);
                    }}
                    title="Eliminar fotografía"
                    className="p-1 rounded-md bg-black/50 hover:bg-[#DD040F] text-white transition cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* LIVE CAMERA CAPTURE MODAL (Requests real browser/OS camera permission) */}
      {cameraModalOpen && (
        <div
          onClick={handleCloseLiveCamera}
          className="fixed inset-0 z-[75] bg-black/90 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl bg-[#0B0B0B] border border-neutral-800 rounded-2xl overflow-hidden shadow-2xl flex flex-col"
          >
            {/* Modal Header */}
            <div className="px-4 py-3 border-b border-neutral-800 flex items-center justify-between text-white">
              <div className="min-w-0">
                <h4 className="text-xs sm:text-sm font-extrabold truncate">{title}</h4>
                <p className="text-[11px] text-neutral-400 font-mono tabular-nums">
                  Fotos cargadas: {safePhotos.length} / {maxPhotos}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCloseLiveCamera}
                className="p-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-white cursor-pointer"
                title="Cerrar cámara"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Camera Viewport */}
            <div className="relative bg-black aspect-4/3 sm:aspect-video w-full flex items-center justify-center overflow-hidden">
              {cameraStatus === 'active' && (
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                  {justCapturedFlash && (
                    <div className="absolute inset-0 bg-white/80 flex items-center justify-center pointer-events-none">
                      <div className="bg-[#010101] text-white px-4 py-2 rounded-xl flex items-center gap-2 text-xs font-bold">
                        <Check className="w-4 h-4 text-emerald-400" />
                        <span>Foto guardada</span>
                      </div>
                    </div>
                  )}
                </>
              )}

              {cameraStatus === 'requesting' && (
                <div className="p-6 text-center space-y-3 text-white max-w-sm">
                  <Loader2 className="w-8 h-8 text-[#DD040F] animate-spin mx-auto" />
                  <p className="text-sm font-bold">Solicitando permiso de cámara...</p>
                  <p className="text-xs text-neutral-400">
                    Presiona <strong className="text-white">Permitir</strong> en la ventana emergente de tu navegador o celular para activar la cámara.
                  </p>
                </div>
              )}

              {(cameraStatus === 'denied' || cameraStatus === 'unsupported' || cameraStatus === 'error') && (
                <div className="p-6 text-center space-y-3 text-white max-w-md">
                  <div className="w-12 h-12 rounded-2xl bg-[#DD040F]/15 text-[#DD040F] flex items-center justify-center mx-auto">
                    <ShieldAlert className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-extrabold">
                    {cameraStatus === 'denied'
                      ? 'Permiso de cámara requerido'
                      : 'No se pudo activar la cámara en vivo'}
                  </p>
                  <p className="text-xs text-neutral-300 leading-relaxed">{cameraErrorDetail}</p>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => void startCameraStream(facingMode)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#DD040F] hover:bg-[#b5030c] text-white text-xs font-bold transition cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Reintentar permiso</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleCloseLiveCamera();
                        nativeCameraInputRef.current?.click();
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-white text-xs font-bold transition cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>Usar cámara nativa del teléfono</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Camera Controls Footer */}
            <div className="px-4 py-3.5 bg-[#121212] border-t border-neutral-800 flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={cameraStatus !== 'active'}
                onClick={handleSwitchCamera}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 disabled:opacity-40 text-white text-xs font-bold transition cursor-pointer"
                title="Cambiar entre cámara trasera y frontal"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Voltear cámara</span>
              </button>

              <button
                type="button"
                disabled={cameraStatus !== 'active' || remainingSlots === 0}
                onClick={handleCaptureFrame}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#DD040F] hover:bg-[#b5030c] disabled:opacity-40 text-white text-xs sm:text-sm font-extrabold shadow-lg shadow-[#DD040F]/30 transition cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                <span>Capturar Foto</span>
              </button>

              <button
                type="button"
                onClick={handleCloseLiveCamera}
                className="px-3.5 py-2 rounded-xl bg-white hover:bg-neutral-200 text-[#010101] text-xs font-extrabold transition cursor-pointer"
              >
                Listo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Lightbox Viewer */}
      {lightboxIndex !== null && safePhotos[lightboxIndex] && (
        <div
          onClick={() => setLightboxIndex(null)}
          className="fixed inset-0 z-[70] bg-black/90 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl w-full flex flex-col items-center gap-3"
          >
            <div className="w-full flex items-center justify-between text-white text-xs">
              <span className="font-bold">
                {title} ·{' '}
                <span className="font-mono tabular-nums">
                  {lightboxIndex + 1} / {safePhotos.length}
                </span>
              </span>
              <div className="flex items-center gap-2">
                {!readOnly && onChange && (
                  <button
                    type="button"
                    onClick={() => handleRemove(lightboxIndex)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#DD040F] hover:bg-[#b5030c] text-white font-bold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Eliminar</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setLightboxIndex(null)}
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                  title="Cerrar visor"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="relative w-full flex items-center justify-center">
              {safePhotos.length > 1 && (
                <button
                  type="button"
                  onClick={openPrev}
                  className="absolute left-2 p-2.5 rounded-full bg-black/70 hover:bg-[#DD040F] text-white transition cursor-pointer"
                  title="Anterior"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}

              <img
                src={safePhotos[lightboxIndex]}
                alt={`Evidencia ampliada ${lightboxIndex + 1}`}
                referrerPolicy="no-referrer"
                className="max-h-[78vh] max-w-full rounded-xl object-contain border border-white/15 bg-black"
              />

              {safePhotos.length > 1 && (
                <button
                  type="button"
                  onClick={openNext}
                  className="absolute right-2 p-2.5 rounded-full bg-black/70 hover:bg-[#DD040F] text-white transition cursor-pointer"
                  title="Siguiente"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
