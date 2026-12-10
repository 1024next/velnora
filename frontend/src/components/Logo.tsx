type VelnoraMarkProps = {
  size?: number;
  className?: string;
};

/** Gold ribbon mark taken from the Velnora brand artwork. */
export function VelnoraMark({ size = 24, className }: VelnoraMarkProps) {
  return (
    <img
      className={["brand-mark", className].filter(Boolean).join(" ")}
      src="/brand-mark.png"
      alt=""
      width={size}
      height={size}
      draggable={false}
    />
  );
}
