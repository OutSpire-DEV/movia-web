import { useEffect, useMemo, useSyncExternalStore } from "react";

import { type ApiResource, createApiResource } from "../services/resource";

export function useResource<T>(resource: Omit<ApiResource<T>, "invalidate">) {
  const snapshot = useSyncExternalStore(
    resource.subscribe,
    resource.getSnapshot,
    resource.getSnapshot,
  );
  useEffect(() => resource.ensureLoaded(), [resource]);
  return { ...snapshot, reload: resource.reload };
}

/** Pass a stable loader (an imported function or useCallback with explicit dependencies). */
export function useApiResource<T>(load: (signal: AbortSignal) => Promise<T>) {
  const resource = useMemo(() => createApiResource(load), [load]);
  return useResource(resource);
}
