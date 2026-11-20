import { WifiOff } from "lucide-react";

import { usePwa } from "../state/PwaProvider";

export function PwaStatus() {
  const { online } = usePwa();
  if (online) return null;

  return (
    <output className="pwa-offline">
      <WifiOff size={16} aria-hidden="true" />
      <span>오프라인이에요. 일부 콘텐츠가 표시되지 않을 수 있어요.</span>
    </output>
  );
}
