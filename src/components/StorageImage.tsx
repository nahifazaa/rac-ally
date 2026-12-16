import React, { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { useApp } from '../context/AppContext';

interface StorageImageProps {
  photoPath: string | null;
  alt: string;
  className?: string;
}

export const StorageImage: React.FC<StorageImageProps> = ({
  photoPath,
  alt,
  className = 'h-44 w-full rounded-sm border border-[#E5E7EB] object-cover',
}) => {
  const { getCommonsImageUrl } = useApp();
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);

    if (!photoPath) {
      setResolvedUrl(null);
      return;
    }

    if (
      photoPath.startsWith('blob:') ||
      photoPath.startsWith('http://') ||
      photoPath.startsWith('https://') ||
      photoPath.startsWith('data:')
    ) {
      setResolvedUrl(photoPath);
      return;
    }

    getCommonsImageUrl(photoPath)
      .then((res) => {
        if (cancelled) return;
        if (res.ok && res.data) {
          setResolvedUrl(res.data);
        } else {
          setFailed(true);
        }
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [photoPath, getCommonsImageUrl]);

  if (!photoPath) return null;

  if (failed) {
    return (
      <div className="flex h-36 w-full items-center justify-center rounded-sm border border-[#E5E7EB] bg-[#F7F8FA] text-xs text-[#697586]">
        <ImageOff className="mr-2 h-4 w-4 text-[#94701E]" />
        <span>Image unavailable</span>
      </div>
    );
  }

  if (!resolvedUrl) {
    return (
      <div
        aria-hidden="true"
        className="h-36 w-full animate-pulse rounded-sm border border-[#E5E7EB] bg-[#F7F8FA]"
      />
    );
  }

  return (
    <img
      src={resolvedUrl}
      alt={alt}
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
