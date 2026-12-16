import React from 'react';

export const GeometricTessellationPattern: React.FC<{
  id?: string;
  className?: string;
  strokeColor?: string;
  opacity?: number;
}> = ({ id = 'rac-girih-pattern', className = '', strokeColor = '#C8A95B', opacity = 0.09 }) => (
  <svg
    aria-hidden="true"
    className={`pointer-events-none select-none ${className}`}
    width="100%"
    height="100%"
  >
    <defs>
      <pattern id={id} width="72" height="72" patternUnits="userSpaceOnUse">
        <path
          d="M36 0 L44 28 L72 36 L44 44 L36 72 L28 44 L0 36 L28 28 Z"
          fill="none"
          stroke={strokeColor}
          strokeWidth="0.7"
          strokeOpacity={opacity}
        />
        <rect
          x="18"
          y="18"
          width="36"
          height="36"
          fill="none"
          stroke={strokeColor}
          strokeWidth="0.55"
          strokeOpacity={opacity * 0.75}
          transform="rotate(45 36 36)"
        />
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill={`url(#${id})`} />
  </svg>
);

export const GoldOrnamentalRule: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <div className={`flex items-center gap-3 ${className}`} aria-hidden="true">
    <div className="h-px flex-1 bg-[#C8A95B]/45" />
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" className="shrink-0">
      <path
        d="M12 2L14.6 9.4L22 12L14.6 14.6L12 22L9.4 14.6L2 12L9.4 9.4L12 2Z"
        stroke="#C8A95B"
        strokeWidth="1.2"
      />
    </svg>
    <div className="h-px flex-1 bg-[#C8A95B]/45" />
  </div>
);

export const ArchLineIllustration: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg aria-hidden="true" viewBox="0 0 320 220" fill="none" className={className}>
    <path
      d="M52 206V108C52 60 98 24 160 12C222 24 268 60 268 108V206"
      stroke="#102340"
      strokeWidth="1.4"
    />
    <path
      d="M72 206V114C72 74 110 44 160 34C210 44 248 74 248 114V206"
      stroke="#C8A95B"
      strokeWidth="1"
    />
    <line x1="28" y1="206" x2="292" y2="206" stroke="#102340" strokeWidth="1.4" />
    <path
      d="M104 156C122 148 142 150 160 162C178 150 198 148 216 156V186C198 178 178 180 160 192C142 180 122 178 104 186V156Z"
      fill="#F8F9FA"
      stroke="#102340"
      strokeWidth="1.3"
      strokeLinejoin="round"
    />
    <line x1="160" y1="162" x2="160" y2="192" stroke="#C8A95B" strokeWidth="1.1" />
  </svg>
);

export const EditorialImageFrame: React.FC<{
  src: string;
  alt: string;
  caption?: string;
  aspectClass?: string;
  archTop?: boolean;
}> = ({ src, alt, caption, aspectClass = 'aspect-[4/3]', archTop = false }) => {
  const [errored, setErrored] = React.useState(false);

  return (
    <figure>
      <div
        className={`relative overflow-hidden border border-[#E5E7EB] bg-[#F8F9FA] ${aspectClass} ${
          archTop ? 'rounded-t-[160px] rounded-b-sm' : 'rounded-sm'
        }`}
      >
        {!errored ? (
          <img
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            onError={() => setErrored(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-[#F8F9FA] p-6 text-center">
            <ArchLineIllustration className="h-24 w-36 opacity-80" />
            <p className="mt-2 text-xs text-[#5F6B7A]">{alt}</p>
          </div>
        )}
      </div>
      {caption && (
        <figcaption className="mt-2 font-serif text-xs italic text-[#5F6B7A]">{caption}</figcaption>
      )}
    </figure>
  );
};
