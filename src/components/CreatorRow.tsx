import { ChevronRight } from "lucide-react";

import { useLanguage } from "../i18n/language";
import type { Creator } from "../types";

export function CreatorRow({
  creator,
  onOpenProfile,
}: {
  creator: Creator;
  onOpenProfile: (creator: Creator) => void;
}) {
  const { t } = useLanguage();
  return (
    <button type="button" className="creator-row" onClick={() => onOpenProfile(creator)}>
      <img src={creator.image} alt="" />
      <span>
        <strong>{creator.name}</strong>
        <small>
          {creator.handle} {t("· 팔로워")} {creator.followers}
        </small>
      </span>
      <ChevronRight size={18} aria-hidden="true" />
    </button>
  );
}
