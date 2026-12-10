import { useEffect, useRef, useState } from "react";

const loadedImageSources = new Set<string>();

function responsiveSourceSet(src?: string) {
  if (!src) return undefined;
  try {
    const url = new URL(src);
    if (url.hostname !== "picsum.photos") return undefined;
    const match = url.pathname.match(/^\/seed\/(.+)\/\d+\/\d+$/);
    if (!match) return undefined;
    const base = `${url.origin}/seed/${match[1]}`;
    return `${base}/400/400${url.search} 400w, ${base}/800/800${url.search} 800w`;
  } catch {
    return undefined;
  }
}

function rememberLoadedSource(src: string) {
  loadedImageSources.delete(src);
  loadedImageSources.add(src);
  if (loadedImageSources.size > 400) {
    const oldest = loadedImageSources.values().next().value;
    if (oldest) loadedImageSources.delete(oldest);
  }
}

export function SmartImage({
  src,
  alt,
  className = "",
  width = 800,
  height = 800,
  loading = "lazy",
  fetchPriority,
  sizes,
  onClick,
  style,
}: {
  src?: string;
  alt: string;
  className?: string;
  width?: number;
  height?: number;
  loading?: "eager" | "lazy";
  fetchPriority?: "high" | "low" | "auto";
  sizes?: string;
  onClick?: () => void;
  style?: React.CSSProperties;
}) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [imageState, setImageState] = useState(() => ({
    src,
    loaded: Boolean(src && loadedImageSources.has(src)),
    failed: false,
  }));
  const stateMatchesSrc = imageState.src === src;
  const loaded = stateMatchesSrc
    ? imageState.loaded || Boolean(src && loadedImageSources.has(src))
    : Boolean(src && loadedImageSources.has(src));
  const failed = stateMatchesSrc && imageState.failed;

  useEffect(() => {
    if (!src) {
      setImageState({ src, loaded: false, failed: false });
      return;
    }
    if (loadedImageSources.has(src)) {
      setImageState({ src, loaded: true, failed: false });
      return;
    }
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      rememberLoadedSource(src);
      setImageState({ src, loaded: true, failed: false });
      return;
    }
    setImageState({ src, loaded: false, failed: false });
  }, [src]);

  return (
    <span className={`smart-img-wrap ${className}`} style={style} onClick={onClick}>
      {!loaded && !failed ? <span className="smart-img-skeleton" aria-hidden="true" /> : null}
      {src && !failed ? (
        <img
          ref={imgRef}
          src={src}
          srcSet={responsiveSourceSet(src)}
          sizes={sizes}
          alt={alt}
          width={width}
          height={height}
          loading={loading}
          fetchPriority={fetchPriority}
          decoding="async"
          className={`smart-img${loaded ? " is-loaded" : ""}`}
          onLoad={() => {
            if (src) rememberLoadedSource(src);
            setImageState({ src, loaded: true, failed: false });
          }}
          onError={() => setImageState({ src, loaded: false, failed: true })}
        />
      ) : null}
    </span>
  );
}
