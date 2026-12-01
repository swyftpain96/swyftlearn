'use client';

import React from 'react';
import { useTheme } from '../hooks/useTheme';

export interface DarkModeToggleProps {
  className?: string;
}

export function DarkModeToggle({ className = '' }: DarkModeToggleProps) {
  const { isDark, toggleTheme, mounted } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`group relative flex h-9 w-9 items-center justify-center rounded-full border border-ink/15 bg-white text-ink shadow-sm transition hover:scale-105 hover:border-brand dark:border-white/20 dark:bg-ink dark:text-white dark:hover:border-sun cursor-pointer ${className}`}
    >
      {/* If not mounted yet, render placeholder with same dimensions */}
      {!mounted ? (
        <span className="h-4 w-4 rounded-full bg-mute/20" />
      ) : isDark ? (
        // Sun Icon (shown in dark mode to switch to light)
        <svg
          className="h-4.5 w-4.5 text-sun transition-transform duration-300 group-hover:rotate-45"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth="2"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 3v2.25m6.364.386-1.591 1.591M21 12h-2.25m-.386 6.364-1.591-1.591M12 18.75V21m-4.773-4.227-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0Z"
          />
        </svg>
      ) : (
        // Moon Icon (shown in light mode to switch to dark)
        <svg
          className="h-4.5 w-4.5 text-ink transition-transform duration-300 group-hover:-rotate-12 dark:text-white"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth="2"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M21.752 15.002A9.72 9.72 0 0 1 18 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 0 0 3 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 0 0 9.002-5.998Z"
          />
        </svg>
      )}
    </button>
  );
}
