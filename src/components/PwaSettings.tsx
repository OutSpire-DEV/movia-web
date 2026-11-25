import { Check, Download, RefreshCw, Share } from "lucide-react";
import { useState } from "react";

import { useLanguage } from "../i18n/language";
import { usePwa } from "../state/PwaProvider";

export function PwaSettings() {
  const { t } = useLanguage();
  const pwa = usePwa();
  const [showGuide, setShowGuide] = useState(false);

  return (
    <section aria-labelledby="app-install-heading">
      <h3 className="settings-subtitle" id="app-install-heading">
        {t("앱 설치")}
      </h3>
      <div className="pwa-install-card">
        <img src={`${import.meta.env.BASE_URL}icons/icon-192.png`} alt="" width="44" height="44" />
        <div>
          <b>{t("홈 화면에서 바로 MOVIA")}</b>
          <p>{t("앱으로 설치하고 더 편하게 시작하세요.")}</p>
        </div>
      </div>
      {pwa.installed ? (
        <p className="pwa-installed">
          <Check size={16} /> {t("설치된 MOVIA 앱을 사용 중이에요.")}
        </p>
      ) : (
        <button
          type="button"
          className="pwa-install-button"
          disabled={pwa.installing}
          aria-expanded={!pwa.canInstall ? showGuide : undefined}
          aria-controls={!pwa.canInstall ? "pwa-install-guide" : undefined}
          onClick={() => (pwa.canInstall ? void pwa.install() : setShowGuide((open) => !open))}
        >
          <Download size={16} /> {pwa.installing ? t("설치 중…") : t("MOVIA 앱 설치")}
        </button>
      )}
      {showGuide && !pwa.installed && !pwa.canInstall && (
        <div className="pwa-install-guide" id="pwa-install-guide">
          {pwa.ios ? (
            <p>
              <Share size={15} /> {t("Safari에서 공유 → 홈 화면에 추가를 선택해 주세요.")}
            </p>
          ) : (
            <p>{t("브라우저 메뉴에서 ‘앱 설치’ 또는 ‘홈 화면에 추가’를 선택해 주세요.")}</p>
          )}
          {window.self !== window.top && <p>{t("MOVIA를 새 탭으로 열어 설치해 주세요.")}</p>}
        </div>
      )}
      {pwa.message && <output className="settings-description mt-3 block">{t(pwa.message)}</output>}
      {pwa.updateAvailable && (
        <div className="pwa-update">
          <p>{t("새 버전이 준비됐어요. 작업을 마친 뒤 적용해 주세요.")}</p>
          <button type="button" onClick={pwa.update}>
            <RefreshCw size={15} /> {t("새로고침하여 업데이트")}
          </button>
        </div>
      )}
    </section>
  );
}
