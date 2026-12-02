import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import { RequestState } from "../../components/RequestState";
import { useApiResource } from "../../hooks/useApiResource";
import { useLanguage } from "../../i18n/language";
import type { BackendClient } from "../../services/apiClient";
import { toApiError } from "../../services/error";
import type { RequestOptions } from "../../types/api";
import type { CursorPage, CursorQuery } from "../../types/http";

export const ServerContext = createContext<BackendClient | null>(null);
export function useServer() {
  const server = useContext(ServerContext);
  if (!server) throw new Error("Server session required");
  return server;
}

export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      active.current?.abort();
    },
    [],
  );
  const run = useCallback(async (work: (options: { signal: AbortSignal }) => Promise<void>) => {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError("");
    try {
      await work({ signal: controller.signal });
    } catch (cause) {
      if (!controller.signal.aborted) setError(toApiError(cause).message);
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }, []);
  return { busy, error, run };
}

export function PageList<T extends { id: string }>({
  load,
  children,
  initial,
  emptyMessage,
}: {
  load: (query: CursorQuery, options: RequestOptions) => Promise<CursorPage<T>>;
  children: (item: T, index: number) => ReactNode;
  initial?: CursorPage<T>;
  emptyMessage?: string;
}) {
  const { t } = useLanguage();
  const [page, setPage] = useState<{ before: T[]; cursor?: string }>({ before: [] });
  const resource = useApiResource(
    useCallback(
      (signal: AbortSignal) =>
        !page.cursor && initial
          ? Promise.resolve(initial)
          : load({ cursor: page.cursor }, { signal }),
      [initial, load, page.cursor],
    ),
  );
  const items = [
    ...new Map(
      [...page.before, ...(resource.data?.items ?? [])].map((item) => [item.id, item]),
    ).values(),
  ];
  return (
    <>
      <RequestState loading={resource.loading} error={resource.error} onRetry={resource.reload} />
      {items.map((item, index) => (
        <div key={item.id}>{children(item, index)}</div>
      ))}
      {!resource.loading && !resource.error && !items.length && (
        <p className="collection-empty">{emptyMessage ?? t("아직 항목이 없어요.")}</p>
      )}
      {resource.data?.nextCursor && (
        <button
          type="button"
          className="home-load-more"
          onClick={() => setPage({ before: items, cursor: resource.data?.nextCursor ?? undefined })}
        >
          {t("더 보기")}
        </button>
      )}
    </>
  );
}
