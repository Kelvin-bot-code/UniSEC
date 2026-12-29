import React from 'react';

/**
 * Editorial Swiss-Grid & Neo-Brutalist Typography Poster Collage Background.
 * Inspired by bold MangoGrotesque type-specimen posters over a clean #E8E9ED canvas.
 */
export const PosterBackground: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none bg-[#E8E9ED]"
    >
      {/* Subtle Architectural Swiss Dot Matrix */}
      <div
        className="absolute inset-0 opacity-45"
        style={{
          backgroundImage: 'radial-gradient(rgba(15, 23, 42, 0.14) 1px, transparent 1px)',
          backgroundSize: '26px 26px',
        }}
      />

      {/* 1. Top-Left Teal & Cream Matrix Poster ("Saveetha / Verified / Grid") */}
      <div
        className="hidden sm:grid grid-cols-3 grid-rows-3 w-64 h-44 bg-[#F5F2E6] border-[2px] border-[#0E131F] shadow-[6px_6px_0px_rgba(14,19,31,0.22)] -rotate-[6deg] absolute -top-4 -left-6 overflow-hidden"
      >
        <div className="col-span-2 bg-[#148377] p-2.5 flex flex-col justify-between text-[#F5F2E6] font-display uppercase">
          <span className="text-lg font-bold tracking-wide leading-none">SAVEETHA</span>
          <span className="text-xs font-mono-code tracking-tight opacity-90">CAMPUS UNIT</span>
        </div>
        <div className="bg-[#148377] border-l border-[#F5F2E6]/40 p-2 flex items-center justify-center text-[#F5F2E6] font-display text-4xl font-black">
          R
        </div>
        <div className="bg-[#148377] border-t border-[#F5F2E6]/40 p-2 flex items-center justify-center text-[#F5F2E6] font-display text-3xl font-bold">
          SEC
        </div>
        <div className="bg-[#F5F2E6] p-2 flex items-center justify-center text-[#148377] font-display text-3xl font-black">
          5040
        </div>
        <div className="bg-[#148377] border-t border-l border-[#F5F2E6]/40 p-2 flex items-center justify-center text-[#F5F2E6] font-display text-4xl font-black">
          28
        </div>
        <div className="bg-[#F5F2E6] border-t border-[#148377]/20 flex items-center justify-center text-[#148377] font-display text-2xl font-bold">
          CSE
        </div>
        <div className="bg-[#148377] border-t border-[#F5F2E6]/40 flex items-center justify-center text-[#F5F2E6] font-display text-2xl font-bold">
          ECE
        </div>
        <div className="bg-[#F5F2E6] border-t border-[#148377]/20 flex items-center justify-center text-[#148377] font-display text-2xl font-bold">
          AI
        </div>
      </div>

      {/* 2. Upper-Left Vermilion Poster ("NEW GROTESQUE BUILD") */}
      <div
        className="hidden md:flex flex-col justify-between w-56 h-36 bg-[#FF460A] text-[#0B0F17] p-3.5 border-[2px] border-[#0E131F] shadow-[6px_6px_0px_rgba(14,19,31,0.2)] rotate-[4deg] absolute top-28 -left-8"
      >
        <div className="text-[10px] font-mono-code font-bold uppercase tracking-widest flex justify-between">
          <span>COHORT LOCK</span>
          <span>SEC</span>
        </div>
        <div className="font-display text-5xl font-black uppercase tracking-wide leading-[0.86]">
          SQUAD<br />GROTESQUE
        </div>
      </div>

      {/* 3. Mid-Left Sunny Citrus Yellow Specimen */}
      <div
        className="hidden lg:flex flex-col justify-between w-60 h-40 bg-[#FFD400] text-[#111827] p-4 border-[2px] border-[#0E131F] shadow-[6px_6px_0px_rgba(14,19,31,0.2)] -rotate-[4deg] absolute bottom-44 -left-10"
      >
        <div className="flex items-center justify-between">
          <span className="bg-[#111827] text-[#FFD400] text-[9px] font-mono-code font-bold px-2 py-0.5 uppercase">
            Live Quick Storm
          </span>
          <span className="font-display text-xl font-black">^_^</span>
        </div>
        <div className="font-display text-5xl font-black uppercase leading-[0.88]">
          CODER<br />SPRINTS
        </div>
      </div>

      {/* 4. Bottom-Left Charcoal Espresso Poster */}
      <div
        className="w-60 h-32 bg-[#161314] text-[#FBF6EA] p-4 border-[2px] border-[#0E131F] shadow-[6px_6px_0px_rgba(14,19,31,0.25)] rotate-[3deg] absolute -bottom-5 -left-4 flex flex-col justify-between"
      >
        <div className="text-[9px] font-mono-code text-amber-300/80 uppercase tracking-widest">
          EST. SAVEETHA • VERIFIED
        </div>
        <div className="font-display text-4xl font-black uppercase tracking-wider leading-[0.9] text-[#FBF6EA]">
          ZERO GHOST<br />STANDARD
        </div>
      </div>

      {/* 5. Outer-Left Purple-Bordered Cream Type Specimen */}
      <div
        className="hidden xl:flex flex-col justify-between w-64 h-40 bg-[#FCFBF6] text-[#111827] p-3.5 border-[4px] border-[#5B4BFF] shadow-[6px_6px_0px_rgba(91,75,255,0.3)] -rotate-[4deg] absolute top-[44%] -left-14"
      >
        <div className="flex items-center justify-between text-[9px] font-mono-code uppercase tracking-wider text-slate-600 border-b border-slate-300 pb-1">
          <span>SAVEETHA</span>
          <span>SEC</span>
        </div>
        <div className="font-display text-5xl font-black tracking-tight leading-[0.84] text-[#0E131F]">
          R8:UNISEC
        </div>
        <div className="text-[9px] font-mono-code text-slate-700 leading-tight">
          Verified Campus Network
        </div>
      </div>

      {/* 6. Upper-Right Soft Lavender Gradient Poster */}
      <div
        className="hidden md:flex flex-col justify-between w-64 h-40 p-4 border-[2px] border-[#0E131F] shadow-[6px_6px_0px_rgba(14,19,31,0.2)] rotate-[5deg] absolute -top-4 right-44"
        style={{
          background: 'linear-gradient(135deg, #D9F99D 0%, #C7D2FE 52%, #FBCFE8 100%)',
        }}
      >
        <span className="text-[9px] font-mono-code font-bold text-[#0E131F] uppercase">
          VARIABLE DISPLAY • WEIGHT
        </span>
        <div className="font-display text-5xl font-black text-[#0E131F] uppercase leading-[0.86]">
          Varent<br />Merit '28
        </div>
      </div>

      {/* 7. Far Top-Right Bubblegum Pink & Cobalt Type */}
      <div
        className="flex flex-col justify-between w-60 h-40 p-4 bg-[#FBCFE8] border-[2px] border-[#0E131F] shadow-[6px_6px_0px_rgba(14,19,31,0.22)] -rotate-[6deg] absolute -top-3 -right-8"
      >
        <span className="self-start bg-[#1D4ED8] text-white text-[9px] font-mono-code font-bold px-2 py-0.5 rounded-full">
          4 TRACKS
        </span>
        <div className="font-display text-5xl font-black text-[#1D4ED8] uppercase leading-[0.86]">
          Quick<br />Storm
        </div>
      </div>

      {/* 8. Mid-Right Acid Lime Sticker Poster */}
      <div
        className="hidden lg:flex flex-col justify-between w-60 h-36 bg-[#9EFF00] text-[#0B0F17] p-4 border-[2px] border-[#0E131F] shadow-[6px_6px_0px_rgba(14,19,31,0.22)] -rotate-[4deg] absolute top-1/3 -right-10"
      >
        <span className="text-[9px] font-mono-code font-bold uppercase tracking-widest">
          SYNAPSE // QR PASSPORT
        </span>
        <div className="font-display text-5xl font-black uppercase leading-[0.86]">
          CAMPUS<br />BINGO!
        </div>
      </div>

      {/* 9. Lower-Right Royal Cobalt Blue + Orange Starburst */}
      <div
        className="hidden sm:flex flex-col justify-between w-64 h-44 bg-[#0D38C4] text-[#0B0F17] p-4 border-[2px] border-[#0E131F] shadow-[6px_6px_0px_rgba(14,19,31,0.25)] rotate-[3deg] absolute bottom-20 -right-8 overflow-hidden"
      >
        <div className="font-display text-5xl font-black uppercase leading-[0.85] text-[#FF4800] relative z-10">
          DEPT<br />WARS
        </div>
        {/* Bold Orange Geometric Starburst inspired by reference */}
        <svg
          viewBox="0 0 100 100"
          className="w-32 h-32 text-[#FF4800] self-end -mb-8 -mr-4 opacity-95"
          fill="currentColor"
        >
          <polygon points="50,2 59,34 90,18 69,44 98,55 68,61 84,89 56,69 47,98 42,67 14,84 32,57 3,47 34,40 16,13 43,33" />
        </svg>
      </div>

      {/* 10. Far Bottom-Right Vermilion Scarlet Poster */}
      <div
        className="w-56 h-32 bg-[#FF2E00] text-[#0B0F17] p-4 border-[2px] border-[#0E131F] shadow-[6px_6px_0px_rgba(14,19,31,0.24)] -rotate-[3deg] absolute -bottom-6 right-16 flex flex-col justify-between"
      >
        <span className="text-[9px] font-mono-code font-bold uppercase">
          0% CREDIT • MERIT
        </span>
        <div className="font-display text-5xl font-black uppercase leading-[0.88]">
          DÜRER SEC
        </div>
      </div>

      {/* Subtle Soft Readability Veil in Center Column so Cards Pop Effortlessly */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#E8E9ED]/15 via-[#E8E9ED]/25 to-[#E8E9ED]/20" />
    </div>
  );
};
