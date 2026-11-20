import { useMemo, useSyncExternalStore } from "react";

function createObjectUrlResource(video: Blob | null) {
  let url = "";
  const listeners = new Set<() => void>();
  return {
    getSnapshot: () => url,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      if (video && listeners.size === 1) {
        url = URL.createObjectURL(video);
        listeners.forEach((notify) => {
          notify();
        });
      }
      return () => {
        listeners.delete(listener);
        if (!listeners.size && url) {
          URL.revokeObjectURL(url);
          url = "";
        }
      };
    },
  };
}

export function useObjectUrl(video: Blob | null): string {
  const resource = useMemo(() => createObjectUrlResource(video), [video]);
  return useSyncExternalStore(resource.subscribe, resource.getSnapshot, resource.getSnapshot);
}
