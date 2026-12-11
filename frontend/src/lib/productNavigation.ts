import { useCallback } from "react";
import { useLocation, useNavigate, type Location } from "react-router-dom";

interface ProductRouteState {
  backgroundLocation?: Location;
}

export function useProductNavigation() {
  const navigate = useNavigate();
  const location = useLocation();

  return useCallback((productId: string, sourceImage?: HTMLImageElement | null) => {
    const state = location.state as ProductRouteState | null;
    const backgroundLocation = state?.backgroundLocation ??
      (location.pathname.startsWith("/product/") ? undefined : location);
    const options = backgroundLocation
      ? { state: { backgroundLocation }, flushSync: true }
      : { flushSync: true };
    const transitionDocument = document as Document & {
      startViewTransition?: (callback: () => void) => { finished?: Promise<void> };
    };

    if (sourceImage && transitionDocument.startViewTransition) {
      sourceImage.style.viewTransitionName = "product-hero-image";
      try {
        transitionDocument.startViewTransition(() => {
          sourceImage.style.viewTransitionName = "none";
          navigate(`/product/${encodeURIComponent(productId)}`, options);
        });
        return;
      } catch {
        sourceImage.style.viewTransitionName = "none";
      }
    }
    navigate(`/product/${encodeURIComponent(productId)}`, options);
  }, [location, navigate]);
}
