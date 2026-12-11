export type PageScroller = Window | HTMLElement;

export function getPageScroller(): PageScroller {
  return document.querySelector<HTMLElement>(".product-overlay") ?? window;
}

export function getPageScrollY(scroller: PageScroller = getPageScroller()): number {
  return scroller === window ? window.scrollY : (scroller as HTMLElement).scrollTop;
}

export function scrollPageTo(
  top: number,
  behavior: ScrollBehavior = "auto",
  scroller: PageScroller = getPageScroller(),
) {
  scroller.scrollTo({ top, behavior });
}
