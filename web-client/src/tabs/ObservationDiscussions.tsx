import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTelemetryStore } from '../store/useTelemetryStore';
import { useSpectraUrlState } from '../hooks/useSpectraUrlState';
import { useRealtimeDiscussions } from '../hooks/useRealtimeDiscussions';
import {
  MANDATORY_BENCHMARKS,
  SEARCHABLE_SKY_CATALOG,
} from '../components/GlobalCommandHeader';
import {
  findMatchingSection,
  useInstalledSectionState,
  type InstalledSection,
} from '../lib/installedSections';
import type { TensorHeader, TensorWorkerResponse } from '../workers/tensorWorker';
import { Badge, Button, Input } from '../components/ui';

/**
 * Spectra Tab 5: Observation Discussions & External Archive Cross-Match (<ObservationDiscussions />)
 * Specification Anchor: SPECIFICATION.md §3.3, §6.3.5; DESIGN.md
 * Role: E4 (role:E4-frontend)
 */

export interface DiscussionReply {
  id: string;
  authorHandle: string;
  isModerator: boolean;
  timestampIso: string;
  body: string;
}

export interface DiscussionThread {
  id: string;
  title: string;
  authorHandle: string;
  isModerator: boolean;
  timestampIso: string;
  classification: string;
  confidencePct: number;
  ra: number;
  dec: number;
  fovArcsec: number;
  renderMode: 'blink' | 'difference' | 'coadd';
  targetName: string;
  body: string;
  upvotes: number;
  replies: DiscussionReply[];
  hashtags?: string[];
  classVotes?: Partial<Record<ClassVoteKey, number>>;
}

type ClassVoteKey = 'V_mover' | 'V_var' | 'V_ice' | 'V_artifact';

interface ClassificationShortcut {
  id: string;
  label: string;
  classification: string;
  hashtag: string;
  voteKey: ClassVoteKey;
  channel: string;
}

const CLASSIFICATION_CATEGORIES = [
  { id: 'moving_brown_dwarf', label: 'High-PM Substellar / Brown Dwarf' },
  { id: 'variable_star', label: 'Flashing Variable' },
  { id: 'circumstellar_disk', label: 'Circumstellar Disk / Dipper Occultation' },
  { id: 'mira_agb_pulsator', label: 'AGB / Mira Long-Period Variable' },
  { id: 'interstellar_ice', label: 'Molecular Cloud 3.0–4.67 µm Ice Absorption' },
  { id: 'high_z_emission', label: 'Extragalactic Hα / [OIII] Line Emitter' },
  { id: 'solar_system_mover', label: 'Solar System Asteroid / NEOWISE Mover' },
  { id: 'optical_blend_artifact', label: 'Optical Blend / Artifact' },
  { id: 'instrumental_flag', label: 'Detector Persistence / Cosmic Ray Artifact' },
];

const CLASSIFICATION_SHORTCUTS: ClassificationShortcut[] = [
  {
    id: 'mover',
    label: '[+ Dipole/Mover]',
    classification: 'moving_brown_dwarf',
    hashtag: '#mover',
    voteKey: 'V_mover',
    channel: 'movers',
  },
  {
    id: 'variable',
    label: '[+ Flashing Variable]',
    classification: 'variable_star',
    hashtag: '#variable',
    voteKey: 'V_var',
    channel: 'discoveries',
  },
  {
    id: 'ice_source',
    label: '[+ Interstellar Ice]',
    classification: 'interstellar_ice',
    hashtag: '#ice_source',
    voteKey: 'V_ice',
    channel: 'ices',
  },
  {
    id: 'blend_artifact',
    label: '[+ Optical Blend/Artifact]',
    classification: 'optical_blend_artifact',
    hashtag: '#blend_artifact',
    voteKey: 'V_artifact',
    channel: 'artifacts',
  },
];

const AVATAR_TONES = [
  'border-sky-400/50 bg-sky-500/20 text-sky-200',
  'border-amber-400/50 bg-amber-500/20 text-amber-200',
  'border-emerald-400/50 bg-emerald-500/20 text-emerald-200',
  'border-violet-400/50 bg-violet-500/20 text-violet-200',
  'border-rose-400/50 bg-rose-500/20 text-rose-200',
  'border-cyan-400/50 bg-cyan-500/20 text-cyan-200',
];

function avatarToneForHandle(handle: string): string {
  let hash = 0;
  for (let i = 0; i < handle.length; i += 1) {
    hash = (hash * 31 + handle.charCodeAt(i)) | 0;
  }
  return AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];
}

function getAvatarInitials(handle: string): string {
  const cleaned = handle.trim();
  if (!cleaned) return 'OB';
  if (/^obs[-_]/i.test(cleaned)) {
    return cleaned.slice(4, 6).toUpperCase() || 'OB';
  }
  const parts = cleaned.split(/[-_\s]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return cleaned.replace(/[^a-z0-9]/gi, '').slice(0, 2).toUpperCase() || 'OB';
}

const HeartIcon: React.FC<{ filled: boolean; className?: string }> = ({
  filled,
  className = 'h-4 w-4',
}) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill={filled ? 'currentColor' : 'none'}
    stroke="currentColor"
    strokeWidth={1.9}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M19.5 12.572l-7.5 7.428l-7.5 -7.428a5 5 0 1 1 7.5 -6.566a5 5 0 1 1 7.5 6.572" />
  </svg>
);

function formatRelativeTime(iso: string): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return iso.slice(0, 10);
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return 'Yesterday';
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

interface DiscoveryStarter {
  id: string;
  label: string;
  title: string;
  body: string;
  shortcutId: string;
}

const DISCOVERY_STARTERS: DiscoveryStarter[] = [
  {
    id: 'starter-mover',
    label: 'Spotted a mover',
    title: 'Possible moving object across epochs',
    body: 'I noticed a point source shifting position between passes here — can anyone confirm if it shows a clean dipole in difference mode?',
    shortcutId: 'mover',
  },
  {
    id: 'starter-variable',
    label: 'Star dimmed or flared',
    title: 'Brightness change between SPHEREx passes',
    body: 'This star looks noticeably brighter or dimmer compared to the baseline pass. Curious if others see the same flux jump in D1–D5.',
    shortcutId: 'variable',
  },
  {
    id: 'starter-ice',
    label: 'Unusual ice / spectrum',
    title: 'Interesting absorption dip in 3–4.7 µm',
    body: 'Seeing a strong absorption feature in the near-infrared spectrum here — could be water or CO₂ ice along the line of sight.',
    shortcutId: 'ice_source',
  },
  {
    id: 'starter-eyes',
    label: 'Second pair of eyes',
    title: 'Looking for a quick second opinion on this field',
    body: 'Not sure if this feature is a real astrophysical source or a detector artifact/blend. Would love another explorer to take a look!',
    shortcutId: 'blend_artifact',
  },
];

// Web Crypto API identity generator (satisfies DESIGN.md §6)
function ensureZeroAuthIdentity(): { observerId: string; observerKey: string; handle: string } {
  let obsId = localStorage.getItem('spx_observer_id');
  let obsKey = localStorage.getItem('spx_observer_key');

  if (!obsId && typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    obsId = crypto.randomUUID();
    localStorage.setItem('spx_observer_id', obsId);
  } else if (!obsId) {
    obsId = '00000000-0000-4000-8000-000000007f3a';
    localStorage.setItem('spx_observer_id', obsId);
  }

  if (!obsKey && typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    obsKey = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem('spx_observer_key', obsKey);
  } else if (!obsKey) {
    obsKey = 'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90';
    localStorage.setItem('spx_observer_key', obsKey);
  }

  const shortSuffix = obsId.replace(/-/g, '').slice(0, 4).toUpperCase();
  return {
    observerId: obsId,
    observerKey: obsKey,
    handle: `Obs-${shortSuffix}`,
  };
}

const BENCHMARK_TENSOR_URLS: Record<string, string> = {
  barnard: '/benchmarks/barnard.f32',
  wise0855: '/benchmarks/wise0855.f32',
  eps_indi_b: '/benchmarks/eps_indi_b.f32',
  rw_aur: '/benchmarks/rw_aur.f32',
  r_dra: '/benchmarks/r_dra.f32',
};

const BAND_SHORT_NAMES = ['D1', 'D2', 'D3', 'D4', 'D5', 'D6'];

interface DecodedStampTensor {
  epochs: number;
  bands: number;
  width: number;
  height: number;
  fluxData: Float32Array[][];
  varData: Float32Array[][];
  nExpData: Uint16Array[][];
  wcs?: { crval: [number, number]; cdelt: [number, number]; crpix: [number, number] };
  sourceBadge: string;
}

const MAX_STAMP_TENSORS = 16;
const STAMP_TENSOR_LRU = new Map<string, DecodedStampTensor>();
const STAMP_INFLIGHT = new Map<string, Promise<DecodedStampTensor | null>>();

function decodeStampWithWorker(buffer: ArrayBuffer): Promise<TensorWorkerResponse> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('../workers/tensorWorker.ts', import.meta.url), {
      type: 'module',
    });
    worker.onmessage = (event: MessageEvent<TensorWorkerResponse>) => {
      worker.terminate();
      if (event.data.success) resolve(event.data);
      else reject(new Error(event.data.error || 'Unable to decode binary tensor.'));
    };
    worker.onerror = (event) => {
      worker.terminate();
      reject(new Error(event.message || 'Tensor decoder worker failed.'));
    };
    worker.postMessage({ buffer }, [buffer]);
  });
}

async function fetchBinaryTensorResponse(url: string): Promise<Response | null> {
  try {
    const response = await fetch(url);
    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    if (response.ok && !contentType.includes('text/html')) {
      return response;
    }
  } catch {
    // Ignore transient fetch failures so fallback candidates can run
  }
  return null;
}

async function fetchAndDecodeStampTensor(
  cacheKey: string,
  url: string,
  fallbackUrl?: string
): Promise<DecodedStampTensor | null> {
  const hit = STAMP_TENSOR_LRU.get(cacheKey);
  if (hit) {
    STAMP_TENSOR_LRU.delete(cacheKey);
    STAMP_TENSOR_LRU.set(cacheKey, hit);
    return hit;
  }
  const existingFlight = STAMP_INFLIGHT.get(cacheKey);
  if (existingFlight) return existingFlight;

  const flight = (async () => {
    try {
      let response = await fetchBinaryTensorResponse(url);
      if (!response) {
        const secMatch = url.match(/^\/api\/sections\/([^/?]+)\/tensor/);
        if (secMatch) {
          response = await fetchBinaryTensorResponse(`/benchmarks/${secMatch[1]}.f32`);
        }
      }
      if (!response && fallbackUrl) {
        response = await fetchBinaryTensorResponse(fallbackUrl);
      }
      if (!response) return null;
      const buf = await response.arrayBuffer();
      const decoded = await decodeStampWithWorker(buf);
      const hdr: TensorHeader = decoded.header;
      const [epochs, bands, height, width] = hdr.shape;
      const planePixels = height * width;
      const totalPixels = decoded.totalPixels;
      const payload = decoded.payloadBuffer;
      const allFlux = new Float32Array(payload, 0, totalPixels);
      const allVar = new Float32Array(payload, totalPixels * 4, totalPixels);
      const allNExp = new Uint16Array(payload, totalPixels * 12, totalPixels);

      const fluxData: Float32Array[][] = [];
      const varData: Float32Array[][] = [];
      const nExpData: Uint16Array[][] = [];
      for (let e = 0; e < epochs; e++) {
        fluxData[e] = [];
        varData[e] = [];
        nExpData[e] = [];
        for (let b = 0; b < bands; b++) {
          const offset = (e * bands + b) * planePixels;
          fluxData[e][b] = allFlux.subarray(offset, offset + planePixels);
          varData[e][b] = allVar.subarray(offset, offset + planePixels);
          nExpData[e][b] = allNExp.subarray(offset, offset + planePixels);
        }
      }

      const parsed: DecodedStampTensor = {
        epochs,
        bands,
        width,
        height,
        fluxData,
        varData,
        nExpData,
        wcs:
          Array.isArray(hdr.crval) && Array.isArray(hdr.cdelt)
            ? {
                crval: hdr.crval,
                cdelt: hdr.cdelt,
                crpix: Array.isArray(hdr.crpix)
                  ? hdr.crpix
                  : [(width + 1) / 2, (height + 1) / 2],
              }
            : undefined,
        sourceBadge: hdr.source_badge || '[SPHEREx Cutout]',
      };

      STAMP_TENSOR_LRU.set(cacheKey, parsed);
      while (STAMP_TENSOR_LRU.size > MAX_STAMP_TENSORS) {
        const oldestKey = STAMP_TENSOR_LRU.keys().next().value;
        if (oldestKey === undefined) break;
        STAMP_TENSOR_LRU.delete(oldestKey);
      }
      return parsed;
    } catch {
      return null;
    } finally {
      STAMP_INFLIGHT.delete(cacheKey);
    }
  })();

  STAMP_INFLIGHT.set(cacheKey, flight);
  return flight;
}

function resolveThreadTargetMeta(t: DiscussionThread): {
  targetLabel: string;
  benchmarkId: string | null;
} {
  const rawTarget = (t.targetName ?? '').trim();
  const hasExplicitTarget = rawTarget.length > 0 && rawTarget !== 'Selected Field';
  const haystack = `${rawTarget} ${t.title} ${(t.hashtags ?? []).join(' ')}`.toLowerCase();
  const cosDec = Math.max(0.05, Math.cos((t.dec * Math.PI) / 180));

  const matched = SEARCHABLE_SKY_CATALOG.find((item) => {
    const dRa = ((item.ra - t.ra + 540) % 360) - 180;
    if (Math.hypot(dRa * cosDec, item.dec - t.dec) <= 0.35) return true;
    const wiseMatch = item.id === 'wise0855' && haystack.includes('wise 0855');
    return (
      haystack.includes(item.name.toLowerCase()) ||
      haystack.includes(item.id.toLowerCase()) ||
      wiseMatch
    );
  });

  if (matched) {
    const isBench = MANDATORY_BENCHMARKS.some((b) => b.id === matched.id);
    return {
      targetLabel: hasExplicitTarget ? rawTarget : matched.name,
      benchmarkId: isBench ? matched.id : null,
    };
  }

  const isSplicesThread =
    Math.hypot(t.ra - 272.5, t.dec - -18.0333) <= 0.35 || haystack.includes('splices');
  if (isSplicesThread) {
    return {
      targetLabel: hasExplicitTarget ? rawTarget : 'SPLICES J1810-1802',
      benchmarkId: null,
    };
  }

  return {
    targetLabel: hasExplicitTarget
      ? rawTarget
      : `J2000 ${t.ra.toFixed(4)}°, ${t.dec >= 0 ? '+' : ''}${t.dec.toFixed(4)}°`,
    benchmarkId: null,
  };
}

function asinhStretchScalar(norm: number, a = 0.08): number {
  const safeA = Math.max(a, 1e-6);
  return Math.asinh(norm / safeA) / Math.asinh(1 / safeA);
}

const VIRIDIS_STOPS: Array<[number, number, number]> = [
  [12, 16, 36],
  [59, 82, 139],
  [33, 145, 140],
  [94, 201, 98],
  [253, 231, 37],
];

function sampleViridisRgb(t: number): [number, number, number] {
  const clamped = Math.max(0, Math.min(1, t));
  const scaled = clamped * (VIRIDIS_STOPS.length - 1);
  const idx = Math.min(VIRIDIS_STOPS.length - 2, Math.floor(scaled));
  const frac = scaled - idx;
  const c0 = VIRIDIS_STOPS[idx];
  const c1 = VIRIDIS_STOPS[idx + 1];
  return [
    Math.round(c0[0] + (c1[0] - c0[0]) * frac),
    Math.round(c0[1] + (c1[1] - c0[1]) * frac),
    Math.round(c0[2] + (c1[2] - c0[2]) * frac),
  ];
}

function sampleDiffRgb(signedNorm: number): [number, number, number] {
  const clamped = Math.max(-1, Math.min(1, signedNorm));
  if (clamped >= 0) {
    // Positive flux change -> mid-charcoal to warm amber-gold
    return [
      Math.round(18 + 232 * clamped),
      Math.round(22 + 166 * clamped),
      Math.round(32 + 20 * clamped),
    ];
  }
  // Negative flux change -> mid-charcoal to bright cyan-blue
  const neg = -clamped;
  return [
    Math.round(18 + 38 * neg),
    Math.round(22 + 168 * neg),
    Math.round(32 + 218 * neg),
  ];
}

function bandCoverageCount(
  flux: Float32Array | undefined,
  nExp: Uint16Array | undefined
): number {
  if (!flux || !nExp) return 0;
  let count = 0;
  for (let i = 0; i < flux.length; i++) {
    if (nExp[i] > 0 && Number.isFinite(flux[i])) count += 1;
  }
  return count;
}

function computeQuantileBounds(
  values: Float32Array,
  validMask?: Uint8Array
): { low: number; high: number; maxFinite: number } {
  const samples: number[] = [];
  for (let i = 0; i < values.length; i++) {
    if (validMask && !validMask[i]) continue;
    const v = values[i];
    if (Number.isFinite(v)) samples.push(v);
  }
  if (samples.length === 0) return { low: 0, high: 1, maxFinite: 0 };
  samples.sort((a, b) => a - b);
  const lo = samples[Math.floor(samples.length * 0.03)];
  const hi = samples[Math.min(samples.length - 1, Math.floor(samples.length * 0.992))];
  const maxFinite = samples[samples.length - 1];
  return { low: lo, high: hi > lo ? hi : lo + 1, maxFinite };
}

function computeBandCoadd(
  tensor: DecodedStampTensor,
  bandIndex: number
): { flux: Float32Array; valid: Uint8Array; validCount: number } {
  const total = tensor.width * tensor.height;
  const sumWFlux = new Float64Array(total);
  const sumW = new Float64Array(total);
  const outFlux = new Float32Array(total);
  const valid = new Uint8Array(total);

  for (let e = 0; e < tensor.epochs; e++) {
    const fPlane = tensor.fluxData[e]?.[bandIndex];
    const vPlane = tensor.varData[e]?.[bandIndex];
    const nPlane = tensor.nExpData[e]?.[bandIndex];
    if (!fPlane || !nPlane) continue;
    for (let i = 0; i < total; i++) {
      const f = fPlane[i];
      if (nPlane[i] === 0 || !Number.isFinite(f)) continue;
      const v = vPlane?.[i] ?? 1;
      const w = Number.isFinite(v) && v > 0 ? 1 / Math.max(v, 1e-8) : 1;
      sumWFlux[i] += f * w;
      sumW[i] += w;
    }
  }

  let validCount = 0;
  for (let i = 0; i < total; i++) {
    if (sumW[i] > 0) {
      outFlux[i] = sumWFlux[i] / sumW[i];
      valid[i] = 1;
      validCount += 1;
    } else {
      outFlux[i] = Number.NaN;
    }
  }
  return { flux: outFlux, valid, validCount };
}

function skyToStampPixel(
  raDeg: number,
  decDeg: number,
  wcs: DecodedStampTensor['wcs'],
  width: number,
  height: number,
  flipY: boolean
): { x: number; y: number } {
  const fallback = { x: width * 0.5, y: height * 0.5 };
  if (!wcs) return fallback;
  const toRad = Math.PI / 180;
  const ra0 = wcs.crval[0] * toRad;
  const dec0 = wcs.crval[1] * toRad;
  const ra1 = raDeg * toRad;
  const dec1 = decDeg * toRad;
  const dra = ra1 - ra0;
  const sinD0 = Math.sin(dec0);
  const cosD0 = Math.cos(dec0);
  const sinD1 = Math.sin(dec1);
  const cosD1 = Math.cos(dec1);
  const cosDra = Math.cos(dra);
  const denom = sinD0 * sinD1 + cosD0 * cosD1 * cosDra;
  if (denom <= 0) return fallback;
  const xiDeg = (cosD1 * Math.sin(dra)) / denom / toRad;
  const etaDeg = (cosD0 * sinD1 - sinD0 * cosD1 * cosDra) / denom / toRad;
  const pxX = wcs.crpix[0] - 0.5 + xiDeg / wcs.cdelt[0];
  const rawPy = wcs.crpix[1] - 0.5 + etaDeg / wcs.cdelt[1];
  const pxY = flipY ? height - rawPy : rawPy;
  if (pxX < 0 || pxX > width || pxY < 0 || pxY > height) return fallback;
  return { x: pxX, y: pxY };
}

interface StampRenderMetrics {
  modeSummary: string;
  peakFluxLabel: string;
  gridLabel: string;
  hasDiffPair: boolean;
  epochCount: number;
}

function selectStampPlan(
  tensor: DecodedStampTensor,
  preferredBandOrder: number[]
): {
  primaryBand: number;
  coveredEpochs: number[];
  diffBand: number | null;
  diffEp0: number;
  diffEpN: number;
} {
  let primaryBand = 0;
  let primaryEpochs: number[] = [];
  let diffBand: number | null = null;
  let diffEp0 = 0;
  let diffEpN = 0;

  for (const b of preferredBandOrder) {
    if (b < 0 || b >= tensor.bands) continue;
    const cov: number[] = [];
    for (let e = 0; e < tensor.epochs; e++) {
      if (bandCoverageCount(tensor.fluxData[e]?.[b], tensor.nExpData[e]?.[b]) > 0) {
        cov.push(e);
      }
    }
    if (cov.length > 0 && primaryEpochs.length === 0) {
      primaryBand = b;
      primaryEpochs = cov;
    }
    if (cov.length >= 2 && diffBand === null) {
      diffBand = b;
      diffEp0 = cov[0];
      diffEpN = cov[cov.length - 1];
    }
  }

  return {
    primaryBand,
    coveredEpochs: primaryEpochs,
    diffBand,
    diffEp0,
    diffEpN,
  };
}

function renderTensorStampToCanvas(
  canvas: HTMLCanvasElement,
  tensor: DecodedStampTensor,
  thread: DiscussionThread,
  stampMode: 'blink' | 'difference' | 'coadd',
  blinkEpochSlot: 0 | 1,
  benchmarkId: string | null
): StampRenderMetrics {
  const { width, height } = tensor;
  const total = width * height;
  const flipY = (tensor.wcs?.cdelt?.[1] ?? 1) > 0;
  const isCold = benchmarkId === 'wise0855' || thread.classification === 'moving_brown_dwarf';
  const bandOrder = isCold ? [4, 5, 3, 2, 1, 0] : [1, 2, 4, 3, 5, 0];
  const plan = selectStampPlan(tensor, bandOrder);

  const imgData = new ImageData(width, height);
  const rgba = imgData.data;
  let modeSummary = '';
  let maxFlux = 0;

  if (stampMode === 'difference' && plan.diffBand !== null) {
    const f0 = tensor.fluxData[plan.diffEp0][plan.diffBand];
    const fN = tensor.fluxData[plan.diffEpN][plan.diffBand];
    const n0 = tensor.nExpData[plan.diffEp0][plan.diffBand];
    const nN = tensor.nExpData[plan.diffEpN][plan.diffBand];
    const absSamples: number[] = [];
    for (let i = 0; i < total; i++) {
      if (n0[i] > 0 && nN[i] > 0 && Number.isFinite(f0[i]) && Number.isFinite(fN[i])) {
        absSamples.push(Math.abs(fN[i] - f0[i]));
      }
    }
    absSamples.sort((a, b) => a - b);
    const diffScale =
      absSamples.length > 0
        ? Math.max(absSamples[Math.min(absSamples.length - 1, Math.floor(absSamples.length * 0.99))], 1e-4)
        : 1.0;

    for (let dispY = 0; dispY < height; dispY++) {
      const srcY = flipY ? height - 1 - dispY : dispY;
      for (let x = 0; x < width; x++) {
        const srcIdx = srcY * width + x;
        const outIdx = (dispY * width + x) * 4;
        if (
          n0[srcIdx] > 0 &&
          nN[srcIdx] > 0 &&
          Number.isFinite(f0[srcIdx]) &&
          Number.isFinite(fN[srcIdx])
        ) {
          const diff = fN[srcIdx] - f0[srcIdx];
          if (Math.abs(diff) > maxFlux) maxFlux = Math.abs(diff);
          const stretched = asinhStretchScalar(diff / diffScale, 0.12);
          const [r, g, b] = sampleDiffRgb(stretched);
          rgba[outIdx] = r;
          rgba[outIdx + 1] = g;
          rgba[outIdx + 2] = b;
          rgba[outIdx + 3] = 255;
        } else {
          rgba[outIdx] = 8;
          rgba[outIdx + 1] = 11;
          rgba[outIdx + 2] = 18;
          rgba[outIdx + 3] = 255;
        }
      }
    }
    modeSummary = `Diff ${BAND_SHORT_NAMES[plan.diffBand] ?? `B${plan.diffBand + 1}`} · P${plan.diffEpN + 1}−P${plan.diffEp0 + 1}`;
  } else if (stampMode === 'coadd') {
    const rBand = tensor.bands >= 5 ? computeBandCoadd(tensor, 4) : null;
    const gBand = tensor.bands >= 3 ? computeBandCoadd(tensor, 2) : null;
    const bBand = tensor.bands >= 1 ? computeBandCoadd(tensor, 0) : null;
    const rgbActiveCount =
      (rBand && rBand.validCount > 0 ? 1 : 0) +
      (gBand && gBand.validCount > 0 ? 1 : 0) +
      (bBand && bBand.validCount > 0 ? 1 : 0);

    if (rgbActiveCount >= 2 && rBand && gBand && bBand) {
      const rStats = computeQuantileBounds(rBand.flux, rBand.valid);
      const gStats = computeQuantileBounds(gBand.flux, gBand.valid);
      const bStats = computeQuantileBounds(bBand.flux, bBand.valid);
      maxFlux = Math.max(rStats.maxFinite, gStats.maxFinite, bStats.maxFinite);

      const channelVal = (
        band: { flux: Float32Array; valid: Uint8Array },
        stats: { low: number; high: number },
        idx: number
      ) => {
        if (!band.valid[idx] || !Number.isFinite(band.flux[idx])) return 0;
        const norm = Math.max(0, (band.flux[idx] - stats.low) / (stats.high - stats.low));
        return Math.round(Math.max(0, Math.min(1, asinhStretchScalar(norm, 0.08))) * 255);
      };

      for (let dispY = 0; dispY < height; dispY++) {
        const srcY = flipY ? height - 1 - dispY : dispY;
        for (let x = 0; x < width; x++) {
          const srcIdx = srcY * width + x;
          const outIdx = (dispY * width + x) * 4;
          const anyCovered = rBand.valid[srcIdx] || gBand.valid[srcIdx] || bBand.valid[srcIdx];
          if (!anyCovered) {
            rgba[outIdx] = 8;
            rgba[outIdx + 1] = 11;
            rgba[outIdx + 2] = 18;
            rgba[outIdx + 3] = 255;
            continue;
          }
          rgba[outIdx] = channelVal(rBand, rStats, srcIdx);
          rgba[outIdx + 1] = channelVal(gBand, gStats, srcIdx);
          rgba[outIdx + 2] = channelVal(bBand, bStats, srcIdx);
          rgba[outIdx + 3] = 255;
        }
      }
      modeSummary = `Coadd RGB (D5/D3/D1)`;
    } else {
      const single = computeBandCoadd(tensor, plan.primaryBand);
      const stats = computeQuantileBounds(single.flux, single.valid);
      maxFlux = stats.maxFinite;
      for (let dispY = 0; dispY < height; dispY++) {
        const srcY = flipY ? height - 1 - dispY : dispY;
        for (let x = 0; x < width; x++) {
          const srcIdx = srcY * width + x;
          const outIdx = (dispY * width + x) * 4;
          if (!single.valid[srcIdx] || !Number.isFinite(single.flux[srcIdx])) {
            rgba[outIdx] = 8;
            rgba[outIdx + 1] = 11;
            rgba[outIdx + 2] = 18;
            rgba[outIdx + 3] = 255;
            continue;
          }
          const norm = Math.max(0, (single.flux[srcIdx] - stats.low) / (stats.high - stats.low));
          const [r, g, b] = sampleViridisRgb(asinhStretchScalar(norm, 0.08));
          rgba[outIdx] = r;
          rgba[outIdx + 1] = g;
          rgba[outIdx + 2] = b;
          rgba[outIdx + 3] = 255;
        }
      }
      modeSummary = `Coadd ${BAND_SHORT_NAMES[plan.primaryBand] ?? `B${plan.primaryBand + 1}`}`;
    }
  } else {
    const epochs = plan.coveredEpochs.length > 0 ? plan.coveredEpochs : [0];
    const ep = blinkEpochSlot === 0 ? epochs[0] : epochs[epochs.length - 1];
    const flux = tensor.fluxData[ep]?.[plan.primaryBand];
    const nExp = tensor.nExpData[ep]?.[plan.primaryBand];
    if (flux && nExp) {
      const validMask = new Uint8Array(total);
      for (let i = 0; i < total; i++) {
        if (nExp[i] > 0 && Number.isFinite(flux[i])) validMask[i] = 1;
      }
      const stats = computeQuantileBounds(flux, validMask);
      maxFlux = stats.maxFinite;
      for (let dispY = 0; dispY < height; dispY++) {
        const srcY = flipY ? height - 1 - dispY : dispY;
        for (let x = 0; x < width; x++) {
          const srcIdx = srcY * width + x;
          const outIdx = (dispY * width + x) * 4;
          if (!validMask[srcIdx]) {
            rgba[outIdx] = 8;
            rgba[outIdx + 1] = 11;
            rgba[outIdx + 2] = 18;
            rgba[outIdx + 3] = 255;
            continue;
          }
          const norm = Math.max(0, (flux[srcIdx] - stats.low) / (stats.high - stats.low));
          const [r, g, b] = sampleViridisRgb(asinhStretchScalar(norm, 0.08));
          rgba[outIdx] = r;
          rgba[outIdx + 1] = g;
          rgba[outIdx + 2] = b;
          rgba[outIdx + 3] = 255;
        }
      }
    }
    modeSummary = `Blink ${BAND_SHORT_NAMES[plan.primaryBand] ?? `B${plan.primaryBand + 1}`} · P${ep + 1}/${tensor.epochs}`;
  }

  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const displayCssSize = canvas.clientWidth || 184;
  canvas.width = Math.round(displayCssSize * dpr);
  canvas.height = Math.round(displayCssSize * dpr);

  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const offscreen = document.createElement('canvas');
    offscreen.width = width;
    offscreen.height = height;
    const octx = offscreen.getContext('2d');
    if (octx) {
      octx.putImageData(imgData, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(offscreen, 0, 0, displayCssSize, displayCssSize);
    }

    // Center J2000 Crosshair Reticle
    const targetPt = skyToStampPixel(thread.ra, thread.dec, tensor.wcs, width, height, flipY);
    const rx = (targetPt.x / width) * displayCssSize;
    const ry = (targetPt.y / height) * displayCssSize;
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(rx - 10, ry);
    ctx.lineTo(rx - 4, ry);
    ctx.moveTo(rx + 4, ry);
    ctx.lineTo(rx + 10, ry);
    ctx.moveTo(rx, ry - 10);
    ctx.lineTo(rx, ry - 4);
    ctx.moveTo(rx, ry + 4);
    ctx.lineTo(rx, ry + 10);
    ctx.stroke();

    // North-Up / East-Left Compass Overlay (top-right)
    const cx0 = displayCssSize - 14;
    const cy0 = 24;
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.85)';
    ctx.fillStyle = 'rgba(248, 250, 252, 0.9)';
    ctx.font = '600 9px "IBM Plex Mono", ui-monospace, monospace';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(cx0, cy0);
    ctx.lineTo(cx0, cy0 - 11);
    ctx.moveTo(cx0, cy0);
    ctx.lineTo(cx0 - 11, cy0);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillText('N', cx0, cy0 - 13);
    ctx.textAlign = 'right';
    ctx.fillText('E', cx0 - 13, cy0 + 3);

    // Angular Scale Bar (bottom-left)
    const pixelScaleArcsec = Math.abs((tensor.wcs?.cdelt?.[1] ?? 6.2 / 3600) * 3600) || 6.2;
    const totalFovArcsec = width * pixelScaleArcsec;
    const barArcsec = totalFovArcsec >= 240 ? 60 : 30;
    const barPx = (barArcsec / totalFovArcsec) * displayCssSize;
    const bx = 8;
    const by = displayCssSize - 10;
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.9)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(bx, by - 3);
    ctx.lineTo(bx, by);
    ctx.lineTo(bx + barPx, by);
    ctx.lineTo(bx + barPx, by - 3);
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillText(`${barArcsec}"`, bx, by - 5);
    ctx.restore();
  }

  return {
    modeSummary,
    peakFluxLabel: `${maxFlux.toFixed(maxFlux >= 10 ? 1 : 2)} MJy/sr`,
    gridLabel: `${width}×${height} px · ${(Math.abs((tensor.wcs?.cdelt?.[1] ?? 6.2 / 3600) * 3600)).toFixed(1)}"/px`,
    hasDiffPair: plan.diffBand !== null,
    epochCount: tensor.epochs,
  };
}

function renderOfflineWcsGrid(canvas: HTMLCanvasElement, thread: DiscussionThread): void {
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const w = canvas.clientWidth || 620;
  const h = canvas.clientHeight || 176;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#060911';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.lineWidth = 1;
  for (let x = (w % 40) * 0.5; x < w; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = (h % 40) * 0.5; y < h; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  const cx = w * 0.5;
  const cy = h * 0.5;
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
  ctx.beginPath();
  ctx.arc(cx, cy, 18, 0, Math.PI * 2);
  ctx.moveTo(cx - 28, cy);
  ctx.lineTo(cx - 8, cy);
  ctx.moveTo(cx + 8, cy);
  ctx.lineTo(cx + 28, cy);
  ctx.moveTo(cx, cy - 28);
  ctx.lineTo(cx, cy - 8);
  ctx.moveTo(cx, cy + 8);
  ctx.lineTo(cx, cy + 28);
  ctx.stroke();

  ctx.fillStyle = 'rgba(148, 163, 184, 0.9)';
  ctx.font = '10px "IBM Plex Mono", ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(
    `J2000 ${thread.ra.toFixed(4)}°, ${thread.dec >= 0 ? '+' : ''}${thread.dec.toFixed(4)}° · FoV ${thread.fovArcsec}"`,
    cx,
    cy + 34
  );
  ctx.fillStyle = 'rgba(251, 191, 36, 0.9)';
  ctx.fillText('Offline — Install Sky Section to View Tensor', cx, cy + 50);
}

const SkyPatchPreview: React.FC<{
  thread: DiscussionThread;
  targetLabel: string;
  benchmarkId: string | null;
  installedSections: InstalledSection[];
  onInspectInComparator: () => void;
}> = ({ thread, targetLabel, benchmarkId, installedSections, onInspectInComparator }) => {
  const matchedSection = useMemo(
    () => findMatchingSection(installedSections, thread.ra, thread.dec, thread.fovArcsec),
    [installedSections, thread.dec, thread.fovArcsec, thread.ra]
  );

  const tensorSource = useMemo(() => {
    if (matchedSection) {
      return {
        cacheKey: `${matchedSection.section_id}:${matchedSection.updated_at || matchedSection.size_bytes}`,
        url: `/api/sections/${matchedSection.section_id}/tensor?v=${encodeURIComponent(
          String(matchedSection.updated_at || matchedSection.size_bytes)
        )}`,
        fallbackUrl:
          benchmarkId && BENCHMARK_TENSOR_URLS[benchmarkId]
            ? BENCHMARK_TENSOR_URLS[benchmarkId]
            : undefined,
      };
    }
    if (benchmarkId && BENCHMARK_TENSOR_URLS[benchmarkId]) {
      return {
        cacheKey: BENCHMARK_TENSOR_URLS[benchmarkId],
        url: BENCHMARK_TENSOR_URLS[benchmarkId],
      };
    }
    return null;
  }, [benchmarkId, matchedSection]);

  const [tensor, setTensor] = useState<DecodedStampTensor | null>(() =>
    tensorSource ? STAMP_TENSOR_LRU.get(tensorSource.cacheKey) ?? null : null
  );
  const [viewMode, setViewMode] = useState<'tensor' | 'survey'>(() =>
    tensorSource ? 'tensor' : 'survey'
  );
  const [stampMode, setStampMode] = useState<'blink' | 'difference' | 'coadd'>(
    thread.renderMode
  );
  const [blinkEpochSlot, setBlinkEpochSlot] = useState<0 | 1>(1);
  const [isHoverBlinking, setIsHoverBlinking] = useState(false);
  const [surveyStage, setSurveyStage] = useState<'2mass' | 'dss2' | 'offline'>('2mass');
  const [stampMetrics, setStampMetrics] = useState<StampRenderMetrics | null>(null);
  const [isNearViewport, setIsNearViewport] = useState<boolean>(() =>
    Boolean(tensorSource && STAMP_TENSOR_LRU.has(tensorSource.cacheKey))
  );

  const containerRef = useRef<HTMLDivElement>(null);
  const stampCanvasRef = useRef<HTMLCanvasElement>(null);
  const offlineCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (isNearViewport) return;
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setIsNearViewport(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsNearViewport(true);
          observer.disconnect();
        }
      },
      { rootMargin: '240px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [isNearViewport]);

  useEffect(() => {
    let cancelled = false;
    if (!tensorSource) {
      setTensor(null);
      setViewMode('survey');
      return;
    }
    const cached = STAMP_TENSOR_LRU.get(tensorSource.cacheKey);
    if (cached) {
      setTensor(cached);
      setViewMode('tensor');
      return;
    }
    if (!isNearViewport) {
      return;
    }
    void fetchAndDecodeStampTensor(
      tensorSource.cacheKey,
      tensorSource.url,
      tensorSource.fallbackUrl
    ).then((loaded) => {
      if (cancelled) return;
      if (loaded) {
        setTensor(loaded);
        setViewMode('tensor');
      } else {
        setTensor(null);
        setViewMode('survey');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isNearViewport, tensorSource]);

  useEffect(() => {
    if (!isHoverBlinking || stampMode !== 'blink' || viewMode !== 'tensor') return;
    const id = window.setInterval(() => {
      setBlinkEpochSlot((prev) => (prev === 0 ? 1 : 0));
    }, 900);
    return () => window.clearInterval(id);
  }, [isHoverBlinking, stampMode, viewMode]);

  useEffect(() => {
    if (viewMode !== 'tensor' || !tensor || !stampCanvasRef.current) return;
    const metrics = renderTensorStampToCanvas(
      stampCanvasRef.current,
      tensor,
      thread,
      stampMode,
      blinkEpochSlot,
      benchmarkId
    );
    setStampMetrics(metrics);
  }, [benchmarkId, blinkEpochSlot, stampMode, tensor, thread, viewMode]);

  useEffect(() => {
    if (viewMode !== 'survey' || surveyStage !== 'offline' || !offlineCanvasRef.current) return;
    renderOfflineWcsGrid(offlineCanvasRef.current, thread);
  }, [surveyStage, thread, viewMode]);

  const fovDeg = Math.max(0.04, (thread.fovArcsec || 180) / 3600).toFixed(4);
  const hipsSurvey = surveyStage === 'dss2' ? 'CDS%2FP%2FDSS2%2Fcolor' : 'CDS%2FP%2F2MASS%2Fcolor';
  const cutoutUrl = `https://alasky.cds.unistra.fr/hips-image-services/hips2fits?hips=${hipsSurvey}&width=640&height=280&fov=${fovDeg}&ra=${encodeURIComponent(
    String(thread.ra)
  )}&dec=${encodeURIComponent(String(thread.dec))}&projection=TAN&format=jpg`;

  return (
    <div ref={containerRef} className="rounded-xl border border-white/[0.1] bg-[#0B101B] overflow-hidden">
      {viewMode === 'tensor' && tensor ? (
        <div
          className="flex flex-col sm:flex-row items-stretch"
          onMouseEnter={() => setIsHoverBlinking(true)}
          onMouseLeave={() => setIsHoverBlinking(false)}
        >
          <div className="relative h-48 w-full sm:h-52 sm:w-52 shrink-0 bg-black border-b sm:border-b-0 sm:border-r border-white/[0.08] overflow-hidden">
            <canvas
              ref={stampCanvasRef}
              onClick={() => {
                if (stampMode === 'blink') setBlinkEpochSlot((s) => (s === 0 ? 1 : 0));
                else onInspectInComparator();
              }}
              title={
                stampMode === 'blink'
                  ? 'Click to toggle Pass 1 vs latest Pass (hover to blink)'
                  : 'Inspect full interactive tensor in Time-Domain Comparator'
              }
              className="block h-full w-full cursor-pointer"
            />
          </div>

          <div className="flex flex-1 flex-col justify-between p-3.5 gap-3 min-w-0 bg-[#0B101B]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-white">
                  {targetLabel}
                </div>
                <div className="truncate font-mono text-[10px] text-sky-300">
                  {stampMetrics?.modeSummary || stampMode}
                </div>
              </div>
              <div className="inline-flex rounded-lg border border-white/15 bg-[#070A12] p-0.5 text-[10px]">
                <button
                  type="button"
                  onClick={() => setViewMode('tensor')}
                  className="rounded-md px-2 py-0.5 bg-sky-500/25 text-white font-medium cursor-pointer"
                >
                  SPHEREx
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSurveyStage('2mass');
                    setViewMode('survey');
                  }}
                  className="rounded-md px-2 py-0.5 text-slate-300 hover:text-white cursor-pointer"
                >
                  2MASS
                </button>
              </div>
            </div>

            <div className="space-y-1 text-xs">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-slate-200 tabular-nums">
                <span>Peak: {stampMetrics?.peakFluxLabel ?? '—'}</span>
                <span className="text-slate-500">·</span>
                <span>{stampMetrics?.gridLabel ?? `${tensor.width}×${tensor.height}`}</span>
              </div>
              <div className="truncate text-[11px] text-slate-400">
                {tensor.sourceBadge}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              {(['blink', 'difference', 'coadd'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setStampMode(m)}
                  disabled={m === 'difference' && stampMetrics?.hasDiffPair === false}
                  className={`rounded-lg border px-2.5 py-1 font-medium capitalize transition-colors cursor-pointer ${
                    stampMode === m
                      ? 'border-sky-400/60 bg-sky-500/20 text-white'
                      : 'border-white/15 bg-white/[0.03] text-slate-300 hover:border-white/25 hover:text-white disabled:opacity-40'
                  }`}
                >
                  {m === 'difference' ? 'Diff' : m}
                </button>
              ))}
              {stampMode === 'blink' && (stampMetrics?.epochCount ?? 1) > 1 && (
                <button
                  type="button"
                  onClick={() => setBlinkEpochSlot((s) => (s === 0 ? 1 : 0))}
                  className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 font-mono text-[10px] font-medium text-amber-200 hover:bg-amber-500/25 cursor-pointer"
                >
                  {blinkEpochSlot === 0 ? 'Frame T₀ ↻' : 'Frame Tₙ ↻'}
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-2.5">
              <span className="font-mono text-[11px] text-slate-300 tabular-nums">
                {thread.ra.toFixed(3)}°, {thread.dec >= 0 ? `+${thread.dec.toFixed(3)}` : thread.dec.toFixed(3)}° · {thread.fovArcsec}&quot;
              </span>
              <button
                type="button"
                onClick={onInspectInComparator}
                className="inline-flex items-center gap-1 rounded-lg border border-sky-400/45 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-200 transition-colors hover:bg-sky-500/25 hover:text-white cursor-pointer"
              >
                <span>Open in Time-Domain</span>
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div>
          <div className="relative h-52 sm:h-60 w-full overflow-hidden group">
            {!isNearViewport ? (
              <div className="flex h-full w-full items-center justify-center bg-[#060911] font-mono text-xs text-slate-400">
                Preparing sky cutout…
              </div>
            ) : surveyStage === 'offline' ? (
              <canvas ref={offlineCanvasRef} className="block h-full w-full" />
            ) : (
              <>
                <img
                  src={cutoutUrl}
                  alt={`${targetLabel} sky cutout at ${thread.ra.toFixed(4)}°, ${thread.dec.toFixed(4)}°`}
                  loading="lazy"
                  decoding="async"
                  onError={() =>
                    setSurveyStage((cur) => (cur === '2mass' ? 'dss2' : 'offline'))
                  }
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                />
                {/* Center J2000 Target Crosshair Reticle */}
                <div
                  className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
                  aria-hidden="true"
                >
                  <div className="relative h-7 w-7">
                    <div className="absolute left-1/2 top-0 h-2 w-[1px] -translate-x-1/2 bg-sky-400/90" />
                    <div className="absolute left-1/2 bottom-0 h-2 w-[1px] -translate-x-1/2 bg-sky-400/90" />
                    <div className="absolute top-1/2 left-0 h-[1px] w-2 -translate-y-1/2 bg-sky-400/90" />
                    <div className="absolute top-1/2 right-0 h-[1px] w-2 -translate-y-1/2 bg-sky-400/90" />
                  </div>
                </div>
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/30" />
              </>
            )}

            <div className="absolute top-2.5 left-3 right-3 flex items-center justify-between gap-2">
              <span className="pointer-events-none rounded-md border border-white/20 bg-black/80 px-2 py-0.5 font-mono text-[10px] tabular-nums text-white backdrop-blur-sm">
                {surveyStage === 'dss2'
                  ? 'DSS2 Color'
                  : surveyStage === 'offline'
                    ? 'WCS Grid'
                    : '2MASS JHKs'}
              </span>
              {tensor && (
                <div className="inline-flex rounded-lg border border-white/20 bg-black/85 p-0.5 text-[10px] backdrop-blur-sm">
                  <button
                    type="button"
                    onClick={() => setViewMode('tensor')}
                    className="rounded-md px-2 py-0.5 text-slate-300 hover:text-white cursor-pointer"
                  >
                    SPHEREx
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('survey')}
                    className="rounded-md px-2 py-0.5 bg-sky-500/25 text-white font-medium cursor-pointer"
                  >
                    2MASS
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] bg-[#0B101B] px-3.5 py-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="text-xs font-semibold text-white truncate">{targetLabel}</span>
              <span className="font-mono text-[11px] text-slate-300 tabular-nums">
                {thread.ra.toFixed(3)}°, {thread.dec >= 0 ? `+${thread.dec.toFixed(3)}` : thread.dec.toFixed(3)}° · {thread.fovArcsec}&quot;
              </span>
            </div>
            <button
              type="button"
              onClick={onInspectInComparator}
              className="inline-flex items-center gap-1 rounded-lg border border-sky-400/45 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-200 transition-colors hover:bg-sky-500/25 hover:text-white cursor-pointer"
            >
              <span>Open in Time-Domain</span>
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export const ObservationDiscussions: React.FC = () => {
  const {
    ra,
    dec,
    fovArcsec,
    renderMode,
    activeTargetName,
    setCoordinates,
    setFov,
    setRenderMode,
  } = useTelemetryStore();

  const {
    setTab,
    setRa,
    setDec,
    setFov: setUrlFov,
    setMode: setUrlMode,
  } = useSpectraUrlState();

  const identity = useMemo(() => ensureZeroAuthIdentity(), []);

  const { threads, setThreads, sseConnected, isLoading, loadError } =
    useRealtimeDiscussions<DiscussionThread>([]);
  const { installedSections } = useInstalledSectionState();
  const [scopeFilter, setScopeFilter] = useState<'ALL' | 'TARGET' | 'VERIFIED'>('ALL');
  const [feedSort, setFeedSort] = useState<'latest' | 'top'>('latest');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [newTitle, setNewTitle] = useState<string>('');
  const [newBody, setNewBody] = useState<string>('');
  const [newClass, setNewClass] = useState<string>('moving_brown_dwarf');
  const [selectedShortcut, setSelectedShortcut] =
    useState<ClassificationShortcut | null>(null);
  const [showMoreCategories, setShowMoreCategories] = useState<boolean>(false);
  const [newConfidence, setNewConfidence] = useState<number>(90);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [upvotedIds, setUpvotedIds] = useState<Record<string, boolean>>({});
  const [expandedReplies, setExpandedReplies] = useState<Record<string, boolean>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const composerTitleRef = useRef<HTMLInputElement>(null);

  const nearbyCount = useMemo(
    () => threads.filter((t) => Math.hypot(t.ra - ra, t.dec - dec) <= 1.5).length,
    [dec, ra, threads]
  );

  const verifiedCount = useMemo(
    () => threads.filter((t) => t.isModerator).length,
    [threads]
  );

  const totalRepliesCount = useMemo(
    () => threads.reduce((acc, t) => acc + t.replies.length, 0),
    [threads]
  );

  const uniqueExplorersCount = useMemo(() => {
    const handles = new Set<string>();
    for (const t of threads) {
      handles.add(t.authorHandle);
      for (const r of t.replies) {
        handles.add(r.authorHandle);
      }
    }
    return handles.size;
  }, [threads]);

  const classCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const t of threads) {
      counts[t.classification] = (counts[t.classification] ?? 0) + 1;
    }
    return counts;
  }, [threads]);

  const trendingTopics = useMemo(() => {
    const freq: Record<string, number> = {};
    for (const t of threads) {
      for (const raw of t.hashtags ?? []) {
        const tag = raw.startsWith('#') ? raw : `#${raw}`;
        freq[tag] = (freq[tag] ?? 0) + 1;
      }
    }
    return Object.entries(freq)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 12);
  }, [threads]);

  const topDiscussions = useMemo(() => {
    return [...threads]
      .sort(
        (a, b) =>
          b.upvotes + b.replies.length - (a.upvotes + a.replies.length) ||
          b.timestampIso.localeCompare(a.timestampIso)
      )
      .slice(0, 3);
  }, [threads]);

  const filteredThreads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matching = threads.filter((t) => {
      if (scopeFilter === 'TARGET' && Math.hypot(t.ra - ra, t.dec - dec) > 1.5) {
        return false;
      }
      if (scopeFilter === 'VERIFIED' && !t.isModerator) {
        return false;
      }
      if (classFilter !== 'ALL' && t.classification !== classFilter) {
        return false;
      }
      if (
        tagFilter &&
        !(t.hashtags ?? []).some((tag) => (tag.startsWith('#') ? tag : `#${tag}`) === tagFilter)
      ) {
        return false;
      }
      if (q) {
        const hay = `${t.title} ${t.body} ${t.targetName} ${t.authorHandle} ${(t.hashtags ?? []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (feedSort === 'top') {
      return [...matching].sort(
        (a, b) =>
          b.upvotes + b.replies.length - (a.upvotes + a.replies.length) ||
          b.timestampIso.localeCompare(a.timestampIso)
      );
    }
    return matching;
  }, [classFilter, dec, feedSort, ra, scopeFilter, searchQuery, tagFilter, threads]);

  // Submit new observation thread (attaches X-Observer-ID and X-Observer-Key per SPECIFICATION.md §3.3)
  const handleCreateThread = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newBody.trim() || isSubmitting) return;

    setSubmitError(null);
    setIsSubmitting(true);
    const hashtags = selectedShortcut ? [selectedShortcut.hashtag] : [];
    const taggedBody = hashtags.length > 0 && !newBody.includes(hashtags[0])
      ? `${newBody.trim()} ${hashtags[0]}`
      : newBody.trim();
    const draftTitle = newTitle.trim();
    const targetName =
      activeTargetName ||
      `J2000 ${ra.toFixed(4)}°, ${dec >= 0 ? '+' : ''}${dec.toFixed(4)}°`;

    try {
      const response = await fetch('/api/forum/threads', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Observer-ID': identity.observerId,
          'X-Observer-Key': identity.observerKey,
        },
        body: JSON.stringify({
          title: draftTitle,
          body: taggedBody,
          classification: newClass,
          confidencePct: newConfidence,
          ra,
          dec,
          fovArcsec,
          renderMode,
          targetName,
          hashtags,
          classificationVote: selectedShortcut?.id ?? null,
          channel: selectedShortcut?.channel ?? 'discoveries',
        }),
      });
      if (!response.ok) {
        setSubmitError(`Failed to publish observation (HTTP ${response.status}).`);
        return;
      }
      const payload = (await response.json()) as { thread?: Partial<DiscussionThread> };
      if (payload.thread?.id !== undefined) {
        const saved = {
          ...payload.thread,
          id: String(payload.thread.id),
          replies: payload.thread.replies ?? [],
        } as DiscussionThread;
        setThreads((prev) =>
          prev.some((thread) => thread.id === saved.id)
            ? prev.map((thread) => (thread.id === saved.id ? saved : thread))
            : [saved, ...prev]
        );
      }
      setNewTitle('');
      setNewBody('');
      setSelectedShortcut(null);
      setShowMoreCategories(false);
      setNewClass('moving_brown_dwarf');
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to reach forum API.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddReply = async (threadId: string) => {
    const text = (replyDrafts[threadId] || '').trim();
    if (!text || !/^\d+$/.test(threadId)) return;

    setSubmitError(null);
    try {
      const response = await fetch('/api/forum/replies', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Observer-ID': identity.observerId,
          'X-Observer-Key': identity.observerKey,
        },
        body: JSON.stringify({ threadId: Number(threadId), body: text }),
      });
      if (!response.ok) {
        setSubmitError(`Failed to post reply (HTTP ${response.status}).`);
        return;
      }
      const payload = (await response.json()) as { thread?: Partial<DiscussionThread> };
      if (payload.thread) {
        setThreads((prev) =>
          prev.map((t) =>
            t.id === threadId ? ({ ...t, ...payload.thread, id: threadId } as DiscussionThread) : t
          )
        );
      }
      setReplyDrafts((prev) => ({ ...prev, [threadId]: '' }));
      setExpandedReplies((prev) => ({ ...prev, [threadId]: true }));
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to post reply.');
    }
  };

  const handleUpvoteThread = async (threadId: string) => {
    if (!/^\d+$/.test(threadId) || upvotedIds[threadId]) return;

    setUpvotedIds((prev) => ({ ...prev, [threadId]: true }));
    try {
      const response = await fetch(`/api/forum/threads/${threadId}/upvote`, {
        method: 'POST',
        headers: {
          'X-Observer-ID': identity.observerId,
          'X-Observer-Key': identity.observerKey,
        },
      });
      if (!response.ok) {
        setUpvotedIds((prev) => ({ ...prev, [threadId]: false }));
        return;
      }
      const payload = (await response.json()) as { thread?: Partial<DiscussionThread> };
      if (payload.thread) {
        setThreads((prev) =>
          prev.map((item) =>
            item.id === threadId ? { ...item, ...payload.thread, id: threadId } : item
          )
        );
      }
    } catch {
      setUpvotedIds((prev) => ({ ...prev, [threadId]: false }));
    }
  };

  const handleClassificationVote = async (
    thread: DiscussionThread,
    shortcut: ClassificationShortcut
  ) => {
    if (!/^\d+$/.test(thread.id)) return;

    try {
      const response = await fetch(`/api/forum/threads/${thread.id}/classifications`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Observer-ID': identity.observerId,
          'X-Observer-Key': identity.observerKey,
        },
        body: JSON.stringify({ classificationVote: shortcut.id }),
      });
      if (!response.ok) return;
      const payload = (await response.json()) as { thread?: Partial<DiscussionThread> };
      if (!payload.thread) return;
      setThreads((prev) =>
        prev.map((item) =>
          item.id === thread.id
            ? { ...item, ...payload.thread, id: thread.id }
            : item
        )
      );
    } catch {
      // Surface feed availability via loadError / submitError rather than mutating unpersisted state.
    }
  };

  // Restore exact sky coordinate & comparator state from a discussion post
  const handleRestorePinnedState = (
    t: DiscussionThread,
    destTab: 'navigator' | 'comparator'
  ) => {
    const matched = SEARCHABLE_SKY_CATALOG.find(
      (item) => Math.abs(item.ra - t.ra) < 0.05 && Math.abs(item.dec - t.dec) < 0.05
    );
    const isBench = matched && MANDATORY_BENCHMARKS.some((b) => b.id === matched.id);
    setCoordinates(
      t.ra,
      t.dec,
      t.targetName,
      isBench ? '[NASA Benchmark (Pre-cached)]' : '[Community Observation]'
    );
    setRa(t.ra);
    setDec(t.dec);
    setFov(t.fovArcsec);
    setUrlFov(t.fovArcsec);
    setRenderMode(t.renderMode);
    setUrlMode(t.renderMode);
    setTab(destTab);
  };

  // External Archive Cross-Match URLs for Active Coordinate (ra, dec)
  const externalArchives = useMemo(
    () => [
      {
        name: 'NASA/IPAC IRSA SPHEREx Explorer',
        desc: 'Official IPAC Firefly spectral image & HiPS portal',
        url: `https://irsa.ipac.caltech.edu/applications/spherex/search-spectral-images`,
      },
      {
        name: 'CDS SIMBAD Astronomical Database',
        desc: `2' cone search around ${ra.toFixed(4)}°, ${dec.toFixed(4)}°`,
        url: `https://simbad.cds.unistra.fr/simbad/sim-coo?Coord=${encodeURIComponent(
          `${ra} ${dec >= 0 ? '+' : ''}${dec}`
        )}&Radius=2&Radius.unit=arcmin`,
      },
      {
        name: 'VizieR Gaia DR3 Astrometry (I/355)',
        desc: 'Parallax, proper motion (pmRA, pmDE), and G/BP/RP photometry',
        url: `https://vizier.cds.unistra.fr/viz-bin/VizieR-4?-source=I/355/gaiadr3&-c=${encodeURIComponent(
          `${ra} ${dec >= 0 ? '+' : ''}${dec}`
        )}&-c.rs=60`,
      },
      {
        name: 'IRSA ZTF / WISE Time-Domain Archive',
        desc: 'Optical & mid-infrared historical light curves',
        url: `https://irsa.ipac.caltech.edu/irsaviewer/?__action=layout.showDropDown&view=HiPSList`,
      },
      {
        name: 'Pan-STARRS PS1 Optical Cutouts',
        desc: 'Color and grizy stack cutouts at the active J2000 position',
        url: `https://ps1images.stsci.edu/cgi-bin/ps1cutouts?pos=${encodeURIComponent(
          `${ra.toFixed(6)} ${dec.toFixed(6)}`
        )}`,
      },
      {
        name: 'IAU Transient Name Server (TNS)',
        desc: 'Supernovae, tidal disruption events, and fast transients',
        url: `https://www.wis-tns.org/search?&ra=${ra.toFixed(5)}&decl=${dec.toFixed(
          5
        )}&radius=120&coords_unit=arcsec`,
      },
    ],
    [dec, ra]
  );

  return (
    <div
      className="relative flex h-full w-full justify-center overflow-hidden bg-[#090C12] bg-cover bg-center bg-no-repeat font-sans text-xs text-slate-100"
      style={{ backgroundImage: "url('/images/galaxy.jpg')" }}
    >
      <div
        className="pointer-events-none absolute inset-0 bg-[#090C12]/65 backdrop-blur-[1px]"
        aria-hidden="true"
      />
      <div className="relative z-10 flex h-full w-full max-w-[1440px] flex-col lg:flex-row overflow-y-auto lg:overflow-hidden no-scrollbar">
        {/* LEFT RAIL: Community Rooms, Topic Channels, External Archives & Observer Badge */}
        <aside
          aria-label="Forum Navigation and Archives"
          className="flex w-full lg:w-[244px] xl:w-[260px] shrink-0 flex-col border-b lg:border-b-0 lg:border-r border-white/[0.08] bg-[#0C1018]/78 backdrop-blur-md lg:overflow-y-auto no-scrollbar px-3.5 py-3.5 lg:py-4 gap-3.5 lg:gap-5"
        >
          <div className="hidden lg:block px-1">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Community Rooms
            </h3>
          </div>
          <nav className="flex flex-row lg:flex-col gap-1.5 lg:gap-1 overflow-x-auto no-scrollbar" aria-label="Feed Scope">
            <button
              type="button"
              onClick={() => setScopeFilter('ALL')}
              title="Show community sky discoveries across the whole survey"
              className={`flex items-center justify-between gap-2 shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                scopeFilter === 'ALL'
                  ? 'bg-[#171F30] text-white border border-white/[0.08]'
                  : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <svg className="h-4 w-4 text-sky-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M3 12l9-8 9 8v8a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1v-8z" />
                </svg>
                All Discoveries
              </span>
              <span className="rounded-full bg-white/[0.07] px-2 py-0.5 font-mono text-[10px] tabular-nums text-slate-200">
                {threads.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setScopeFilter('TARGET')}
              title="Filter chats posted near your currently selected sky coordinates"
              className={`flex items-center justify-between gap-2 shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                scopeFilter === 'TARGET'
                  ? 'bg-[#171F30] text-white border border-white/[0.08]'
                  : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <svg className="h-4 w-4 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 3v3m0 12v3m9-9h-3M6 12H3m15.364 0a6.364 6.364 0 11-12.728 0 6.364 6.364 0 0112.728 0z" />
                </svg>
                Around This Star
              </span>
              <span className="rounded-full bg-amber-500/20 px-2 py-0.5 font-mono text-[10px] tabular-nums text-amber-200">
                {nearbyCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setScopeFilter('VERIFIED')}
              title="Show only observations confirmed by science team moderators"
              className={`flex items-center justify-between gap-2 shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                scopeFilter === 'VERIFIED'
                  ? 'bg-[#171F30] text-white border border-white/[0.08]'
                  : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <svg className="h-4 w-4 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Verified Finds
              </span>
              <span className="rounded-full bg-white/[0.07] px-2 py-0.5 font-mono text-[10px] tabular-nums text-slate-200">
                {verifiedCount}
              </span>
            </button>
          </nav>

          {/* Topic Channels */}
          <div className="hidden lg:block border-t border-white/[0.08] pt-4">
            <h3 className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Topic Channels
            </h3>
            <div className="flex flex-col gap-1">
              {[
                { label: 'Moving Objects', tag: '#mover', desc: 'Brown dwarfs & fast-moving stars' },
                { label: 'Flashing & Dimming', tag: '#variable', desc: 'T Tauri dippers & Mira pulsators' },
                { label: 'Interstellar Ices', tag: '#ice_source', desc: 'Water, CO2, and CO sightlines' },
                { label: 'Second Opinion', tag: '#blend_artifact', desc: 'Blends, glitches, and double-checks' },
              ].map((ch) => {
                const active = tagFilter === ch.tag;
                return (
                  <button
                    key={ch.tag}
                    type="button"
                    title={ch.desc}
                    onClick={() => setTagFilter((cur) => (cur === ch.tag ? null : ch.tag))}
                    className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[11px] transition-colors cursor-pointer ${
                      active
                        ? 'bg-sky-500/20 text-sky-200 font-medium border border-sky-400/35'
                        : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
                    }`}
                  >
                    <span className="truncate">{ch.label}</span>
                    <span className="font-mono text-[10px] text-slate-400">{ch.tag}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* External Astronomical Archive Cross-Match */}
          <div className="hidden lg:block border-t border-white/[0.08] pt-4">
            <h3 className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Verify in Archives
            </h3>
            <div className="flex flex-col gap-1">
              {externalArchives.map((arch) => (
                <a
                  key={arch.name}
                  href={arch.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={arch.desc}
                  className="group flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[11px] text-slate-300 transition-colors hover:bg-white/[0.05] hover:text-white"
                >
                  <span className="truncate font-medium">{arch.name}</span>
                  <svg className="h-3 w-3 shrink-0 text-slate-400 group-hover:text-sky-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                </a>
              ))}
            </div>
          </div>

          {/* Bottom Observer Identity & Live Chat Status */}
          <div className="hidden lg:flex mt-auto border-t border-white/[0.08] pt-3 items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2 min-w-0">
              <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border font-mono text-[10px] font-semibold ${avatarToneForHandle(identity.handle)}`}>
                {getAvatarInitials(identity.handle)}
              </div>
              <div className="min-w-0">
                <div className="truncate font-mono text-[11px] font-medium text-white">
                  {identity.handle}
                </div>
                <div className="text-[10px] text-slate-400">Ready to chat · No login</div>
              </div>
            </div>
            <span
              className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] ${
                sseConnected
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
                  : 'bg-white/[0.05] text-slate-300 border border-white/10'
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${sseConnected ? 'bg-emerald-400' : 'bg-slate-400'}`} />
              {sseConnected ? 'Live' : 'Syncing'}
            </span>
          </div>
        </aside>

        {/* CENTER CHAT STREAM */}
        <section
          aria-label="Community Chat Stream"
          className="min-w-0 flex-1 lg:overflow-y-auto no-scrollbar px-3 py-4 sm:px-6 sm:py-5"
        >
          <div className="mx-auto flex w-full max-w-[720px] flex-col gap-4 pb-10">
            {/* Welcoming Discovery Lounge Header */}
            <header className="rounded-2xl border border-white/[0.09] bg-[#111724]/90 backdrop-blur-md px-4 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold text-white tracking-tight">
                    Discovery Lounge
                  </h2>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                      sseConnected
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
                        : 'bg-white/[0.06] text-slate-300 border border-white/10'
                    }`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${sseConnected ? 'bg-emerald-400' : 'bg-slate-400'}`} />
                    {sseConnected ? 'Live chat' : 'Reconnecting'}
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Share what you spotted in SPHEREx, compare notes on moving or blinking stars, and team up on new finds.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 shrink-0 font-mono text-[10px] tabular-nums">
                <span className="rounded-lg border border-white/10 bg-[#0B101B] px-2.5 py-1 text-white">
                  {threads.length} finds
                </span>
                <span className="rounded-lg border border-white/10 bg-[#0B101B] px-2.5 py-1 text-slate-300">
                  {totalRepliesCount} replies
                </span>
                <span className="rounded-lg border border-sky-400/30 bg-sky-500/10 px-2.5 py-1 text-sky-200">
                  {uniqueExplorersCount} explorers
                </span>
              </div>
            </header>

            {/* Share a Discovery Composer */}
            <form
              data-tour="forum-feed-composer"
              onSubmit={handleCreateThread}
              className="rounded-2xl border border-white/[0.1] bg-[#111724]/90 backdrop-blur-md shadow-lg overflow-hidden"
            >
              <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] bg-[#0C1018] px-4 py-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <div className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-mono text-[9px] font-semibold ${avatarToneForHandle(identity.handle)}`}>
                    {getAvatarInitials(identity.handle)}
                  </div>
                  <span className="truncate text-[11px] text-slate-300">
                    Posting as <strong className="font-mono text-white">{identity.handle}</strong>
                  </span>
                </div>
                <span className="shrink-0 rounded-full border border-white/15 bg-white/[0.04] px-2.5 py-0.5 text-[10px] text-slate-300">
                  No account needed
                </span>
              </div>

              <div className="px-4 pt-3.5 pb-2.5 space-y-2">
                <input
                  ref={composerTitleRef}
                  id="obs-title"
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="What did you spot in the sky?"
                  className="w-full bg-transparent text-[15px] font-medium text-white placeholder:text-slate-400 focus:outline-none"
                />
                <label htmlFor="obs-body" className="sr-only">
                  Share what caught your eye in this field
                </label>
                <textarea
                  id="obs-body"
                  rows={3}
                  value={newBody}
                  onChange={(e) => setNewBody(e.target.value)}
                  placeholder="Tell the community what caught your eye — a moving point, a sudden dimming, an unusual color, or a question about this patch of sky."
                  className="w-full resize-none bg-transparent text-[13px] leading-relaxed text-slate-200 placeholder:text-slate-400 focus:outline-none"
                />

                {/* One-click Conversation Starters */}
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <span className="text-[11px] text-slate-400">Quick starters:</span>
                  {DISCOVERY_STARTERS.map((starter) => (
                    <button
                      key={starter.id}
                      type="button"
                      onClick={() => {
                        setNewTitle(starter.title);
                        setNewBody(starter.body);
                        const sc = CLASSIFICATION_SHORTCUTS.find((s) => s.id === starter.shortcutId) ?? null;
                        setSelectedShortcut(sc);
                        if (sc) setNewClass(sc.classification);
                        composerTitleRef.current?.focus();
                      }}
                      className="rounded-full border border-white/15 bg-[#0C1018] px-2.5 py-0.5 text-[11px] text-slate-300 transition-colors hover:border-sky-400/50 hover:text-white cursor-pointer"
                    >
                      {starter.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1 font-mono text-[10px] text-slate-300">
                  <span className="rounded-md border border-sky-400/30 bg-sky-500/10 px-2 py-0.5 text-sky-200 tabular-nums">
                    Attached sky view: {activeTargetName || 'Field'} ({ra.toFixed(3)}°, {dec >= 0 ? '+' : ''}{dec.toFixed(3)}° · {fovArcsec}&quot;)
                  </span>
                  <span className="rounded-md border border-white/10 bg-[#0C1018] px-2 py-0.5 text-slate-200">
                    {CLASSIFICATION_CATEGORIES.find((c) => c.id === newClass)?.label || newClass} ({newConfidence}%)
                  </span>
                  {selectedShortcut && (
                    <span className="rounded-md border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 text-sky-200">
                      {selectedShortcut.hashtag}
                    </span>
                  )}
                </div>
              </div>

              {showMoreCategories && (
                <div className="border-t border-border/60 bg-background/50 px-4 py-2.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-muted-foreground">
                      Select Candidate Classification
                    </span>
                    <label className="flex items-center gap-2 font-mono text-[10px] text-muted-foreground">
                      Confidence {newConfidence}%
                      <input
                        id="obs-conf"
                        type="range"
                        min={10}
                        max={100}
                        step={5}
                        value={newConfidence}
                        onChange={(e) => setNewConfidence(Number(e.target.value))}
                        className="w-24 accent-primary"
                      />
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {CLASSIFICATION_CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setNewClass(cat.id);
                          setSelectedShortcut(null);
                        }}
                        className={`rounded-md border px-2 py-1 text-[11px] transition-colors ${
                          newClass === cat.id
                            ? 'border-primary bg-primary/15 text-foreground font-medium'
                            : 'border-border bg-card text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 bg-background/40 px-3.5 py-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {CLASSIFICATION_SHORTCUTS.map((shortcut) => (
                    <button
                      key={shortcut.id}
                      type="button"
                      aria-pressed={selectedShortcut?.id === shortcut.id}
                      onClick={() => {
                        if (selectedShortcut?.id === shortcut.id) {
                          setSelectedShortcut(null);
                        } else {
                          setSelectedShortcut(shortcut);
                          setNewClass(shortcut.classification);
                        }
                      }}
                      className={`rounded-md border px-2 py-1 font-mono text-[10px] transition-colors ${
                        selectedShortcut?.id === shortcut.id
                          ? 'border-primary/60 bg-primary/15 text-primary font-medium'
                          : 'border-transparent bg-secondary/50 text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {shortcut.hashtag}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setShowMoreCategories((prev) => !prev)}
                    className={`rounded-md px-2 py-1 text-[11px] transition-colors ${
                      showMoreCategories
                        ? 'bg-secondary text-foreground font-medium'
                        : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground'
                    }`}
                  >
                    Classification ▾
                  </button>
                </div>

                <Button
                  type="submit"
                  variant="default"
                  size="sm"
                  disabled={isSubmitting || !newTitle.trim() || !newBody.trim()}
                  className="rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-semibold px-3.5"
                  title="Share discovery with the community"
                >
                  {isSubmitting ? 'Sharing…' : 'Share Discovery'}
                  <svg className="ml-1.5 h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M5 12h14m-6-6l6 6-6 6" />
                  </svg>
                </Button>
              </div>
              {submitError && (
                <p className="border-t border-destructive/40 bg-destructive/10 px-4 py-2 font-mono text-[11px] text-destructive" role="alert">
                  {submitError}
                </p>
              )}
            </form>

            {/* Sort / Filter / Search Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setFeedSort('latest')}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    feedSort === 'latest'
                      ? 'bg-card border border-border text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <span className="h-2 w-2 rounded-full bg-rose-400" />
                  Latest
                </button>
                <button
                  type="button"
                  onClick={() => setFeedSort('top')}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    feedSort === 'top'
                      ? 'bg-card border border-border text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <svg className="h-3.5 w-3.5 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                  Most Discussed
                </button>
                <button
                  type="button"
                  onClick={() => setScopeFilter(scopeFilter === 'TARGET' ? 'ALL' : 'TARGET')}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    scopeFilter === 'TARGET'
                      ? 'bg-card border border-primary/50 text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <svg className="h-3.5 w-3.5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                  </svg>
                  Near This Star
                </button>
              </div>

              <div className="flex items-center gap-1.5 flex-1 min-w-[180px] sm:max-w-[240px]">
                <Input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search finds, stars, tags…"
                  aria-label="Search community discussions"
                  className="h-8 text-xs bg-card/85"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="rounded-md border border-border bg-card px-2 py-1 text-[10px] text-muted-foreground hover:text-foreground"
                  >
                    Clear
                  </button>
                )}
              </div>

              {(classFilter !== 'ALL' || tagFilter !== null || scopeFilter !== 'ALL' || searchQuery.trim() !== '') && (
                <div className="flex flex-wrap items-center gap-1.5 w-full">
                  {classFilter !== 'ALL' && (
                    <button
                      type="button"
                      onClick={() => setClassFilter('ALL')}
                      className="rounded-full border border-primary/40 bg-primary/10 px-2.5 py-0.5 text-[10px] font-medium text-primary hover:bg-primary/20"
                    >
                      {CLASSIFICATION_CATEGORIES.find((c) => c.id === classFilter)?.label || classFilter} ×
                    </button>
                  )}
                  {tagFilter && (
                    <button
                      type="button"
                      onClick={() => setTagFilter(null)}
                      className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 font-mono text-[10px] text-amber-300 hover:bg-amber-500/20"
                    >
                      {tagFilter} ×
                    </button>
                  )}
                  {scopeFilter !== 'ALL' && (
                    <button
                      type="button"
                      onClick={() => setScopeFilter('ALL')}
                      className="rounded-full border border-border bg-secondary px-2 py-0.5 text-[10px] text-muted-foreground hover:text-foreground"
                    >
                      All Regions ×
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Threaded Observations List */}
            <div className="space-y-4">
              {isLoading && threads.length === 0 && (
                <div className="space-y-3" aria-busy="true" aria-label="Loading community discussions">
                  {[0, 1].map((skeletonIdx) => (
                    <div
                      key={skeletonIdx}
                      className="rounded-xl border border-border/80 bg-card/85 p-4 space-y-3"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="h-8 w-8 rounded-full bg-secondary" />
                        <div className="space-y-1.5">
                          <div className="h-3 w-28 rounded bg-secondary" />
                          <div className="h-2.5 w-16 rounded bg-secondary/70" />
                        </div>
                      </div>
                      <div className="h-4 w-3/4 rounded bg-secondary" />
                      <div className="h-28 w-full rounded-lg bg-background/70 border border-border/60" />
                    </div>
                  ))}
                </div>
              )}
              {!isLoading && loadError && threads.length === 0 && (
                <div className="rounded-xl border border-destructive/50 bg-card/85 backdrop-blur-md p-4 text-center font-mono text-xs text-destructive" role="alert">
                  Forum archive unavailable ({loadError}). Check database connectivity.
                </div>
              )}
              {!isLoading && !loadError && filteredThreads.length === 0 && (
                <div className="rounded-xl border border-border/80 bg-card/85 backdrop-blur-md p-6 text-center space-y-2">
                  <p className="text-xs font-medium text-foreground">
                    No discussions match these filters yet.
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Be the first to start a conversation here or reset your filters to view all community finds.
                  </p>
                </div>
              )}
              {filteredThreads.map((t) => {
                const catLabel =
                  t.classification === 'unclassified'
                    ? 'Unclassified'
                    : CLASSIFICATION_CATEGORIES.find((c) => c.id === t.classification)?.label ||
                      t.classification;
                const repliesOpen =
                  expandedReplies[t.id] ?? t.replies.length > 0;
                const targetMeta = resolveThreadTargetMeta(t);

                return (
                  <article
                    key={t.id}
                    id={`thread-${t.id}`}
                    className="rounded-2xl border border-white/[0.09] bg-[#111724]/90 backdrop-blur-md p-4 sm:p-5"
                  >
                    <div className="flex gap-3.5">
                      {/* Left Avatar + Thread Rail */}
                      <div className="flex w-10 shrink-0 flex-col items-center">
                        <div
                          className={`flex h-10 w-10 items-center justify-center rounded-full border font-mono text-xs font-semibold ${avatarToneForHandle(t.authorHandle)}`}
                        >
                          {getAvatarInitials(t.authorHandle)}
                        </div>
                        {repliesOpen && (
                          <div className="mt-2.5 w-[1.5px] flex-1 rounded-full bg-white/[0.1]" aria-hidden="true" />
                        )}
                      </div>

                      {/* Right Post Column */}
                      <div className="min-w-0 flex-1 space-y-3">
                        {/* Author Header */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[14px] font-semibold text-white">
                                {t.authorHandle}
                              </span>
                              {t.isModerator && (
                                <Badge variant="amber" className="text-[10px] px-1.5 py-0">
                                  Moderator
                                </Badge>
                              )}
                              <span
                                className="text-xs text-slate-400"
                                title={`${t.timestampIso.slice(0, 16).replace('T', ' ')} UTC`}
                              >
                                · {formatRelativeTime(t.timestampIso)}
                              </span>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleRestorePinnedState(t, 'navigator')}
                            className="shrink-0 text-xs font-medium text-slate-300 hover:text-sky-300 transition-colors cursor-pointer tabular-nums"
                            title="Center Sky Map on this observation's coordinates"
                          >
                            View in Sky ↗
                          </button>
                        </div>

                        {/* Headline + Conversational Body + Hashtags */}
                        <div className="space-y-1.5">
                          <h4 className="text-[17px] font-semibold text-white leading-snug">
                            {t.title}
                          </h4>
                          <p className="text-[14px] leading-relaxed text-slate-200">
                            {t.body}
                          </p>
                          {t.hashtags && t.hashtags.length > 0 && (
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              {t.hashtags.map((rawTag) => {
                                const tag = rawTag.startsWith('#') ? rawTag : `#${rawTag}`;
                                return (
                                  <button
                                    key={tag}
                                    type="button"
                                    onClick={() =>
                                      setTagFilter((cur) => (cur === tag ? null : tag))
                                    }
                                    className={`text-xs font-medium transition-colors cursor-pointer ${
                                      tagFilter === tag
                                        ? 'text-amber-300 underline'
                                        : 'text-sky-400 hover:text-sky-300'
                                    }`}
                                  >
                                    {tag}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {/* Media Attachment */}
                        <SkyPatchPreview
                          thread={t}
                          targetLabel={targetMeta.targetLabel}
                          benchmarkId={targetMeta.benchmarkId}
                          installedSections={installedSections}
                          onInspectInComparator={() => handleRestorePinnedState(t, 'comparator')}
                        />

                        {/* Social Action Bar (Comments, Tags, Heart Like) */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedReplies((prev) => ({ ...prev, [t.id]: !repliesOpen }))
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-slate-300 transition-colors hover:bg-white/[0.06] hover:text-white cursor-pointer"
                              title="Join or view comments"
                            >
                              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M8 10h8m-8 4h5m-7 5l-4 1 1-4V5a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2H6z" />
                              </svg>
                              <span>
                                {t.replies.length === 0
                                  ? 'Comment'
                                  : `${t.replies.length} ${t.replies.length === 1 ? 'Comment' : 'Comments'}`}
                              </span>
                            </button>

                            <div className="hidden sm:flex flex-wrap items-center gap-1">
                              {CLASSIFICATION_SHORTCUTS.map((shortcut) => {
                                const votes = t.classVotes?.[shortcut.voteKey] ?? 0;
                                return (
                                  <button
                                    key={shortcut.id}
                                    type="button"
                                    onClick={() => void handleClassificationVote(t, shortcut)}
                                    className="rounded-md border border-white/15 bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-slate-300 transition-colors hover:border-sky-400/50 hover:text-white cursor-pointer"
                                  >
                                    {shortcut.hashtag}
                                    {votes > 0 ? ` · ${votes}` : ''}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => void handleUpvoteThread(t.id)}
                            disabled={Boolean(upvotedIds[t.id])}
                            aria-pressed={Boolean(upvotedIds[t.id])}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                              upvotedIds[t.id]
                                ? 'text-rose-400 bg-rose-500/15'
                                : t.upvotes > 0
                                  ? 'text-rose-300 hover:bg-rose-500/15 hover:text-rose-400'
                                  : 'text-slate-300 hover:bg-rose-500/15 hover:text-rose-400'
                            }`}
                            title="Like this discovery"
                          >
                            <HeartIcon filled={Boolean(upvotedIds[t.id]) || t.upvotes > 0} className="h-4 w-4" />
                            <span>{t.upvotes}</span>
                          </button>
                        </div>

                        {/* Clean Inline Threaded Comments */}
                        {repliesOpen && (
                          <div className="space-y-3.5 border-t border-white/[0.08] pt-3.5">
                            {t.replies.map((r) => (
                              <div key={r.id} className="flex items-start gap-2.5">
                                <span
                                  className={`mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border font-mono text-[10px] font-semibold ${avatarToneForHandle(r.authorHandle)}`}
                                >
                                  {getAvatarInitials(r.authorHandle)}
                                </span>
                                <div className="min-w-0 flex-1 space-y-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-xs font-semibold text-white">
                                      {r.authorHandle}
                                    </span>
                                    {r.isModerator && (
                                      <Badge variant="amber" className="text-[9px] px-1.5 py-0">
                                        Moderator
                                      </Badge>
                                    )}
                                    <span
                                      className="text-[11px] text-slate-400"
                                      title={`${r.timestampIso.slice(0, 16).replace('T', ' ')} UTC`}
                                    >
                                      {formatRelativeTime(r.timestampIso)}
                                    </span>
                                  </div>
                                  <p className="text-[13px] leading-relaxed text-slate-200">{r.body}</p>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setReplyDrafts((prev) => ({
                                        ...prev,
                                        [t.id]: prev[t.id]?.startsWith(`@${r.authorHandle}`)
                                          ? prev[t.id]
                                          : `@${r.authorHandle} ${prev[t.id] || ''}`.trimStart(),
                                      }));
                                      document.getElementById(`reply-input-${t.id}`)?.focus();
                                    }}
                                    className="text-[11px] font-medium text-slate-400 hover:text-sky-300 transition-colors cursor-pointer"
                                  >
                                    Reply
                                  </button>
                                </div>
                              </div>
                            ))}

                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                void handleAddReply(t.id);
                              }}
                              className="flex items-center gap-2.5 pt-1"
                            >
                              <span
                                className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border font-mono text-[10px] font-semibold ${avatarToneForHandle(identity.handle)}`}
                              >
                                {getAvatarInitials(identity.handle)}
                              </span>
                              <input
                                id={`reply-input-${t.id}`}
                                type="text"
                                value={replyDrafts[t.id] || ''}
                                onChange={(e) =>
                                  setReplyDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))
                                }
                                placeholder="Write a comment…"
                                className="flex-1 rounded-xl border border-white/15 bg-[#0C1018] px-3.5 py-2 text-xs text-white placeholder:text-slate-400 focus:border-sky-400/60 focus:outline-none"
                              />
                              <button
                                type="submit"
                                disabled={!(replyDrafts[t.id] || '').trim()}
                                className="h-8 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:bg-white/[0.07] disabled:text-slate-500 px-3.5 text-xs font-semibold text-white transition-colors cursor-pointer"
                              >
                                Send
                              </button>
                            </form>
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* RIGHT RAIL: Active Field Card, Classifications Filter, Popular Tags, Active Conversations */}
        <aside
          aria-label="Classifications and Trending Topics"
          className="flex w-full lg:w-[276px] xl:w-[300px] shrink-0 flex-col border-t lg:border-t-0 lg:border-l border-white/[0.08] bg-[#0C1018]/78 backdrop-blur-md lg:overflow-y-auto no-scrollbar p-4 gap-5"
        >
          {/* Active Sky Field Highlight Card */}
          <div className="rounded-2xl border border-white/[0.09] bg-[#111724]/90 backdrop-blur-md p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-white truncate">
                {activeTargetName || 'Your Active Sky View'}
              </span>
              <Badge variant="amber" className="shrink-0 font-mono text-[9px]">
                Community
              </Badge>
            </div>
            <p className="font-mono text-[11px] tabular-nums text-slate-300 leading-relaxed">
              RA {ra.toFixed(4)}° · Dec {dec >= 0 ? `+${dec.toFixed(4)}` : dec.toFixed(4)}° · {fovArcsec}&quot; ({renderMode})
            </p>
            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <Button
                type="button"
                size="xs"
                title="Jump back to Time-Domain to visually blink this field"
                onClick={() => setTab('comparator')}
                className="rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-semibold"
              >
                Inspect Field
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="xs"
                title="Start a new chat pre-pinned to these sky coordinates"
                onClick={() => composerTitleRef.current?.focus()}
                className="rounded-lg"
              >
                Start a Chat
              </Button>
            </div>
          </div>

          {/* Classifications List */}
          <div role="region" aria-label="Classifications">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-xs font-semibold text-white">Browse by Discovery Type</h3>
              {classFilter !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setClassFilter('ALL')}
                  className="text-[10px] text-sky-400 hover:underline cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="flex flex-col gap-1">
              <button
                type="button"
                aria-pressed={classFilter === 'ALL'}
                onClick={() => setClassFilter('ALL')}
                className={`flex items-center justify-between rounded-lg border px-2.5 py-2 text-left text-[11px] transition-colors cursor-pointer ${
                  classFilter === 'ALL'
                    ? 'border-white/15 bg-[#171F30] text-white font-medium'
                    : 'border-transparent text-slate-300 hover:bg-white/[0.05] hover:text-white'
                }`}
              >
                <span className="truncate">All Classifications</span>
                <span className="ml-2 shrink-0 font-mono text-[10px] tabular-nums text-slate-300">
                  {threads.length}
                </span>
              </button>
              {CLASSIFICATION_CATEGORIES.map((cat) => {
                const count = classCounts[cat.id] ?? 0;
                const active = classFilter === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setClassFilter(active ? 'ALL' : cat.id)}
                    className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition-colors cursor-pointer ${
                      active
                        ? 'border-sky-400/50 bg-[#171F30] text-white font-medium'
                        : 'border-transparent text-slate-300 hover:bg-white/[0.05] hover:text-white'
                    }`}
                  >
                    <span className="truncate">{cat.label}</span>
                    <span
                      className={`ml-2 shrink-0 font-mono text-[10px] tabular-nums ${
                        count > 0 ? 'text-sky-300' : 'text-slate-500'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Popular Tags */}
          {trendingTopics.length > 0 && (
            <div role="region" aria-label="Trending Topics">
              <h3 className="mb-2 text-xs font-semibold text-white">Popular Tags</h3>
              <div className="flex flex-wrap gap-1.5">
                {trendingTopics.map(([tag]) => (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={tagFilter === tag}
                    onClick={() => setTagFilter((cur) => (cur === tag ? null : tag))}
                    className={`rounded-md border px-2 py-1 font-mono text-[10px] transition-colors cursor-pointer ${
                      tagFilter === tag
                        ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                        : 'border-white/10 bg-[#111724] text-slate-300 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Active Conversations */}
          {topDiscussions.length > 0 && (
            <div role="region" aria-label="Top Discussions">
              <h3 className="mb-2 text-xs font-semibold text-white">Active Conversations</h3>
              <div className="flex flex-col divide-y divide-white/[0.07]">
                {topDiscussions.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setClassFilter('ALL');
                      setScopeFilter('ALL');
                      setTagFilter(null);
                      document.getElementById(`thread-${item.id}`)?.scrollIntoView({
                        behavior: 'smooth',
                        block: 'center',
                      });
                    }}
                    className="py-2.5 text-left transition-colors hover:text-sky-300 cursor-pointer"
                  >
                    <div className="line-clamp-2 text-[11px] font-medium text-slate-200 leading-snug">
                      {item.title}
                    </div>
                    <div className="mt-1 font-mono text-[10px] text-slate-400">
                      {item.replies.length} comments · {item.upvotes} likes
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
