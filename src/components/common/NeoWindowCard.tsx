/*
 * From Uiverse.io by vaibhavchandranv - https://uiverse.io/vaibhavchandranv/swift-ladybug-51
 * MIT License, Copyright (c) vaibhavchandranv (vaibhav chandra)
 */
import React from 'react';

export type NeoWindowAccent = 'pink' | 'cream' | 'yellow' | 'lime' | 'sky';

const ACCENT_BG: Record<NeoWindowAccent, string> = {
  pink: '#ff66a3',
  cream: '#fcfbf6',
  yellow: '#ffd400',
  lime: '#a3ff12',
  sky: '#bae6fd',
};

interface NeoWindowCardProps {
  windowTitle: string;
  windowTag?: string;
  accent?: NeoWindowAccent;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
  children: React.ReactNode;
}

export const NeoWindowCard: React.FC<NeoWindowCardProps> = ({
  windowTitle,
  windowTag,
  accent = 'cream',
  actionLabel,
  onAction,
  className = '',
  children,
}) => {
  return (
    <div
      className={`unisec-neo-window ${className}`}
      style={{ backgroundColor: ACCENT_BG[accent] }}
    >
      <div className="unisec-neo-window-head flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1 shrink-0">
            <span className="w-2.5 h-2.5 rounded-full bg-[#ff5a91] border border-black" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#ffd400] border border-black" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#4ade80] border border-black" />
          </span>
          <span className="truncate uppercase tracking-wider">{windowTitle}</span>
        </div>
        {windowTag && (
          <span className="text-[10px] font-mono-code font-black px-2 py-0.5 bg-black text-white rounded shrink-0">
            {windowTag}
          </span>
        )}
      </div>

      <div className="unisec-neo-window-content">
        {children}
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="unisec-neo-window-btn"
          >
            {actionLabel}
          </button>
        )}
      </div>
    </div>
  );
};
