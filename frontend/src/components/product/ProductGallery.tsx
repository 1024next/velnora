import { useRef, useState } from "react";
import { Icon } from "../Icon";
import { SmartImage } from "../SmartImage";

export function ProductGallery({
  images,
  alt,
  onOpenLightbox,
}: {
  images: string[];
  alt: string;
  onOpenLightbox: (index: number) => void;
}) {
  const galleryRef = useRef<HTMLDivElement>(null);
  const [slideIndex, setSlideIndex] = useState(0);

  const jumpToSlide = (idx: number) => {
    const el = galleryRef.current;
    if (!el) return;
    el.scrollTo({ left: idx * el.clientWidth, behavior: "smooth" });
    setSlideIndex(idx);
  };

  const onGalleryScroll = () => {
    const el = galleryRef.current;
    if (!el || el.clientWidth <= 0) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    if (idx !== slideIndex && idx >= 0 && idx < images.length) {
      setSlideIndex(idx);
    }
  };

  return (
    <div className="pdp-carousel-wrap">
      <div ref={galleryRef} className="pdp-gallery" onScroll={onGalleryScroll}>
        {images.map((src, idx) => (
          <div key={src} className="pdp-slide">
            <SmartImage
              src={src}
              alt={`${alt} ${idx + 1}`}
              width={800}
              height={600}
              loading={idx === 0 ? "eager" : "lazy"}
              fetchPriority={idx === 0 ? "high" : "auto"}
              sizes="100vw"
              style={{
                width: "100%",
                height: "100%",
                cursor: "zoom-in",
                viewTransitionName: idx === 0 ? "product-hero-image" : undefined,
              }}
              onClick={() => onOpenLightbox(idx)}
            />
          </div>
        ))}
      </div>

      {slideIndex > 0 ? (
        <button
          type="button"
          className="pdp-nav-arrow left pressable"
          aria-label="Previous image"
          onClick={(e) => {
            e.stopPropagation();
            jumpToSlide(slideIndex - 1);
          }}
        >
          <Icon name="back" size={18} />
        </button>
      ) : null}

      {slideIndex < images.length - 1 ? (
        <button
          type="button"
          className="pdp-nav-arrow right pressable"
          aria-label="Next image"
          onClick={(e) => {
            e.stopPropagation();
            jumpToSlide(slideIndex + 1);
          }}
        >
          <Icon name="chevron" size={18} />
        </button>
      ) : null}

      {images.length > 1 ? (
        <div className="pdp-dots" role="group" aria-label="Product images">
          {images.map((src, idx) => (
            <button
              key={src}
              type="button"
              aria-label={`Image ${idx + 1}`}
              className={`pdp-dot${idx === slideIndex ? " active" : ""}`}
              onClick={() => jumpToSlide(idx)}
            />
          ))}
        </div>
      ) : null}

      <span className="pdp-counter">
        {slideIndex + 1} / {images.length}
      </span>
    </div>
  );
}
