import { useEffect, useRef, useState } from "react";

export function SmartImage({
  src,
  alt,
  className = "",
  width = 800,
  height = 800,
  loading = "lazy",
  onClick,
  style,
}: {
  src?: string;
  alt: string;
  className?: string;
  width?: number;
  height?: number;
  loading?: "eager" | "lazy";
  onClick?: () => void;
  style?: React.CSSProperties;
}) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [src]);

  return (
    <span className={`smart-img-wrap ${className}`} style={style} onClick={onClick}>
      {!loaded && !failed ? <span className="smart-img-skeleton" aria-hidden="true" /> : null}
      {src && !failed ? (
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          width={width}
          height={height}
          loading={loading}
          decoding="async"
          className={`smart-img${loaded ? " is-loaded" : ""}`}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
        />
      ) : null}
    </span>
  );
}
