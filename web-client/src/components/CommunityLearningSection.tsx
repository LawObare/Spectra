import React from 'react';

interface CommunityLearningSectionProps {
  onOpenDiscussions: () => void;
  onOpenAiStudio?: () => void;
}

const SkyLearningIllustration: React.FC = () => (
  <svg
    className="block h-auto w-full overflow-visible"
    viewBox="0 0 900 520"
    role="img"
    aria-labelledby="community-learning-art-title community-learning-art-description"
  >
    <title id="community-learning-art-title">From a sky observation to a better trained model</title>
    <desc id="community-learning-art-description">
      A moving point of light is shared with other observers, reviewed together, and becomes an
      example that teaches a sky model to recognize similar patterns.
    </desc>
    <defs>
      <linearGradient id="learning-sky" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#0b1930" />
        <stop offset="0.55" stopColor="#080d1d" />
        <stop offset="1" stopColor="#100d23" />
      </linearGradient>
      <linearGradient id="learning-path" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#7dd3fc" stopOpacity="0.2" />
        <stop offset="0.48" stopColor="#67e8f9" stopOpacity="0.95" />
        <stop offset="1" stopColor="#c4b5fd" stopOpacity="0.8" />
      </linearGradient>
      <radialGradient id="learning-star-glow">
        <stop offset="0" stopColor="#ffffff" stopOpacity="0.95" />
        <stop offset="0.13" stopColor="#bae6fd" stopOpacity="0.75" />
        <stop offset="1" stopColor="#38bdf8" stopOpacity="0" />
      </radialGradient>
      <filter id="learning-glow" x="-100%" y="-100%" width="300%" height="300%">
        <feGaussianBlur stdDeviation="7" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
      <pattern id="learning-grid" width="32" height="32" patternUnits="userSpaceOnUse">
        <path d="M32 0H0V32" fill="none" stroke="#93c5fd" strokeOpacity="0.08" strokeWidth="1" />
      </pattern>
      <clipPath id="observation-window">
        <rect x="42" y="126" width="232" height="235" rx="20" />
      </clipPath>
    </defs>

    <rect x="8" y="8" width="884" height="504" rx="30" fill="url(#learning-sky)" />
    <path d="M8 168C196 102 321 115 454 193s257 74 438-4v323H8Z" fill="#122241" fillOpacity="0.25" />
    <circle cx="670" cy="115" r="178" fill="#4338ca" fillOpacity="0.1" />
    <rect x="8" y="8" width="884" height="504" rx="30" fill="url(#learning-grid)" />
    <rect x="8.5" y="8.5" width="883" height="503" rx="29.5" fill="none" stroke="#9ab8e8" strokeOpacity="0.18" />

    <g fill="#dbeafe">
      <circle cx="313" cy="95" r="1.4" opacity="0.7" />
      <circle cx="366" cy="137" r="1" opacity="0.45" />
      <circle cx="599" cy="75" r="1.5" opacity="0.55" />
      <circle cx="842" cy="152" r="1" opacity="0.5" />
      <circle cx="556" cy="422" r="1.2" opacity="0.4" />
      <circle cx="325" cy="405" r="1" opacity="0.55" />
      <circle cx="798" cy="389" r="1.6" opacity="0.5" />
      <circle cx="54" cy="406" r="1" opacity="0.5" />
      <circle cx="470" cy="82" r="1" opacity="0.5" />
    </g>

    <text x="42" y="72" fill="#7dd3fc" fontFamily="ui-monospace, monospace" fontSize="11" letterSpacing="2.2">
      01 / LOOK CLOSELY
    </text>
    <text x="345" y="72" fill="#a5f3fc" fontFamily="ui-monospace, monospace" fontSize="11" letterSpacing="2.2">
      02 / SHARE &amp; REVIEW
    </text>
    <text x="664" y="72" fill="#c4b5fd" fontFamily="ui-monospace, monospace" fontSize="11" letterSpacing="2.2">
      03 / TEACH THE MODEL
    </text>

    <g clipPath="url(#observation-window)">
      <rect x="42" y="126" width="232" height="235" fill="#07101e" />
      <rect x="42" y="126" width="232" height="235" fill="url(#learning-grid)" />
      <path d="M52 306c37-47 54-45 88-13s63 20 119-51" fill="none" stroke="#38bdf8" strokeOpacity="0.14" strokeWidth="28" />
      <circle cx="119" cy="214" r="40" fill="url(#learning-star-glow)" />
      <circle cx="119" cy="214" r="4.5" fill="#fff" filter="url(#learning-glow)" />
      <circle cx="183" cy="269" r="30" fill="url(#learning-star-glow)" opacity="0.7" />
      <circle cx="183" cy="269" r="3.5" fill="#dbeafe" />
      <path d="M119 214 183 269" stroke="#7dd3fc" strokeOpacity="0.7" strokeDasharray="3 6" />
      <path d="m171 268 12 1-1-12" fill="none" stroke="#7dd3fc" strokeWidth="1.5" />
      <g fill="#dbeafe">
        <circle cx="73" cy="164" r="1.4" opacity="0.8" />
        <circle cx="221" cy="165" r="1" opacity="0.6" />
        <circle cx="249" cy="319" r="1.4" opacity="0.6" />
        <circle cx="88" cy="315" r="1" opacity="0.6" />
        <circle cx="224" cy="225" r="1" opacity="0.7" />
      </g>
    </g>
    <rect x="42.5" y="126.5" width="231" height="234" rx="19.5" fill="none" stroke="#93c5fd" strokeOpacity="0.35" />
    <text x="56" y="388" fill="#fff" fontFamily="ui-sans-serif, sans-serif" fontSize="16" fontWeight="600">
      A pattern worth a second look
    </text>
    <text x="56" y="410" fill="#94a3b8" fontFamily="ui-sans-serif, sans-serif" fontSize="12">
      One observer spots a change in the sky.
    </text>

    <path d="M280 248C324 248 330 192 374 192s44 112 89 112 46-88 91-88 44 32 77 32" fill="none" stroke="url(#learning-path)" strokeWidth="2" />
    <path d="M280 248C324 248 330 192 374 192s44 112 89 112 46-88 91-88 44 32 77 32" fill="none" stroke="url(#learning-path)" strokeWidth="7" strokeOpacity="0.13" filter="url(#learning-glow)" />
    <circle cx="280" cy="248" r="4" fill="#7dd3fc" />
    <circle cx="451" cy="304" r="4" fill="#a5f3fc" />
    <circle cx="631" cy="248" r="4" fill="#c4b5fd" />

    <g>
      <circle cx="451" cy="224" r="80" fill="#0d1a2e" fillOpacity="0.82" stroke="#67e8f9" strokeOpacity="0.42" />
      <circle cx="451" cy="224" r="64" fill="none" stroke="#67e8f9" strokeOpacity="0.14" strokeDasharray="2 7" />
      <circle cx="418" cy="193" r="15" fill="#18395a" stroke="#7dd3fc" strokeOpacity="0.65" />
      <circle cx="483" cy="193" r="15" fill="#29234e" stroke="#c4b5fd" strokeOpacity="0.65" />
      <path d="M393 246c2-19 13-28 25-28s23 9 25 28" fill="#16466a" fillOpacity="0.86" />
      <path d="M459 246c2-19 13-28 25-28s23 9 25 28" fill="#393064" fillOpacity="0.86" />
      <path d="M408 191c0-6 4-10 10-10s10 4 10 10" fill="none" stroke="#bae6fd" strokeOpacity="0.75" />
      <path d="M473 191c0-6 4-10 10-10s10 4 10 10" fill="none" stroke="#ddd6fe" strokeOpacity="0.8" />
      <path d="M416 267h70a9 9 0 0 1 9 9v13a9 9 0 0 1-9 9h-30l-13 10v-10h-27a9 9 0 0 1-9-9v-13a9 9 0 0 1 9-9Z" fill="#0b1426" stroke="#67e8f9" strokeOpacity="0.55" />
      <path d="M427 280h45M427 288h29" stroke="#cbd5e1" strokeOpacity="0.65" strokeWidth="2" strokeLinecap="round" />
      <circle cx="510" cy="164" r="12" fill="#0e2a2d" stroke="#6ee7b7" strokeOpacity="0.8" />
      <path d="m505 164 3.5 3.5 6.5-7" fill="none" stroke="#a7f3d0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </g>
    <text x="364" y="388" fill="#fff" fontFamily="ui-sans-serif, sans-serif" fontSize="16" fontWeight="600">
      People check what it might mean
    </text>
    <text x="364" y="410" fill="#94a3b8" fontFamily="ui-sans-serif, sans-serif" fontSize="12">
      Shared notes are reviewed before they teach.
    </text>

    <g stroke="#9f8df5" strokeOpacity="0.35" strokeWidth="1.2">
      <path d="m670 190 42-42m-42 42 42 5m-42-5 42 51m-42-51 42 99m0-99 52-51m-52 51 52 5m-52-5 52 51m-52-51 52 99m-52-99 51-72m-51 72 51 0m-51 0 51 72" />
    </g>
    <g fill="#171336" stroke="#c4b5fd" strokeWidth="1.5">
      <circle cx="670" cy="190" r="9" fill="#c4b5fd" />
      <circle cx="712" cy="148" r="7" />
      <circle cx="712" cy="195" r="7" />
      <circle cx="712" cy="241" r="7" />
      <circle cx="712" cy="289" r="7" />
      <circle cx="764" cy="97" r="7" />
      <circle cx="764" cy="200" r="7" />
      <circle cx="764" cy="272" r="7" />
      <circle cx="815" cy="128" r="7" />
      <circle cx="815" cy="200" r="7" />
      <circle cx="815" cy="272" r="7" />
    </g>
    <path d="M690 320c20-27 33-27 51 0s34 27 51-4 29-45 49-34" fill="none" stroke="#67e8f9" strokeOpacity="0.8" strokeWidth="2" />
    <path d="M691 327h151" stroke="#a5b4fc" strokeOpacity="0.23" />
    <text x="664" y="388" fill="#fff" fontFamily="ui-sans-serif, sans-serif" fontSize="16" fontWeight="600">
      The model learns from examples
    </text>
    <text x="664" y="410" fill="#94a3b8" fontFamily="ui-sans-serif, sans-serif" fontSize="12">
      Better examples help it spot patterns next time.
    </text>

    <path d="M42 450h816" stroke="#cbd5e1" strokeOpacity="0.14" />
    <circle cx="48" cy="480" r="3" fill="#67e8f9" />
    <text x="60" y="484" fill="#cbd5e1" fontFamily="ui-sans-serif, sans-serif" fontSize="12">
      A human-led process: findings are reviewed before training.
    </text>
    <text x="858" y="484" textAnchor="end" fill="#64748b" fontFamily="ui-monospace, monospace" fontSize="10" letterSpacing="1.4">
      COMMUNITY SCIENCE
    </text>
  </svg>
);

export const CommunityLearningSection: React.FC<CommunityLearningSectionProps> = ({
  onOpenDiscussions,
  onOpenAiStudio,
}) => (
  <section
    id="community-ai"
    aria-labelledby="community-ai-heading"
    className="relative isolate overflow-hidden border-y border-sky-200/10 bg-[#050812]/90 text-white"
  >
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div className="absolute -right-40 top-0 h-[520px] w-[520px] rounded-full bg-blue-500/10 blur-[120px]" />
      <div className="absolute -left-52 bottom-0 h-[420px] w-[420px] rounded-full bg-violet-500/[0.08] blur-[110px]" />
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-sky-300/35 to-transparent" />
    </div>

    <div className="mx-auto grid w-full max-w-[1600px] items-center gap-12 px-6 py-20 sm:px-10 sm:py-24 lg:grid-cols-[0.78fr_1.22fr] lg:gap-10 lg:px-16 lg:py-28 xl:px-20">
      <div className="relative z-10 max-w-2xl">
        <div className="mb-6 flex items-center gap-3">
          <span className="h-px w-10 bg-sky-300/80" />
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-200">
            A community-built view of the sky
          </span>
        </div>
        <h2
          id="community-ai-heading"
          className="max-w-xl text-4xl font-semibold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-[3.8rem]"
        >
          Your discoveries help teach Spectra’s AI.
        </h2>
        <p className="mt-7 max-w-xl text-base leading-7 text-slate-300 sm:text-lg sm:leading-8">
          A faint point of light changes between sky scans. You notice it, share what you see, and
          other observers help check the finding. Once reviewed, selected observations become
          examples that train Spectra’s AI to recognize patterns across the sky.
        </p>
        <p className="mt-4 max-w-xl text-sm leading-6 text-slate-400 sm:text-base">
          The model does not replace the people doing the science. It learns from their careful
          observations—and gives the next explorer a better place to start.
        </p>

        <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-4">
          <button
            type="button"
            onClick={onOpenDiscussions}
            className="group inline-flex min-h-12 items-center gap-3 rounded-full bg-sky-300 px-6 py-3 text-sm font-semibold text-slate-950 shadow-[0_0_36px_rgba(56,189,248,0.18)] transition duration-200 hover:bg-white hover:shadow-[0_0_44px_rgba(56,189,248,0.3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
          >
            See what people are finding
            <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">→</span>
          </button>
          {onOpenAiStudio && (
            <button
              type="button"
              onClick={onOpenAiStudio}
              className="group inline-flex min-h-11 items-center gap-2 text-sm font-medium text-slate-300 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-200"
            >
              Visit Spectra AI Studio
              <span aria-hidden="true" className="text-sky-300 transition-transform group-hover:translate-x-1">↗</span>
            </button>
          )}
        </div>
      </div>

      <div className="relative -mx-3 sm:mx-0">
        <div aria-hidden="true" className="absolute inset-8 rounded-full bg-sky-400/[0.07] blur-3xl" />
        <div className="hidden md:block">
          <SkyLearningIllustration />
        </div>
        <ol aria-label="How community observations help teach Spectra AI" className="relative mx-4 space-y-0 py-2 md:hidden">
          <li className="relative border-l border-sky-300/35 pb-7 pl-8">
            <span aria-hidden="true" className="absolute -left-[7px] top-1 h-3.5 w-3.5 rounded-full border border-sky-200 bg-sky-400 shadow-[0_0_18px_rgba(125,211,252,0.7)]" />
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-sky-200">01 · Notice</p>
            <p className="mt-1 text-sm leading-6 text-slate-200">You spot a change in the sky and share what you see.</p>
          </li>
          <li className="relative border-l border-sky-300/35 pb-7 pl-8">
            <span aria-hidden="true" className="absolute -left-[7px] top-1 h-3.5 w-3.5 rounded-full border border-cyan-100 bg-cyan-300 shadow-[0_0_18px_rgba(103,232,249,0.6)]" />
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-cyan-100">02 · Review</p>
            <p className="mt-1 text-sm leading-6 text-slate-200">Other observers add context. Findings are checked before they are used.</p>
          </li>
          <li className="relative pl-8">
            <span aria-hidden="true" className="absolute -left-[7px] top-1 h-3.5 w-3.5 rounded-full border border-violet-100 bg-violet-300 shadow-[0_0_18px_rgba(196,181,253,0.6)]" />
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-violet-200">03 · Learn</p>
            <p className="mt-1 text-sm leading-6 text-slate-200">Reviewed examples help Spectra AI recognize patterns in future observations.</p>
          </li>
        </ol>
      </div>
    </div>
  </section>
);
