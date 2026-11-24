import { Upload } from "lucide-react";

export function SubmittingStep({
  savingDraft,
  onCancel,
}: {
  savingDraft: boolean;
  onCancel: () => void;
}) {
  return (
    <div className="capture-flow submitting-screen">
      <div className="upload-orbit">
        <div>
          <Upload size={29} />
        </div>
        <i />
        <span />
      </div>
      <p className="eyebrow">UPLOADING YOUR MOVE</p>
      <h1>{savingDraft ? "촬영 원본을 보관하고 있어요" : "영상을 제출하고 있어요"}</h1>
      <p>완료 후 MY에서 게시 기록을 확인할 수 있어요.</p>
      <div className="upload-progress">
        <i />
      </div>
      <small>앱을 닫지 말고 잠시만 기다려 주세요.</small>
      <button
        type="button"
        onClick={onCancel}
        className="mt-5 rounded-xl border border-violet-400/50 px-5 py-3 text-sm"
      >
        제출 취소하고 편집으로
      </button>
    </div>
  );
}
