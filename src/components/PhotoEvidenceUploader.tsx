import React, { useRef, useState } from 'react';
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
} from 'lucide-react';
import { compressImageFile } from '../lib/imageCompression';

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
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [brokenIndexes, setBrokenIndexes] = useState<Record<number, boolean>>({});

  const safePhotos = Array.isArray(photos) ? photos : [];
  const remainingSlots = Math.max(0, maxPhotos - safePhotos.length);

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
      if (cameraInputRef.current) cameraInputRef.current.value = '';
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
              {safePhotos.length}{!readOnly ? ` / ${maxPhotos}` : ''}
            </span>
          </div>
          {subtitle && <p className="text-[11px] text-neutral-500 mt-0.5">{subtitle}</p>}
        </div>

        {!readOnly && onChange && (
          <div className="flex items-center gap-2">
            {/* Hidden native camera input (rear camera on mobile/tablet) */}
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => void handleFilesSelected(e.target.files)}
              className="hidden"
            />
            {/* Hidden native gallery / multi-file input */}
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
              onClick={() => cameraInputRef.current?.click()}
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
            compact
              ? 'grid-cols-3 sm:grid-cols-4'
              : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4'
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
