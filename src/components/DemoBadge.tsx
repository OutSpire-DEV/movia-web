import { useLanguage } from "../i18n/language";
export function DemoBadge() {
  const { t } = useLanguage();
  return <span className="demo-badge">{t("DEMO DATA")}</span>;
}
