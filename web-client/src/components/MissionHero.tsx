import React from 'react';
import { NasaMeatballSvg } from './GlobalCommandHeader';
import { useCommunityLoopStats, formatCount } from '../hooks/useCommunityLoopStats';

interface MissionHeroProps {
  onLaunchWorkstation: () => void;
  onStartGuidedTour?: () => void;
  onSelectDiscovery?: (discoveryId: string) => void;
  onOpenDiscussions?: () => void;
  onOpenAiStudio?: () => void;
}

export const MissionHero: React.FC<MissionHeroProps> = ({
  onLaunchWorkstation,
  onStartGuidedTour,
  onOpenDiscussions,
  onOpenAiStudio,
}) => {
  const loopStats = useCommunityLoopStats();
  return (
    <section
      id="mission-hero"
      className="relative w-full min-h-[calc(100svh-56px)] flex items-center text-white select-none"
    >
      <div className="relative z-20 w-full max-w-[1600px] mx-auto px-6 sm:px-10 lg:px-16 xl:px-20 py-20 sm:py-24 lg:py-28 flex flex-col justify-between gap-14 lg:gap-20">
        <div>
          {/* Top Federal & Agency Badging Strip */}
          <div className="flex flex-wrap items-center gap-3 mb-10 text-xs text-neutral-400">
            <div className="flex items-center gap-2">
              <NasaMeatballSvg className="h-7 w-8" />
              <span className="font-semibold text-white tracking-wide uppercase text-[11px]">
                NASA Science
              </span>
            </div>
            <span className="text-neutral-700">|</span>
            <span className="text-[11px] text-neutral-300 font-medium">
              Jet Propulsion Laboratory / Caltech
            </span>
            <span className="text-neutral-700">|</span>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-0.5 text-[11px] font-medium text-emerald-400">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Active Mission · Launched March 11, 2025</span>
            </div>
          </div>

          {/* Hero Title Block */}
          <div className="max-w-5xl">
            <h1 className="text-6xl sm:text-7xl md:text-8xl font-extrabold tracking-tight text-white mb-6 leading-[1.02] drop-shadow-[0_4px_24px_rgba(0,0,0,0.85)]">
              SPHEREx
            </h1>
            <p className="text-xl sm:text-2xl font-normal text-neutral-100 leading-relaxed mb-6 drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]">
              Spectro-Photometer for the History of the Universe, Epoch of Reionization and Ices Explorer
            </p>
            <p className="text-base sm:text-lg text-neutral-300 leading-relaxed font-light max-w-4xl drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
              NASA’s all-sky infrared observatory, mapped in 102 colors every six months. <span className="text-white font-normal">Spectra closes the loop:</span> spot a mover, an ice dip, or a spectrum, publish it in one tag, and it becomes a labeled sample in an open 102-channel PyTorch classifier you can train and download.
            </p>

            {/* Primary Action Button (NASA Signature Arrow-Circle CTA) */}
            <div className="mt-12 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onLaunchWorkstation}
                className="group inline-flex items-center gap-3.5 rounded-full bg-primary hover:bg-primary/90 text-white px-7 py-4 text-sm font-semibold transition-all shadow-lg shadow-primary/25 hover:shadow-primary/40 cursor-pointer"
              >
                <span>Launch Interactive Sky Explorer</span>
                <span className="inline-flex items-center justify-center h-6 w-6 rounded-full bg-white/20 group-hover:bg-white text-white group-hover:text-primary transition-all">
                  <svg className="h-3.5 w-3.5 transform group-hover:translate-x-0.5 transition-transform" fill="none" viewBox="0 0 16 16" stroke="currentColor" strokeWidth="2.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3.5 8h9m0 0l-3.5-3.5m3.5 3.5l-3.5 3.5" />
                  </svg>
                </span>
              </button>

              {onStartGuidedTour && (
                <button
                  type="button"
                  onClick={onStartGuidedTour}
                  className="inline-flex items-center gap-2 rounded-full border border-sky-400/40 bg-sky-500/10 hover:bg-sky-500/20 text-sky-200 px-6 py-4 text-sm font-medium transition-colors cursor-pointer"
                >
                  <span>Take Guided Tour</span>
                </button>
              )}

              <a
                href="#discoveries"
                className="inline-flex items-center gap-2 rounded-full border border-neutral-700 bg-neutral-900/60 backdrop-blur-sm hover:bg-neutral-800 text-neutral-200 px-6 py-4 text-sm font-medium transition-colors"
              >
                <span>Explore Major Discoveries</span>
                <svg className="h-3.5 w-3.5 text-neutral-400" fill="none" viewBox="0 0 16 16" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8 3.5v9m0 0l3.5-3.5M8 12.5l-3.5-3.5" />
                </svg>
              </a>
            </div>

            {/* Community → AI loop: the product thesis, above the fold */}
            <div className="mt-9 inline-flex max-w-full flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl border border-sky-400/25 bg-black/60 px-5 py-4 backdrop-blur-md">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                <span className="h-1.5 w-1.5 rounded-full bg-sky-400 animate-pulse" />
                <span>Community → AI loop</span>
                {loopStats.isDemo && (
                  <span className="rounded-full border border-amber-400/40 bg-amber-400/10 px-2 py-0.5 text-[10px] font-medium normal-case tracking-normal text-amber-300">
                    Demo data
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-neutral-200">
                <button
                  type="button"
                  onClick={onLaunchWorkstation}
                  className="rounded-full border border-neutral-700 px-3 py-1.5 hover:border-sky-400/60 hover:text-white transition-colors cursor-pointer"
                >
                  Find
                </button>
                <span className="text-neutral-600" aria-hidden="true">→</span>
                <button
                  type="button"
                  onClick={onOpenDiscussions ?? onLaunchWorkstation}
                  className="rounded-full border border-neutral-700 px-3 py-1.5 hover:border-sky-400/60 hover:text-white transition-colors cursor-pointer"
                >
                  Publish
                </button>
                <span className="text-neutral-600" aria-hidden="true">→</span>
                <button
                  type="button"
                  onClick={onOpenAiStudio ?? onLaunchWorkstation}
                  className="rounded-full border border-neutral-700 px-3 py-1.5 hover:border-sky-400/60 hover:text-white transition-colors cursor-pointer"
                >
                  Train
                </button>
                <span className="text-neutral-600" aria-hidden="true">→</span>
                <a
                  href="/admin/exports"
                  className="rounded-full border border-neutral-700 px-3 py-1.5 hover:border-sky-400/60 hover:text-white transition-colors"
                >
                  Export
                </a>
              </div>

              <div className="font-mono text-[11px] text-neutral-400">
                <span className="text-white font-semibold">{formatCount(loopStats.communityLabels)}</span> labels
                <span className="mx-1.5 text-neutral-700">·</span>
                <span className="text-white font-semibold">{formatCount(loopStats.publicFindings)}</span> public findings
                <span className="mx-1.5 text-neutral-700">·</span>
                <span className="text-white font-semibold">{formatCount(loopStats.modelsTrained)}</span> models trained
              </div>
            </div>
          </div>
        </div>

        {/* 4-Stat Fast-Facts Bento Deck (NASA mission-single-meta standard) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 p-6 rounded-xl border border-neutral-800 bg-black/60 backdrop-blur-md">
          <div className="flex flex-col border-r border-neutral-800/80 pr-4 last:border-r-0">
            <span className="text-[11px] uppercase tracking-wider font-semibold text-neutral-500 mb-1">
              Mission Type
            </span>
            <span className="text-base sm:text-lg font-bold text-white leading-tight">
              Space Observatory
            </span>
            <span className="text-[11px] text-neutral-400 mt-1">
              Sun-Synchronous Orbit (650 km)
            </span>
          </div>

          <div className="flex flex-col border-r border-neutral-800/80 pr-4 last:border-r-0">
            <span className="text-[11px] uppercase tracking-wider font-semibold text-neutral-500 mb-1">
              Survey Cadence
            </span>
            <span className="text-base sm:text-lg font-bold text-white leading-tight">
              Full Sky Every 6 Mo.
            </span>
            <span className="text-[11px] text-neutral-400 mt-1">
              4 Continuous Discrete Passes
            </span>
          </div>

          <div className="flex flex-col border-r border-neutral-800/80 pr-4 last:border-r-0">
            <span className="text-[11px] uppercase tracking-wider font-semibold text-neutral-500 mb-1">
              Spectral Coverage
            </span>
            <span className="text-base sm:text-lg font-bold text-white leading-tight">
              102 Infrared Bands
            </span>
            <span className="text-[11px] text-neutral-400 mt-1">
              0.75 – 5.00 μm (R = 41–135)
            </span>
          </div>

          <div className="flex flex-col pr-4">
            <span className="text-[11px] uppercase tracking-wider font-semibold text-neutral-500 mb-1">
              Target Census
            </span>
            <span className="text-base sm:text-lg font-bold text-white leading-tight">
              450M Galaxies + 100M Stars
            </span>
            <span className="text-[11px] text-neutral-400 mt-1">
              Milky Way & Interstellar Ices
            </span>
          </div>
        </div>

        {/* Background plate credit (institutional attribution) */}
        <div className="mt-4 text-right text-[10px] font-mono text-neutral-600">
          Background plate: Spiral galaxy NGC 1232 — ESO/P. Grosbøl (CC BY 4.0)
        </div>
      </div>
    </section>
  );
};
