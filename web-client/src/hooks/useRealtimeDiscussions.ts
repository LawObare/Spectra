import { useEffect, useState } from 'react';

interface IdentifiedThread {
  id: string;
}

interface ForumEvent<TThread> {
  thread?: TThread;
}

function normalizeThread<TThread extends IdentifiedThread>(value: unknown): TThread | null {
  if (typeof value !== 'object' || value === null) return null;

  const thread = value as Record<string, unknown>;
  const id = thread.id ?? thread.thread_id;
  if (id === undefined || id === null) return null;

  return { ...thread, id: String(id) } as TThread;
}

const FORUM_CACHE_KEY = 'spx_forum_threads_cache_v1';
let cachedForumThreads: unknown[] | null = null;
let inflightForumFetch: Promise<{ threads: unknown[]; error: string | null }> | null = null;

function readCachedThreads(): unknown[] {
  if (cachedForumThreads) return cachedForumThreads;
  try {
    const raw = localStorage.getItem(FORUM_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    cachedForumThreads = parsed;
    return parsed;
  } catch {
    return [];
  }
}

function writeCachedThreads(rows: unknown[]): void {
  const capped = rows.slice(0, 50);
  cachedForumThreads = capped;
  try {
    localStorage.setItem(FORUM_CACHE_KEY, JSON.stringify(capped));
  } catch {
    // Ignore storage quota / private-mode errors
  }
}

export async function prefetchDiscussions(): Promise<{ threads: unknown[]; error: string | null }> {
  if (inflightForumFetch) return inflightForumFetch;

  let promise: Promise<{ threads: unknown[]; error: string | null }> | null = null;
  promise = (async () => {
    try {
      const response = await fetch('/api/forum/threads');
      if (!response.ok) {
        return {
          threads: readCachedThreads(),
          error: `Forum API returned HTTP ${response.status}`,
        };
      }
      const payload: unknown = await response.json();
      const rows = Array.isArray(payload)
        ? payload
        : typeof payload === 'object' && payload !== null && 'threads' in payload
          ? (payload as { threads: unknown }).threads
          : [];
      if (!Array.isArray(rows)) {
        return { threads: readCachedThreads(), error: null };
      }
      writeCachedThreads(rows);
      return { threads: rows, error: null };
    } catch (err: unknown) {
      return {
        threads: readCachedThreads(),
        error: err instanceof Error ? err.message : 'Unable to reach forum API',
      };
    } finally {
      if (inflightForumFetch === promise) {
        inflightForumFetch = null;
      }
    }
  })();

  inflightForumFetch = promise;
  return promise;
}

export function useRealtimeDiscussions<TThread extends IdentifiedThread>(
  initialThreads: TThread[] = []
) {
  const [threads, setThreads] = useState<TThread[]>(() => {
    const cached = readCachedThreads()
      .map((row) => normalizeThread<TThread>(row))
      .filter((row): row is TThread => row !== null);
    return cached.length > 0 ? cached : initialThreads;
  });
  const [sseConnected, setSseConnected] = useState(false);
  const [isLoading, setIsLoading] = useState(() => readCachedThreads().length === 0 && initialThreads.length === 0);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const upsertThread = (thread: TThread) => {
      setThreads((current) => {
        const exists = current.some((item) => item.id === thread.id);
        const next = exists
          ? current.map((item) => (item.id === thread.id ? thread : item))
          : [thread, ...current];
        writeCachedThreads(next);
        return next;
      });
    };

    void prefetchDiscussions().then(({ threads: rows, error }) => {
      if (!active) return;
      const normalized = rows
        .map((row) => normalizeThread<TThread>(row))
        .filter((row): row is TThread => row !== null);
      if (normalized.length > 0 || !error) {
        setThreads(normalized);
      }
      setLoadError(error && normalized.length === 0 ? error : null);
      setIsLoading(false);
    });

    if (typeof EventSource === 'undefined') {
      return () => {
        active = false;
      };
    }

    const source = new EventSource('/api/forum/stream');
    source.onopen = () => active && setSseConnected(true);
    source.onerror = () => active && setSseConnected(false);

    const onForumEvent = (event: Event) => {
      const message = event as MessageEvent<string>;
      try {
        const payload = JSON.parse(message.data) as ForumEvent<unknown>;
        const thread = normalizeThread<TThread>(payload.thread);
        if (thread) upsertThread(thread);
      } catch {
        // Ignore malformed events and keep the last valid feed state.
      }
    };

    for (const eventName of [
      'new_thread',
      'new_reply',
      'upvote_update',
      'moderator_verified',
      'classification_update',
    ]) {
      source.addEventListener(eventName, onForumEvent);
    }

    return () => {
      active = false;
      source.close();
      setSseConnected(false);
    };
  }, []);

  return { threads, setThreads, sseConnected, isLoading, loadError };
}
