import { useState } from 'react';
import { Sparkles } from 'lucide-react';

interface PerfumeImageProps {
  src: string;
  alt: string;
  position?: 'center' | 'right' | 'left' | 'top';
  className?: string;
}

const POSITION_MAP: Record<string, string> = {
  center: 'object-center',
  right: 'object-[76%_center]',
  left: 'object-[24%_center]',
  top: 'object-top',
};

export function PerfumeImage({
  src,
  alt,
  position = 'center',
  className = '',
}: PerfumeImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#F2ECE3] via-[#EAE1D3] to-[#DFD3C1] text-[#6B6258] ${className}`}
        role="img"
        aria-label={alt}
      >
        <Sparkles className="h-7 w-7 stroke-[1.25] text-[#9E7B3F]" aria-hidden="true" />
        <span className="mt-2 font-serif text-lg tracking-wide text-[#3D362F] text-center px-4">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} object-cover ${POSITION_MAP[position] ?? 'object-center'}`}
      loading="lazy"
    />
  );
}
