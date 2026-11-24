import type { ApiErrorCode, RequestOptions } from "../types/api";
import type { CursorPage, CursorQuery, ResponseEnvelope } from "../types/http";
import { ApiError } from "./error";

export type HttpClientOptions = {
  /** Include /api/v1. No request is sent until a client method is called. */
  baseUrl: string;
  getAccessToken?: () => string | null | undefined;
  fetch?: typeof globalThis.fetch;
};
type HttpRequest = RequestOptions & {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  query?: Record<string, string | number | undefined>;
  body?: unknown;
  authenticated?: boolean;
  idempotencyKey?: string;
};
const object = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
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
      !["http:", "https:"].includes(base.protocol) ||
      base.search ||
      base.hash ||
      base.username ||
      base.password
    )
      throw new Error("Invalid API URL");
  } catch {
    throw new ApiError("VALIDATION", "백엔드 API 주소를 확인해 주세요.");
  }
  const baseUrl = base.href.replace(/\/+$/, "");
  const fetcher = options.fetch ?? globalThis.fetch;
  const send = async <T>(path: string, config: HttpRequest = {}): Promise<ResponseEnvelope<T>> => {
    const { signal } = config;
    const aborted = () => new ApiError("ABORTED", "요청이 취소됐어요.");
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
    let response: Response;
    let payload: unknown;
    try {
      response = await fetcher(url.href, {
        method: config.method ?? "GET",
        headers,
        signal,
        body: config.body === undefined ? undefined : JSON.stringify(config.body),
      });
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
    } catch (error) {
      if (signal?.aborted || (error instanceof DOMException && error.name === "AbortError"))
        throw aborted();
      throw new ApiError("NETWORK", "서버에 연결하지 못했어요. 다시 시도해 주세요.");
    }
    if (signal?.aborted) throw aborted();
    if (!response.ok) {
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
