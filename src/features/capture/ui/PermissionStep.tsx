import {
  Camera,
  CameraOff,
  ChevronRight,
  LockKeyhole,
  RefreshCw,
  Sparkles,
  UserRound,
  Volume2,
} from "lucide-react";

import { Header } from "../../../components/Header";
import { useLanguage } from "../../../i18n/language";
import type { PermissionStepProps } from "../model/contracts";

export function PermissionStep({
  step,
  errorMessage,
  cameraConnecting,
  cancelCapture,
  requestPermission,
  onClose,
}: PermissionStepProps) {
  const { t } = useLanguage();
  const denied = step === "denied";
  return (
    <div className="capture-flow permission-screen">
      <Header back={cancelCapture} title={denied ? t("권한 설정") : t("Dance Studio")} />
      <section className="permission-content">
        <div className={`permission-visual ${denied ? "denied" : ""}`}>
          <div className="permission-rings">
            {denied ? <CameraOff size={40} /> : <Camera size={40} />}
          </div>
          {!denied && (
            <>
              <span className="permission-person one">
                <UserRound size={27} />
              </span>
              <span className="permission-person two">
                <Sparkles size={24} />
              </span>
            </>
          )}
        </div>
        <p className="eyebrow">{denied ? t("CAMERA BLOCKED") : t("ONE-TIME PERMISSION")}</p>
        <h1>{denied ? t("카메라에 접근할 수 없어요") : t("함께 춤출 준비가 됐나요?")}</h1>
        <p className="permission-copy">
          {denied
            ? t(
                errorMessage ||
                  "기기 설정에서 MOVIA의 카메라와 마이크 권한을 허용한 뒤 다시 시도해 주세요.",
              )
            : t("내 모습을 촬영하고 음악에 맞춰 녹화하려면 카메라와 마이크 접근이 필요해요.")}
        </p>
        {!denied && (
          <div className="permission-list">
            <div>
              <Camera size={19} />
              <span>
                <b>{t("카메라")}</b>
                <small>{t("내 댄스 영상을 촬영해요")}</small>
              </span>
            </div>
            <div>
              <Volume2 size={19} />
              <span>
                <b>{t("마이크")}</b>
                <small>{t("현장 사운드를 영상에 담아요")}</small>
              </span>
            </div>
            <p>
              <LockKeyhole size={13} /> {t("촬영 전에는 어떤 영상도 저장되지 않아요.")}
            </p>
          </div>
        )}
        {denied && (
          <div className="settings-guide">
            <span>{t("기기 설정")}</span>
            <ChevronRight size={14} />
            <span>MOVIA</span>
            <ChevronRight size={14} />
            <b>{t("카메라 켜기")}</b>
          </div>
        )}
      </section>
      <div className="permission-actions">
        <button
          type="button"
          className="primary-cta"
          onClick={requestPermission}
          disabled={cameraConnecting}
          aria-busy={cameraConnecting}
        >
          {denied ? <RefreshCw size={19} /> : <Camera size={19} />}
          {denied ? t("권한 다시 확인") : t("카메라 접근 허용")}
        </button>
        <button type="button" onClick={denied ? cancelCapture : onClose}>
          {denied ? t("다른 프레임 선택") : t("나중에 하기")}
        </button>
      </div>
    </div>
  );
}
