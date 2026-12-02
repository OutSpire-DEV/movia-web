import { Header } from "../../../components/Header";
import { RequestState } from "../../../components/RequestState";
import { useChallenge, useChallenges } from "../../../hooks/useCatalogQueries";
import { useLanguage } from "../../../i18n/language";
import { useCaptureFlow } from "../hooks/useCaptureFlow";
import type { CaptureFlowProps } from "../model";
import { CompleteStep } from "./CompleteStep";
import { EditStep } from "./EditStep";
import { FrameSelection } from "./FrameSelection";
import { PermissionStep } from "./PermissionStep";
import { StudioStep } from "./StudioStep";
import { SubmittingStep } from "./SubmittingStep";

export function CaptureFlow({ challenge, draft, onClose, onCompleteAction }: CaptureFlowProps) {
  const initialFrame = challenge.captureFrame;
  const captureFrames = [initialFrame];
  const { items: challenges } = useChallenges();
  const flow = useCaptureFlow(challenge, initialFrame, draft);
  const { state, actions, camera, recorder, preview } = flow;
  switch (state.step) {
    case "frames":
      return (
        <FrameSelection
          challenge={challenge}
          captureFrames={captureFrames}
          selectedFrame={flow.selectedFrame}
          onSelectFrame={actions.selectFrame}
          onPrepare={actions.prepare}
          onClose={onClose}
        />
      );
    case "permission":
    case "denied":
      return (
        <PermissionStep
          step={state.step}
          errorMessage={state.step === "denied" ? state.error : ""}
          cameraConnecting={camera.connecting}
          cancelCapture={actions.cancelCapture}
          requestPermission={actions.requestPermission}
          onClose={onClose}
        />
      );
    case "studio":
      return (
        <StudioStep
          challenge={challenge}
          mode={flow.mode}
          onModeChange={actions.changeMode}
          countdown={recorder.countdown}
          onStartRecording={actions.startRecording}
          recording={recorder.recording}
          elapsed={recorder.elapsed}
          reference={flow.reference}
          referenceVideoRef={flow.reference.videoRef}
          referenceAudioRef={flow.reference.audioRef}
          feedback={flow.feedback}
          cameraConnecting={camera.connecting}
          videoRef={camera.videoRef}
          cancelCapture={actions.cancelCapture}
          stopRecording={recorder.stop}
          switchCamera={actions.switchCamera}
          orientation={flow.orientation}
          frameBox={flow.frameBox}
          onFrameBoxChange={actions.changeFrameBox}
        />
      );
    case "edit":
      return (
        <EditStep
          orientation={flow.orientation}
          uploadConsent={flow.uploadConsent}
          onUploadConsentChange={actions.changeUploadConsent}
          challenge={challenge}
          captureFrames={captureFrames}
          selectedFrame={flow.selectedFrame}
          onSelectFrame={actions.selectFrame}
          mode={flow.mode}
          recordedUrl={preview.url}
          title={flow.title}
          onTitleChange={actions.changeTitle}
          privacy={flow.privacy}
          onPrivacyChange={actions.changePrivacy}
          previewPlaying={preview.playing}
          feedback={flow.feedback}
          editVideoRef={preview.videoRef}
          retry={actions.retake}
          submit={actions.submit}
          togglePreview={preview.toggle}
          saveVideo={actions.saveVideo}
          shareVideo={actions.shareVideo}
          saveCurrentDraft={actions.saveCurrentDraft}
          savingDraft={flow.savingDraft}
          submissionError={state.error}
          leave={() => void actions.leaveEdit(onClose)}
          draftError={flow.draftError}
          reference={flow.reference}
          referenceVideoRef={flow.reference.videoRef}
          referenceAudioRef={flow.reference.audioRef}
          onPreviewPlayback={preview.onPlayback}
          onPreviewError={actions.previewError}
          previewFailed={preview.failed}
          exportBusy={flow.rendered.busy}
          exportProgress={flow.rendered.progress}
          exportError={flow.rendered.error}
          hasOutput={Boolean(flow.rendered.output)}
          generateOutput={() => void flow.rendered.generate()}
          cancelExport={flow.rendered.cancel}
          saveOriginal={actions.saveOriginal}
        />
      );
    case "submitting":
      return (
        <SubmittingStep
          progress={flow.submissionProgress}
          savingDraft={flow.savingDraft}
          onCancel={actions.cancelSubmission}
        />
      );
    case "complete":
      return (
        <CompleteStep
          selectedFrame={flow.selectedFrame}
          recordedUrl={preview.url}
          submission={state.submission}
          feedback={flow.feedback}
          nextChallenges={challenges.filter((item) => item.id !== challenge.id).slice(0, 2)}
          onClose={onClose}
          onCompleteAction={onCompleteAction}
        />
      );
  }
}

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
