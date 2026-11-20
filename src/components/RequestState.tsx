import type { ApiError } from "../services/error";

export function RequestState({
  loading,
  error,
  onRetry,
}: {
  loading?: boolean;
  error?: string | ApiError | null;
  onRetry?: () => void;
}) {
  if (loading) return <output className="request-state">불러오는 중이에요…</output>;
  if (!error) return null;
  return (
    <div className="request-state" role="alert">
      <p>{typeof error === "string" ? error : error.message}</p>
      {typeof error !== "string" && error.code === "UNAUTHORIZED" && (
        <p>다시 로그인한 뒤 재시도해 주세요.</p>
      )}
      {onRetry && (
        <button type="button" onClick={onRetry}>
          다시 시도
        </button>
      )}
    </div>
  );
}
