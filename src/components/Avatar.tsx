import React, { useState } from 'react';
import { getInitials } from '../utils/oceanMath';

interface AvatarProps {
  src?: string;
  name: string;
  className?: string;
  fallbackClassName?: string;
}

export const Avatar: React.FC<AvatarProps> = ({
  src,
  name,
  className = 'w-9 h-9 rounded-full',
  fallbackClassName = 'bg-light-secondary-container text-light-on-secondary-container dark:bg-dark-secondary-container dark:text-dark-on-secondary-container',
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`${className} ${fallbackClassName} flex items-center justify-center font-label text-label-md shrink-0 select-none`}
        aria-label={name}
      >
        {getInitials(name)}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} object-cover shrink-0`}
    />
  );
};
