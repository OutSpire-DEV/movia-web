import { Header } from "../components/Header";
import { RequestState } from "../components/RequestState";
import { CaptureFlow, type CaptureFlowProps } from "../features/capture";
import { useChallenge } from "../hooks/useCatalogQueries";
import { useLanguage } from "../i18n/language";

export function CaptureById({
  challengeId,
  ...props
}: Omit<CaptureFlowProps, "challenge"> & { challengeId: string }) {
  const { t } = useLanguage();
  const resource = useChallenge(challengeId);
  if (resource.data) return <CaptureFlow {...props} challenge={resource.data} />;
  return (
    <div className="capture-flow">
      <Header title={t("촬영 준비")} back={props.onClose} />
      <RequestState loading={resource.loading} error={resource.error} onRetry={resource.reload} />
    </div>
  );
}
