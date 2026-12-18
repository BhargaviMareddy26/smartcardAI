import React from 'react';
import { CardRecord } from '../types/card';

interface CardVisualArtworkProps {
  card: CardRecord;
  compact?: boolean;
}

export const CardVisualArtwork: React.FC<CardVisualArtworkProps> = ({ card, compact = false }) => {
  return (
    <div
      className={`relative overflow-hidden rounded-xl border border-slate-900/10 text-white select-none ${
        compact ? 'p-4' : 'p-5'
      }`}
      style={{
        background: `linear-gradient(135deg, ${card.cardPalette.bgFrom} 0%, ${card.cardPalette.bgTo} 100%)`,
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11px] font-medium tracking-wide text-sky-200 truncate">
            {card.bankName}
          </div>
          <div className="mt-0.5 text-xs text-white/75 truncate">{card.category}</div>
        </div>
        <span className="text-[11px] font-mono-tabular tracking-wider text-white/90 whitespace-nowrap shrink-0">
          {card.network}
        </span>
      </div>

      <div className="my-4 flex items-center justify-between">
        {/* Minimalist EMV Chip SVG */}
        <svg
          width={compact ? '30' : '36'}
          height={compact ? '22' : '26'}
          viewBox="0 0 36 26"
          fill="none"
          aria-hidden="true"
        >
          <rect
            x="0.75"
            y="0.75"
            width="34.5"
            height="24.5"
            rx="4.25"
            fill="#E2E8F0"
            fillOpacity="0.22"
            stroke="#BAE6FD"
            strokeOpacity="0.55"
            strokeWidth="1.5"
          />
          <path
            d="M12 1V25M24 1V25M1 9H12M24 9H35M1 17H12M24 17H35"
            stroke="#BAE6FD"
            strokeOpacity="0.45"
            strokeWidth="1.2"
          />
        </svg>

        {/* Contactless Wave Icon */}
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M8.5 14.5C9.5 13 9.5 11 8.5 9.5M12 16.5C13.8 14 13.8 10 12 7.5M15.5 18.5C18.2 14.8 18.2 9.2 15.5 5.5"
            stroke="#E0F2FE"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </div>

      <div className="flex items-end justify-between gap-2">
        <div className="min-w-0">
          <div className={`font-display font-semibold leading-snug truncate ${compact ? 'text-xs' : 'text-sm'}`}>
            {card.cardName}
          </div>
          <div className="mt-1 text-[10px] font-mono-tabular tracking-wider text-sky-200/80">
            VERIFIED SPEC · {card.lastVerifiedDate}
          </div>
        </div>
      </div>
    </div>
  );
};
