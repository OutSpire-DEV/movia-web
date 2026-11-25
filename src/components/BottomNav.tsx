import { Camera, Compass, Home as HomeIcon, Trophy, UserRound } from "lucide-react";

import { useLanguage } from "../i18n/language";
import type { Screen } from "../types";

export function BottomNav({
  active,
  onNav,
  onCapture,
  captureDisabled = false,
}: {
  active: Screen;
  onNav: (s: Screen) => void;
  onCapture: () => void;
  captureDisabled?: boolean;
}) {
  const { t } = useLanguage();
  const tabs = [
    { id: "home" as Screen, label: "홈", icon: HomeIcon },
    { id: "explore" as Screen, label: "탐색", icon: Compass },
    { id: "capture" as Screen, label: "촬영", icon: Camera },
    { id: "challenges" as Screen, label: "챌린지", icon: Trophy },
    { id: "my" as Screen, label: "MY", icon: UserRound },
  ];
  return (
    <nav className="bottom-nav">
      {tabs.map(({ id, label, icon: Icon }) =>
        id === "capture" ? (
          <button
            type="button"
            key={id}
            className="capture-tab"
            onClick={onCapture}
            disabled={captureDisabled}
          >
            <span>
              <Icon size={25} />
            </span>
            <small>{t(label)}</small>
          </button>
        ) : (
          <button
            type="button"
            key={id}
            className={active === id ? "active" : ""}
            onClick={() => onNav(id)}
          >
            <Icon size={22} strokeWidth={active === id ? 2.5 : 1.8} />
            <small>{t(label)}</small>
          </button>
        ),
      )}
    </nav>
  );
}
