import React, { useEffect, useId, useRef, useState } from 'react';
import { AlertCircle, FileText, Image as ImageIcon, RefreshCw, Trash2, Upload } from 'lucide-react';
import { formatBytes, validateUploadFile } from '../utils/security';

interface FileUploadFieldProps {
  id?: string;
  label: string;
  helperText: string;
  kind: 'vault_pdf' | 'commons_image';
  file: File | null;
  onFileChange: (file: File | null) => void;
  externalError?: string | null;
  progress?: number | null;
  uploading?: boolean;
  required?: boolean;
}

export const FileUploadField: React.FC<FileUploadFieldProps> = ({
  id,
  label,
  helperText,
  kind,
  file,
  onFileChange,
  externalError,
  progress = null,
  uploading = false,
  required = false,
}) => {
  const generatedId = useId();
  const inputId = id || generatedId;
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const accept =
    kind === 'vault_pdf'
      ? 'application/pdf,.pdf'
      : 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp';

  useEffect(() => {
    if (!file || kind !== 'commons_image') {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file, kind]);

  const handleCandidate = (candidate: File | null) => {
    setLocalError(null);
    if (!candidate) {
      onFileChange(null);
      return;
    }
    const validation = validateUploadFile(candidate, kind);
    if (!validation.valid) {
      setLocalError(validation.error || 'Selected file does not meet requirements.');
      if (inputRef.current) inputRef.current.value = '';
      onFileChange(null);
      return;
    }
    onFileChange(candidate);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const dropped = e.dataTransfer.files?.[0] || null;
    handleCandidate(dropped);
  };

  const openPicker = () => {
    inputRef.current?.click();
  };

  const clearSelection = () => {
    setLocalError(null);
    if (inputRef.current) inputRef.current.value = '';
    onFileChange(null);
  };

  const displayedError = localError || externalError;

  return (
    <div className="space-y-1.5 min-w-0">
      <label htmlFor={inputId} className="block text-xs font-semibold text-[#202938]">
        {label}
        {required && <span className="ml-1 text-[#94701E]">*</span>}
      </label>

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={accept}
        className="sr-only"
        onChange={(e) => handleCandidate(e.target.files?.[0] || null)}
      />

      {!file ? (
        <div
          role="button"
          tabIndex={0}
          onClick={openPicker}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              openPicker();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          className={`flex min-h-[76px] cursor-pointer items-center justify-between gap-3 rounded-md border border-dashed px-3.5 py-3 transition-colors focus:outline-none focus:ring-2 focus:ring-[#102340]/25 ${
            dragActive
              ? 'border-[#C8A95B] bg-[#FAF6EC]/50'
              : displayedError
              ? 'border-red-300 bg-red-50/40'
              : 'border-[#CBD5E1] bg-white hover:border-[#102340]'
          }`}
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#F8F9FA] border border-[#E5E7EB] text-[#102340]">
              <Upload className="h-4 w-4 text-[#94701E]" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#102340]">
                Choose {kind === 'vault_pdf' ? 'PDF document' : 'image'}
              </p>
              <p className="text-[11px] text-[#5F6B7A] break-words">{helperText}</p>
            </div>
          </div>
          <span className="shrink-0 text-xs font-medium text-[#102340] underline decoration-[#C8A95B] underline-offset-4">
            Browse
          </span>
        </div>
      ) : (
        <div className="rounded-md border border-[#E5E7EB] bg-white p-3">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3 min-w-0">
              {kind === 'commons_image' && previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Selected upload preview"
                  className="h-12 w-12 shrink-0 rounded-sm border border-[#E5E7EB] object-cover"
                />
              ) : (
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border border-[#E5E7EB] bg-[#F8F9FA] text-[#102340]">
                  {kind === 'vault_pdf' ? (
                    <FileText className="h-4 w-4 text-[#94701E]" />
                  ) : (
                    <ImageIcon className="h-4 w-4 text-[#94701E]" />
                  )}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-[#102340]" title={file.name}>
                  {file.name}
                </p>
                <p className="mt-0.5 text-[11px] tabular-nums text-[#5F6B7A]">
                  {formatBytes(file.size)} · Ready
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:shrink-0">
              <button
                type="button"
                disabled={uploading}
                onClick={openPicker}
                className="inline-flex min-h-[40px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-medium text-[#102340] hover:bg-[#F8F9FA] disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5 text-[#94701E]" />
                <span>Replace</span>
              </button>
              <button
                type="button"
                disabled={uploading}
                onClick={clearSelection}
                className="inline-flex min-h-[40px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Remove</span>
              </button>
            </div>
          </div>

          {uploading && (
            <div className="mt-2.5 space-y-1">
              <div className="flex items-center justify-between text-[11px] text-[#5F6B7A] tabular-nums">
                <span>Uploading...</span>
                <span>{Math.min(100, Math.max(10, progress ?? 45))}%</span>
              </div>
              <div className="h-1 w-full overflow-hidden rounded-full bg-[#E5E7EB]">
                <div
                  className="h-full bg-[#C8A95B] transition-all duration-300"
                  style={{ width: `${Math.min(100, Math.max(10, progress ?? 45))}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {displayedError && (
        <p role="alert" className="flex items-start gap-1.5 text-xs font-medium text-red-700">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{displayedError}</span>
        </p>
      )}
    </div>
  );
};
