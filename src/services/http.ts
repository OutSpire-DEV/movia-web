import type { ApiErrorCode, RequestOptions } from "../types/api";
import type { CursorPage, CursorQuery, ResponseEnvelope } from "../types/http";
import { ApiError } from "./error";

export type HttpClientOptions = {
  /** HTTPS URL including /api/v1. No request is sent until a client method is called. */
  baseUrl: string;
  getAccessToken?: () => string | null | undefined;
  onUnauthorized?: (token: string) => void;
  fetch?: typeof globalThis.fetch;
};
type HttpRequest = RequestOptions & {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  query?: Record<string, string | number | undefined>;
  body?: unknown;
  credentialsInBody?: boolean;
  authenticated?: boolean;
  idempotencyKey?: string;
};
const object = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const redirectStatuses = new Set([301, 302, 303, 307, 308]);
const maxRedirects = 20;
const statusCodes: Record<number, ApiErrorCode> = {
  400: "VALIDATION",
  401: "UNAUTHORIZED",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
  409: "CONFLICT",
  413: "PAYLOAD_TOO_LARGE",
  422: "VALIDATION",
  429: "RATE_LIMITED",
};

export function createHttpClient(options: HttpClientOptions) {
  let base: URL;
  try {
    base = new URL(options.baseUrl, globalThis.location?.href);
    if (
      !options.baseUrl ||
      (base.protocol !== "https:" &&
        !(
          base.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname)
        )) ||
      base.search ||
      base.hash ||
      base.username ||
      base.password
    )
      throw new Error("Invalid API URL");
  } catch {
    throw new ApiError("VALIDATION", "HTTPS 백엔드 API 주소를 확인해 주세요.");
  }
  const baseUrl = base.href.replace(/\/+$/, "");
  const fetcher = options.fetch ?? globalThis.fetch;
  const send = async <T>(path: string, config: HttpRequest = {}): Promise<ResponseEnvelope<T>> => {
    const { signal } = config;
    const aborted = () => new ApiError("ABORTED", "요청이 취소됐어요.");
    const unsafeRedirect = () =>
      new ApiError("NETWORK", "리디렉션 목적지를 안전하게 확인하지 못했어요.");
    if (signal?.aborted) throw aborted();
    const token = options.getAccessToken?.();
    if (config.authenticated && !token) throw new ApiError("UNAUTHORIZED", "로그인이 필요해요.");
    const url = new URL(`${baseUrl}/${path.replace(/^\/+/, "")}`);
    for (const [key, value] of Object.entries(config.query ?? {})) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
    const headers = new Headers({ Accept: "application/json" });
    if (token) headers.set("Authorization", `Bearer ${token}`);
    if (config.body !== undefined) headers.set("Content-Type", "application/json");
    if (config.idempotencyKey) headers.set("Idempotency-Key", config.idempotencyKey);
    let currentUrl = url;
    let method = config.method ?? "GET";
    let body: string | undefined;
    let response: Response;
    let payload: unknown;
    try {
      body = config.body === undefined ? undefined : JSON.stringify(config.body);
      for (let redirects = 0; ; redirects++) {
        if (signal?.aborted) throw aborted();
        response = await fetcher(currentUrl.href, {
          method,
          headers: new Headers(headers),
          signal,
          body,
          redirect: "manual",
        });
        if (signal?.aborted) throw aborted();
        // Browser manual redirects hide Location. Never retry with automatic following.
        if (response.type === "opaqueredirect" || response.redirected) throw unsafeRedirect();
        if (!redirectStatuses.has(response.status)) break;
        if (redirects === maxRedirects) throw unsafeRedirect();
        const location = response.headers.get("Location");
        if (!location) throw unsafeRedirect();
        let target: URL;
        try {
          target = new URL(location, currentUrl);
        } catch {
          throw unsafeRedirect();
        }
        if (target.protocol !== "https:" || target.username || target.password)
          throw unsafeRedirect();
        if (
          ((response.status === 301 || response.status === 302) && method === "POST") ||
          (response.status === 303 && method !== "GET")
        ) {
          method = "GET";
          body = undefined;
          headers.delete("Content-Type");
        }
        if (target.origin !== currentUrl.origin) {
          if (config.credentialsInBody && body !== undefined) throw unsafeRedirect();
          headers.delete("Authorization");
        }
        await response.body?.cancel();
        currentUrl = target;
      }
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
    } catch (error) {
      if (signal?.aborted || (error instanceof DOMException && error.name === "AbortError"))
        throw aborted();
      if (error instanceof ApiError) throw error;
      throw new ApiError("NETWORK", "서버에 연결하지 못했어요. 다시 시도해 주세요.");
    }
    if (signal?.aborted) throw aborted();
    if (!response.ok) {
      if (response.status === 401 && token && currentUrl.origin === base.origin)
        options.onUnauthorized?.(token);
      const error = object(payload) && object(payload.error) ? payload.error : null;
      throw new ApiError(
        statusCodes[response.status] ?? "NETWORK",
        typeof error?.message === "string"
          ? error.message
          : "요청을 처리하지 못했어요. 다시 시도해 주세요.",
        {
          status: response.status,
          serverCode: typeof error?.code === "string" ? error.code : undefined,
          retryAfter: response.headers.get("Retry-After"),
        },
      );
    }
    if (!object(payload) || !Object.prototype.hasOwnProperty.call(payload, "data"))
      throw new ApiError("NETWORK", "서버 응답 형식을 확인하지 못했어요.");
    return payload as ResponseEnvelope<T>;
  };
  return {
    request: async <T>(path: string, config?: HttpRequest): Promise<T> =>
      (await send<T>(path, config)).data,
    page: async <T>(path: string, config?: HttpRequest): Promise<CursorPage<T>> => {
      const result = await send<T[]>(path, config);
      const nextCursor = result.meta?.nextCursor;
      if (!Array.isArray(result.data) || (nextCursor !== null && typeof nextCursor !== "string"))
        throw new ApiError("NETWORK", "목록 응답 형식을 확인하지 못했어요.");
      return { items: result.data, nextCursor };
    },
  };
}

export type HttpClient = ReturnType<typeof createHttpClient>;

export function cursorQuery(query: CursorQuery) {
  if (
    query.limit !== undefined &&
    (!Number.isInteger(query.limit) || query.limit < 1 || query.limit > 50)
  )
    throw new ApiError("VALIDATION", "한 번에 1~50개를 요청할 수 있어요.");
  return { cursor: query.cursor, limit: query.limit };
}
