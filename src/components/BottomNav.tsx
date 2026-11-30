import { Camera, Compass, Home as HomeIcon, Trophy, UserRound } from "lucide-react";

import { useLanguage } from "../i18n/language";

type Tab = "home" | "explore" | "challenges" | "my";

export function BottomNav({
  active,
  onNav,
  onCapture,
}: {
  active: Tab;
  onNav: (s: Tab) => void;
  onCapture: () => void;
}) {
  const { t } = useLanguage();
  const tabs = [
    { id: "home", label: "홈", icon: HomeIcon },
    { id: "explore", label: "탐색", icon: Compass },
    { id: "capture", label: "촬영", icon: Camera },
    { id: "challenges", label: "챌린지", icon: Trophy },
    { id: "my", label: "MY", icon: UserRound },
  ] as const;
  return (
    <nav className="bottom-nav">
      {tabs.map(({ id, label, icon: Icon }) =>
        id === "capture" ? (
          <button type="button" key={id} className="capture-tab" onClick={onCapture}>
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
