import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";

import { useLanguage } from "../i18n/language";
import { IconButton } from "./IconButton";
import { Logo } from "./Logo";

export function Header({
  title,
  back,
  right,
}: {
  title?: string;
  back?: () => void;
  right?: ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <header className="app-header">
      <div>
        {back ? (
          <IconButton className="icon-button-plain" label={t("뒤로")} onClick={back}>
            <ArrowLeft size={22} />
          </IconButton>
        ) : (
          <Logo small />
        )}
      </div>
      {title && <h1>{title}</h1>}
      <div className="header-right">{right}</div>
    </header>
  );
}
