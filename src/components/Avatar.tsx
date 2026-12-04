import { UserRound } from "lucide-react";

export function Avatar({
  src,
  size,
  ring = false,
  className,
  label,
}: {
  src?: string | null;
  size: number;
  ring?: boolean;
  className?: string;
  label?: string;
}) {
  return (
    <span
      className={["avatar", ring && "avatar-ring", className].filter(Boolean).join(" ")}
      style={{ width: size, height: size }}
      aria-hidden={label ? undefined : true}
    >
      <span>
        {src && (
          <img
            key={src}
            src={src}
            alt={label ?? ""}
            loading="lazy"
            onError={(event) => {
              event.currentTarget.hidden = true;
            }}
          />
        )}
        <UserRound role={label ? "img" : undefined} aria-label={label} aria-hidden={!label} />
      </span>
    </span>
  );
}
