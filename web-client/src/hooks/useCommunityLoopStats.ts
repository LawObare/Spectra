import { useEffect, useState } from 'react';

/**
 * Community → AI loop counters for the public landing page.
 *
 * Demo/hackathon mode: seeded demo labels and curated findings are counted in the
 * community totals on purpose so the loop is demonstrable before real users arrive.
 * `isDemo` stays true whenever synthetic demo rows are present, and the UI must
 * render a "Demo data" badge so the numbers are never presented as organic usage.
 */
export interface CommunityLoopStats {
  publicFindings: number;
  communityLabels: number;
  modelsTrained: number;
  isDemo: boolean;
  isLive: boolean;
  isLoading: boolean;
}

const EMPTY_STATS: CommunityLoopStats = {
  publicFindings: 0,
  communityLabels: 0,
  modelsTrained: 0,
  isDemo: false,
  isLive: false,
  isLoading: true,
};

async function fetchJson(path: string, signal: AbortSignal): Promise<unknown> {
  const res = await fetch(path, { signal, headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`${path} -> ${res.status}`);
  return res.json();
}

function countOf(value: unknown, key: 'threads' | 'runs'): number {
  if (!value || typeof value !== 'object') return 0;
  const list = (value as Record<string, unknown>)[key];
  return Array.isArray(list) ? list.length : 0;
}

export function useCommunityLoopStats(): CommunityLoopStats {
  const [stats, setStats] = useState<CommunityLoopStats>(EMPTY_STATS);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 5000);

    void (async () => {
      const [threads, dataset, runs] = await Promise.allSettled([
        fetchJson('/api/forum/threads', controller.signal),
        fetchJson('/api/admin/dataset', controller.signal),
        fetchJson('/api/admin/runs?limit=50', controller.signal),
      ]);

      const data = dataset.status === 'fulfilled' ? (dataset.value as Record<string, unknown>) : null;
      const totalLabels = Number(data?.total_examples ?? 0);
      const demoCount = Number(data?.demo_count ?? 0);

      setStats({
        publicFindings: threads.status === 'fulfilled' ? countOf(threads.value, 'threads') : 0,
        communityLabels: Number.isFinite(totalLabels) ? totalLabels : 0,
        modelsTrained: runs.status === 'fulfilled' ? countOf(runs.value, 'runs') : 0,
        isDemo: demoCount > 0,
        isLive: dataset.status === 'fulfilled',
        isLoading: false,
      });
    })();

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, []);

  return stats;
}

export function formatCount(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0';
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}k`;
  return String(Math.round(value));
}
