import React, { useState } from 'react';
import { OCEAN_LOGO_URL } from '../data/seed';

interface BrandLogoProps {
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ className = 'w-8 h-8' }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`${className} rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-headline font-bold text-xs shrink-0`}
        aria-label="Ocean EDU"
      >
        OE
      </div>
    );
  }

  return (
    <img
      src={OCEAN_LOGO_URL}
      alt="Logo Ocean EDU"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} rounded-full object-contain shrink-0`}
    />
  );
};
