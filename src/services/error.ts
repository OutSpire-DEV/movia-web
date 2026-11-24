import type { ApiErrorCode } from "../types/api";

export class ApiError extends Error {
  constructor(
    public readonly code: ApiErrorCode,
    message: string,
    public readonly details?: { status: number; serverCode?: string; retryAfter?: string | null },
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "요청을 처리하지 못했어요. 다시 시도해 주세요.";
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (error instanceof DOMException && error.name === "AbortError")
    return new ApiError("ABORTED", "요청이 취소됐어요.");
  return new ApiError("NETWORK", errorMessage(error));
}
