import { useEffect } from "react";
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
          aria-label={t("common.close")}
          onClick={onClose}
        >
          <Icon name="x" size={20} />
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
      </div>
    </div>,
    document.body,
  );
}
