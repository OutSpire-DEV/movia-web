import { useLanguage } from "../i18n/language";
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
  const { t } = useLanguage();
  if (loading) return <output className="request-state">{t("불러오는 중이에요…")}</output>;
  if (!error) return null;
  return (
    <div className="request-state" role="alert">
      <p>{t(typeof error === "string" ? error : error.message)}</p>
      {typeof error !== "string" && error.code === "UNAUTHORIZED" && (
        <p>{t("다시 로그인한 뒤 재시도해 주세요.")}</p>
      )}
      {onRetry && (
        <button type="button" onClick={onRetry}>
          {t("다시 시도")}
        </button>
      )}
    </div>
  );
}
