import { type ApiError, toApiError } from "./error";

export type ResourceSnapshot<T> = { data: T | null; loading: boolean; error: ApiError | null };

/** A shared read request with explicit invalidation and cancellation when unused. */
export function createApiResource<T>(load: (signal: AbortSignal) => Promise<T>) {
  let snapshot: ResourceSnapshot<T> = { data: null, loading: true, error: null };
  const listeners = new Set<() => void>();
  let controller: AbortController | null = null;
  let stale = true;
  const publish = (next: ResourceSnapshot<T>) => {
    snapshot = next;
    listeners.forEach((listener) => {
      listener();
    });
  };
  const fetch = async () => {
    controller?.abort();
    const current = new AbortController();
    controller = current;
    stale = false;
    publish({ ...snapshot, loading: true, error: null });
    const isCurrent = () => controller === current && !current.signal.aborted;
    try {
      const data = await load(current.signal);
      if (isCurrent()) publish({ data, loading: false, error: null });
    } catch (error) {
      if (isCurrent()) publish({ ...snapshot, loading: false, error: toApiError(error) });
    } finally {
      if (controller === current) controller = null;
    }
  };
  return {
    getSnapshot: () => snapshot,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (!listeners.size && controller) {
          controller.abort();
          controller = null;
          stale = true;
          snapshot = { ...snapshot, loading: snapshot.data === null };
        }
      };
    },
    ensureLoaded: () => {
      if (stale && !controller) void fetch();
    },
    reload: fetch,
    invalidate: () => {
      stale = true;
      if (listeners.size) void fetch();
    },
  };
}

export type ApiResource<T> = ReturnType<typeof createApiResource<T>>;
