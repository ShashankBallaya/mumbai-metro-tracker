/** Runs `fn` once the page is on screen: after the next frame, and for a page drawn ahead of time, once it is opened. */
export const afterPaint = (fn: () => void) => requestAnimationFrame(() => setTimeout(fn, 0));
