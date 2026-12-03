import React, { useState } from 'react';
import { Shield, User } from 'lucide-react';

export function TeamCrest({
  slug,
  size = 40,
  className = '',
}: {
  slug: string;
  size?: number;
  className?: string;
}) {
  if (slug === 'brotherhood') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <path
          d="M32 4L56 12V31C56 46.5 45.4 56.8 32 60C18.6 56.8 8 46.5 8 31V12L32 4Z"
          fill="#0C4A6E"
          stroke="#7DD3FC"
          strokeWidth="2.5"
        />
        <path
          d="M32 10L50 16V30.5C50 42.5 41.8 50.8 32 53.5C22.2 50.8 14 42.5 14 30.5V16L32 10Z"
          fill="#0F172A"
        />
        <path
          d="M20 33L27 26L32 31L37 26L44 33"
          stroke="#38BDF8"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M23 36L29 42L35 36L41 42"
          stroke="#E0F2FE"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (slug === 'boundary-mafia') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <path
          d="M32 4L56 12V31C56 46.5 45.4 56.8 32 60C18.6 56.8 8 46.5 8 31V12L32 4Z"
          fill="#7F1D1D"
          stroke="#F87171"
          strokeWidth="2.5"
        />
        <path
          d="M32 10L50 16V30.5C50 42.5 41.8 50.8 32 53.5C22.2 50.8 14 42.5 14 30.5V16L32 10Z"
          fill="#18181B"
        />
        <circle cx="32" cy="24" r="5" fill="#EF4444" />
        <path
          d="M22 44L42 22M26 46L34 38"
          stroke="#FCA5A5"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M19 42C24 47 40 47 45 42"
          stroke="#EF4444"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (slug === 'fearless-warriors') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <path
          d="M32 4L56 12V31C56 46.5 45.4 56.8 32 60C18.6 56.8 8 46.5 8 31V12L32 4Z"
          fill="#78350F"
          stroke="#FBBF24"
          strokeWidth="2.5"
        />
        <path
          d="M32 10L50 16V30.5C50 42.5 41.8 50.8 32 53.5C22.2 50.8 14 42.5 14 30.5V16L32 10Z"
          fill="#1C1917"
        />
        <path
          d="M20 24L26 18L32 24L38 18L44 24L41 38L32 45L23 38L20 24Z"
          stroke="#F59E0B"
          strokeWidth="2.5"
          strokeLinejoin="round"
          fill="#451A03"
        />
        <path
          d="M26 29L30 31M38 29L34 31M28 37H36"
          stroke="#FDE68A"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (slug === 'black-venom') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <path
          d="M32 4L56 12V31C56 46.5 45.4 56.8 32 60C18.6 56.8 8 46.5 8 31V12L32 4Z"
          fill="#4C1D95"
          stroke="#C084FC"
          strokeWidth="2.5"
        />
        <path
          d="M32 10L50 16V30.5C50 42.5 41.8 50.8 32 53.5C22.2 50.8 14 42.5 14 30.5V16L32 10Z"
          fill="#09090B"
        />
        <path
          d="M22 25C22 19 42 19 42 25C42 31 36 33 36 39L32 46L28 39C28 33 22 31 22 25Z"
          stroke="#A855F7"
          strokeWidth="2.5"
          fill="#1E1B4B"
        />
        <path
          d="M27 25L30 27M37 25L34 27M29 38L30 43M35 38L34 43"
          stroke="#4ADE80"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <div
      style={{ width: size, height: size }}
      className={`flex items-center justify-center rounded-lg bg-slate-800 text-amber-400 ${className}`}
    >
      <Shield className="w-1/2 h-1/2" />
    </div>
  );
}

export function PlayerAvatar({
  name,
  photoUrl,
  size = 'md',
  className = '',
}: {
  name: string;
  photoUrl?: string | null;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  const dims =
    size === 'xl'
      ? 'w-32 h-32 md:w-40 md:h-40 text-3xl'
      : size === 'lg'
        ? 'w-20 h-20 text-xl'
        : size === 'md'
          ? 'w-12 h-12 text-sm'
          : 'w-9 h-9 text-xs';

  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  if (photoUrl && !failed) {
    return (
      <img
        src={photoUrl}
        alt={`${name} portrait`}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${dims} rounded-xl object-cover border border-white/15 bg-slate-900 shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      className={`${dims} rounded-xl border border-white/10 bg-gradient-to-br from-[#16223C] to-[#0B1120] flex flex-col items-center justify-center font-display font-bold tracking-wider text-amber-300 shrink-0 ${className}`}
      aria-label={name}
    >
      {initials ? (
        <span>{initials}</span>
      ) : (
        <User className="w-1/2 h-1/2 text-slate-400" />
      )}
    </div>
  );
}
