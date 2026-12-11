import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useI18n } from "../../lib/i18n";
import { Icon } from "../Icon";

export function ProductLightbox({
  images,
  alt,
  index,
  onChange,
  onClose,
}: {
  images: string[];
  alt: string;
  index: number | null;
  onChange: (next: number) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const touchStart = useRef<{ x: number; y: number; horizontal: boolean } | null>(null);
  const pendingIndex = useRef<number | null>(null);
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (index === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft") onChange(Math.max(0, index - 1));
      else if (e.key === "ArrowRight") onChange(Math.min(images.length - 1, index + 1));
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [index, images.length, onChange, onClose]);

  if (index === null) return null;

  return createPortal(
    <div
      className="pdp-lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={alt}
      onClick={onClose}
    >
      <div className="pdp-lightbox-top" onClick={(e) => e.stopPropagation()}>
        <span className="pdp-lightbox-count">
          {index + 1} / {images.length}
        </span>
        <button
          type="button"
          className="pdp-lightbox-close pressable"
          aria-label={t("common.back")}
          onClick={onClose}
        >
          <Icon name="back" size={20} />
        </button>
      </div>
      <div className="pdp-lightbox-stage">
        {index > 0 ? (
          <button
            type="button"
            className="pdp-lightbox-nav left pressable"
            aria-label="Previous image"
            onClick={(e) => {
              e.stopPropagation();
              onChange(Math.max(0, index - 1));
            }}
          >
            <Icon name="back" size={18} />
          </button>
        ) : null}
        <img
          className="pdp-lightbox-img"
          src={images[index]}
          alt={`${alt} ${index + 1}`}
          onClick={(e) => e.stopPropagation()}
        />
        <div
          className={`pdp-lightbox-track${dragging ? " is-dragging" : ""}`}
          style={{
            width: `${images.length * 100}vw`,
            transform: `translate3d(calc(-${index * 100}vw + ${dragX}px), 0, 0)`,
          }}
          onTransitionEnd={(event) => {
            if (event.propertyName !== "transform" || pendingIndex.current === null) return;
            const next = pendingIndex.current;
            pendingIndex.current = null;
            onChange(next);
            setDragX(0);
          }}
        >
          {images.map((image, imageIndex) => {
            return (
              <div className="pdp-lightbox-slide" key={`${image}:${imageIndex}`}>
                <img
                  src={image}
                  alt={`${alt} ${imageIndex + 1}`}
                  draggable={false}
                  loading={Math.abs(imageIndex - index) <= 1 ? "eager" : "lazy"}
                />
              </div>
            );
          })}
        </div>
        {index < images.length - 1 ? (
          <button
            type="button"
            className="pdp-lightbox-nav right pressable"
            aria-label="Next image"
            onClick={(e) => {
              e.stopPropagation();
              onChange(Math.min(images.length - 1, index + 1));
            }}
          >
            <Icon name="chevron" size={18} />
          </button>
        ) : null}
        <div
          className="pdp-lightbox-swipe-area"
          onClick={(event) => event.stopPropagation()}
          onTouchStart={(event) => {
            const touch = event.changedTouches[0];
            touchStart.current = { x: touch.clientX, y: touch.clientY, horizontal: false };
            pendingIndex.current = null;
            setDragging(true);
            setDragX(0);
          }}
          onTouchMove={(event) => {
            const start = touchStart.current;
            if (!start) return;
            const touch = event.changedTouches[0];
            const dx = touch.clientX - start.x;
            const dy = touch.clientY - start.y;
            if (!start.horizontal && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) {
              start.horizontal = true;
            }
            if (!start.horizontal) return;
            const atEdge = (dx > 0 && index === 0) || (dx < 0 && index === images.length - 1);
            setDragX(atEdge ? dx * 0.28 : dx);
          }}
          onTouchEnd={(event) => {
            const start = touchStart.current;
            touchStart.current = null;
            if (!start || !start.horizontal) {
              setDragging(false);
              setDragX(0);
              return;
            }
            const touch = event.changedTouches[0];
            const dx = touch.clientX - start.x;
            const threshold = Math.max(56, window.innerWidth * 0.18);
            const next = dx < 0 ? index + 1 : index - 1;
            if (Math.abs(dx) >= threshold && next >= 0 && next < images.length) {
              pendingIndex.current = next;
              setDragging(false);
              setDragX(dx < 0 ? -window.innerWidth : window.innerWidth);
            } else {
              setDragging(false);
              setDragX(0);
            }
          }}
          onTouchCancel={() => {
            touchStart.current = null;
            pendingIndex.current = null;
            setDragging(false);
            setDragX(0);
          }}
        />
      </div>
      <div className="pdp-lightbox-bottom" onClick={(event) => event.stopPropagation()}>
        <div className="pdp-lightbox-thumbnails" aria-label={alt}>
          {images.map((image, imageIndex) => (
            <button
              type="button"
              key={`${image}:${imageIndex}`}
              className={`pdp-lightbox-thumb${imageIndex === index ? " active" : ""}`}
              aria-label={`${imageIndex + 1} / ${images.length}`}
              aria-current={imageIndex === index ? "true" : undefined}
              onClick={() => onChange(imageIndex)}
            >
              <img src={image} alt="" loading="lazy" />
            </button>
          ))}
        </div>
        <span className="pdp-lightbox-bottom-count">
          {index + 1}/{images.length}
        </span>
      </div>
    </div>,
    document.body,
  );
}
