/**
 * The CSS `zoom` of the page at `el`. `getBoundingClientRect`, the window size and scrolling count in pixels of the
 * window, and the styles set on `el` count in its own pixels, which the zoom then enlarges.
 */
export const zoomOf = (el: Element) => el.currentCSSZoom || 1;

/** `getBoundingClientRect` in the pixels of `el`'s own styles. */
export function rect(el: Element) {
  const { x, y, width, height } = el.getBoundingClientRect();
  const zoom = zoomOf(el);
  return new DOMRect(x / zoom, y / zoom, width / zoom, height / zoom);
}

/** The size of the window in the pixels of `el`'s own styles. */
export function viewport(el: Element) {
  const zoom = zoomOf(el);
  return { width: innerWidth / zoom, height: innerHeight / zoom };
}
