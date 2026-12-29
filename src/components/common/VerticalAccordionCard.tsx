/*
 * From Uiverse.io by joe-watson-sbf - https://uiverse.io/joe-watson-sbf/rude-shrimp-21
 * MIT License, Copyright (c) joe-watson-sbf (Joseph Watzson)
 */
import React, { useState } from 'react';

export interface AccordionStripItem {
  id: string;
  label: string;
  title: string;
  detail: string;
  metric?: string;
}

interface VerticalAccordionCardProps {
  items: AccordionStripItem[];
  className?: string;
}

export const VerticalAccordionCard: React.FC<VerticalAccordionCardProps> = ({
  items,
  className = '',
}) => {
  const [activeId, setActiveId] = useState<string | null>(null);

  return (
    <div className={`unisec-accordion-deck ${className}`}>
      {items.map((item) => {
        const isPinned = activeId === item.id;
        return (
          <div
            key={item.id}
            role="button"
            tabIndex={0}
            onClick={() => setActiveId((prev) => (prev === item.id ? null : item.id))}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setActiveId((prev) => (prev === item.id ? null : item.id));
              }
            }}
            className={`unisec-accordion-strip ${isPinned ? 'is-expanded' : ''}`}
          >
            <div className="unisec-accordion-label font-mono-code font-bold">
              <span>{item.label}</span>
            </div>
            <div className="unisec-accordion-detail">
              {item.metric && (
                <div className="text-[10px] font-mono-code font-bold text-[#9eff00] uppercase">
                  {item.metric}
                </div>
              )}
              <div className="text-xs font-anime font-extrabold text-white leading-tight">
                {item.title}
              </div>
              <p className="text-[11px] text-slate-300 leading-snug mt-1">
                {item.detail}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
};
