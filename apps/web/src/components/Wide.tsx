import { type ReactNode, useEffect, useRef, useState } from 'react';

type Overflow = 'none' | 'more' | 'end';

/**
 * A wrapper for blocks that may be wider than the column: tables, code, charts, diagrams.
 *
 * It exists because a table that scrolls sideways gives no sign that it does. On a phone the
 * clipped column just stops mid-word and the rest of the data is invisible. When the child
 * actually overflows, this draws a fade over the right edge and a small "scroll →" hint, and
 * removes both at the end of the run so the hint never lies.
 *
 * While it overflows the child also becomes a tab stop: a scrollable region has to be reachable
 * without a mouse (WCAG 2.1.1), and a browser will not do that for you.
 *
 * The scroll container is the child itself (`.md table` and `.md pre` already scroll), so the
 * fade can sit on this wrapper and stay put while the content moves under it.
 */
export function Wide({ children }: { children: ReactNode }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState<Overflow>('none');

  useEffect(() => {
    const box = wrap.current;
    const scroller = box?.firstElementChild as HTMLElement | null;
    if (!box || !scroller) return;
    let last: Overflow = 'none';
    const sync = () => {
      const scrolls = scroller.scrollWidth - scroller.clientWidth > 2;
      const atEnd = scroller.scrollLeft + scroller.clientWidth >= scroller.scrollWidth - 2;
      const next: Overflow = scrolls ? (atEnd ? 'end' : 'more') : 'none';
      if (scrolls) scroller.tabIndex = 0;
      else scroller.removeAttribute('tabindex');
      // Only re-render on a real change; scroll fires on every frame.
      if (next !== last) {
        last = next;
        setOver(next);
      }
    };
    sync();
    scroller.addEventListener('scroll', sync, { passive: true });
    const ro = new ResizeObserver(sync);
    ro.observe(scroller);
    // Figtree changes glyph widths after first paint, which can turn an overflowing table into a
    // fitting one (or the reverse). Re-measure once the fonts land.
    document.fonts?.ready.then(sync).catch(() => {});
    return () => {
      scroller.removeEventListener('scroll', sync);
      ro.disconnect();
    };
  }, []);

  return (
    <div className={`wide ${over}`} ref={wrap}>
      {children}
      {over === 'more' && (
        <span className="wide-hint" aria-hidden="true">
          scroll <span className="wide-arrow">→</span>
        </span>
      )}
    </div>
  );
}
