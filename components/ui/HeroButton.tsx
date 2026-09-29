'use client';

import React from 'react';

export type HeroButtonVariant = 'primary' | 'secondary' | 'outline' | 'flat' | 'warning' | 'danger' | 'success';
export type HeroButtonSize = 'sm' | 'md' | 'lg' | 'icon';

interface HeroButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: HeroButtonVariant;
  size?: HeroButtonSize;
  isLoading?: boolean;
  startContent?: React.ReactNode;
  endContent?: React.ReactNode;
}

export const HeroButton: React.FC<HeroButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  startContent,
  endContent,
  className = '',
  disabled,
  ...props
}) => {
  const baseStyles =
    'inline-flex items-center justify-center font-medium select-none cursor-pointer active:scale-[0.98] transition-all duration-150 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100';

  const sizeStyles: Record<HeroButtonSize, string> = {
    sm: 'text-xs px-3 py-1.5 rounded-xl gap-1.5 min-h-[32px]',
    md: 'text-xs sm:text-sm px-4 py-2 rounded-xl gap-2 min-h-[38px]',
    lg: 'text-sm sm:text-base px-5 py-2.5 rounded-2xl gap-2.5 min-h-[44px]',
    icon: 'p-1.5 rounded-xl min-w-[32px] min-h-[32px] justify-center',
  };

  const variantStyles: Record<HeroButtonVariant, string> = {
    primary:
      'bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white shadow-sm shadow-blue-500/20 hover:shadow-md hover:shadow-blue-500/30 border border-blue-500/20 focus-visible:ring-blue-500',
    secondary:
      'bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 active:bg-zinc-200/80 text-zinc-800 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700 shadow-sm focus-visible:ring-zinc-400',
    outline:
      'bg-transparent hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 hover:border-zinc-300 dark:hover:border-zinc-600 focus-visible:ring-zinc-400',
    flat: 'bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/60 focus-visible:ring-indigo-500',
    warning:
      'bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 shadow-sm focus-visible:ring-amber-500',
    danger:
      'bg-red-50 hover:bg-red-100 dark:bg-red-950/40 dark:hover:bg-red-900/60 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800 focus-visible:ring-red-500',
    success:
      'bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 focus-visible:ring-emerald-500',
  };

  return (
    <button
      type="button"
      disabled={disabled || isLoading}
      className={`${baseStyles} ${sizeStyles[size]} ${variantStyles[variant]} ${className}`}
      {...props}
    >
      {startContent}
      {children}
      {endContent}
    </button>
  );
};
