import type { ReactNode } from "react";

export function IconButton({
  children,
  label,
  onClick,
  className = "",
  expanded,
  controls,
}: {
  children: ReactNode;
  label: string;
  onClick?: () => void;
  className?: string;
  expanded?: boolean;
  controls?: string;
}) {
  return (
    <button
      type="button"
      className={`icon-button ${className}`}
      aria-label={label}
      aria-expanded={expanded}
      aria-controls={controls}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
