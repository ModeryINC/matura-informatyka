import { useEffect, useRef, type RefObject } from 'react';

/** Ruch palca (px), po którym rozstrzygamy, czy gest jest poziomy. */
const SLOP = 10;
/** Prędkość (px/ms), od której krótkie „machnięcie” wystarcza do przełączenia. */
const FLICK = 0.4;

/**
 * Elementy z własną obsługą dotyku: pola tekstowe, edytor kodu, arkusz kalkulacyjny,
 * suwaki i otwarte okna dialogowe – tam przesuwanie palcem nie przełącza panelu.
 */
const IGNORED =
  'input, textarea, select, [contenteditable], .cm-editor, .xl-sheet__frame, dialog[open]';

/** Czy któryś przodek (do `root`) da się jeszcze przewinąć w poziomie w stronę gestu. */
function scrollsHorizontally(from: Element | null, dx: number): boolean {
  for (let el = from; el && el !== document.body; el = el.parentElement) {
    if (el.scrollWidth <= el.clientWidth + 1) continue;
    const overflow = getComputedStyle(el).overflowX;
    if (overflow !== 'auto' && overflow !== 'scroll') continue;
    // Palec w lewo przewija treść w prawo (i odwrotnie).
    if (dx < 0 && el.scrollLeft + el.clientWidth < el.scrollWidth - 1) return true;
    if (dx > 0 && el.scrollLeft > 0) return true;
  }
  return false;
}

/**
 * Gest przesuwania dla szuflady z prawej krawędzi (ekrany dotykowe): palec w lewo
 * wysuwa panel, w prawo – chowa. Podczas gestu panel idzie za palcem (klasa
 * `is-dragging` wyłącza przejście), a po puszczeniu domyka się albo wraca,
 * zależnie od przebytej drogi i prędkości.
 */
export function useSwipeDrawer(
  panel: RefObject<HTMLElement | null>,
  enabled: boolean,
  open: boolean,
  setOpen: (open: boolean) => void,
) {
  const state = useRef({ open, setOpen });
  useEffect(() => {
    state.current = { open, setOpen };
  });

  useEffect(() => {
    if (!enabled) return;
    let start: { x: number; y: number; time: number; target: Element | null } | null = null;
    let dragging: boolean | null = null;
    let width = 0;
    let lastDx = 0;

    const reset = () => {
      const el = panel.current;
      if (el) {
        el.classList.remove('is-dragging');
        el.style.translate = '';
      }
      start = null;
      dragging = null;
      lastDx = 0;
    };

    const onStart = (event: TouchEvent) => {
      const touch = event.touches[0];
      const target = event.target instanceof Element ? event.target : null;
      if (event.touches.length !== 1 || !touch || target?.closest(IGNORED)) {
        start = null;
        return;
      }
      start = { x: touch.clientX, y: touch.clientY, time: event.timeStamp, target };
      dragging = null;
    };

    const onMove = (event: TouchEvent) => {
      const touch = event.touches[0];
      const el = panel.current;
      if (!start || !touch || !el) return;
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (dragging === null) {
        if (Math.hypot(dx, dy) < SLOP) return;
        const wantsToggle = state.current.open ? dx > 0 : dx < 0;
        dragging =
          Math.abs(dx) > Math.abs(dy) * 1.5 &&
          wantsToggle &&
          !scrollsHorizontally(start.target, dx) &&
          // Zamknięty panel wysuwamy tylko gestem na stronie, nie z jego zakładki.
          (state.current.open || !el.contains(start.target));
        if (!dragging) {
          start = null;
          return;
        }
        width = el.getBoundingClientRect().width;
        el.classList.add('is-dragging');
      }
      event.preventDefault();
      lastDx = dx;
      const offset = state.current.open
        ? Math.max(0, Math.min(width, dx))
        : Math.max(0, Math.min(width, width + dx));
      el.style.translate = `${offset}px 0`;
    };

    const onEnd = (event: TouchEvent) => {
      if (!start || !dragging) {
        start = null;
        return;
      }
      const velocity = lastDx / Math.max(1, event.timeStamp - start.time);
      const distance = Math.abs(lastDx);
      const wasOpen = state.current.open;
      reset();
      if (distance > width * 0.3 || Math.abs(velocity) > FLICK) state.current.setOpen(!wasOpen);
    };

    document.addEventListener('touchstart', onStart, { passive: true });
    document.addEventListener('touchmove', onMove, { passive: false });
    document.addEventListener('touchend', onEnd);
    document.addEventListener('touchcancel', reset);
    return () => {
      reset();
      document.removeEventListener('touchstart', onStart);
      document.removeEventListener('touchmove', onMove);
      document.removeEventListener('touchend', onEnd);
      document.removeEventListener('touchcancel', reset);
    };
  }, [enabled, panel]);
}
