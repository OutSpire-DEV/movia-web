export function Logo({ small = false }: { small?: boolean }) {
  return (
    <div className={`logo ${small ? "logo-small" : ""}`} role="img" aria-label="MOVIA">
      MOVI<span>A</span>
    </div>
  );
}
