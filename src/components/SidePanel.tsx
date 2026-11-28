import { useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { LuX } from 'react-icons/lu';
import { MorphIcon } from './MorphIcon';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { useSwipeDrawer } from '../hooks/useSwipeDrawer';

/** Od tej szerokości panel stoi obok arkusza / edytora (węższy ekran – wysuwa się z boku). */
export const DOCKED_PANEL_QUERY = '(min-width: 1100px)';
const STORAGE_KEY = 'matura-inf:panel-odpowiedzi';

function loadDockedOpen(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== 'zwiniety';
  } catch {
    return true;
  }
}

function saveDockedOpen(open: boolean) {
  try {
    localStorage.setItem(STORAGE_KEY, open ? 'rozwiniety' : 'zwiniety');
  } catch {
    // Brak dostępu do pamięci – panel po prostu nie zapamięta stanu.
  }
}

interface SidePanelProps {
  title: string;
  /** Krótki stan obok tytułu na zakładce (np. „2/4”). */
  badge?: string;
  /** Zawsze szuflada z boku, także na szerokim ekranie (np. wyszukiwarka na telefonie). */
  drawerOnly?: boolean;
  /** Stopka szuflady, np. przycisk „Pokaż wyniki” (dostaje funkcję zsuwającą panel). */
  footer?: (close: () => void) => ReactNode;
  /** Zawartość – albo funkcja dostająca `close` (np. spis treści zsuwa panel po kliknięciu). */
  children: ReactNode | ((close: () => void) => ReactNode);
}

/**
 * Panel odpowiedzi z boku ekranu, który można rozsunąć i zsunąć.
 *
 * - Szeroki ekran: stoi obok arkusza (edytora) w osobnej kolumnie; po zwinięciu
 *   zostaje wąska zakładka, a arkusz dostaje całą szerokość. Stan jest zapamiętywany.
 * - Węższy ekran: wysuwa się z prawej krawędzi nad treścią (bez blokowania strony,
 *   żeby dało się zaznaczać komórki i uruchamiać zapytania) i domyślnie jest zsunięty.
 *
 * Na ekranie dotykowym szufladę wysuwa przesunięcie palcem w lewo, a chowa – w prawo.
 *
 * Zawartość jest zawsze zamontowana; zsunięta jest `inert` (niedostępna z klawiatury).
 */
export function SidePanel({ title, badge, drawerOnly = false, footer, children }: SidePanelProps) {
  const wide = useMediaQuery(DOCKED_PANEL_QUERY);
  const docked = wide && !drawerOnly;
  const [dockedOpen, setDockedOpen] = useState(loadDockedOpen);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const open = docked ? dockedOpen : drawerOpen;
  const bodyId = useId();

  const setOpen = (value: boolean) => {
    if (docked) {
      setDockedOpen(value);
      saveDockedOpen(value);
    } else setDrawerOpen(value);
  };
  const panelRef = useRef<HTMLElement>(null);
  useSwipeDrawer(panelRef, !docked, open, setOpen);

  const panel = (
    <aside
      ref={panelRef}
      className={`side-panel side-panel--${docked ? 'docked' : 'drawer'}`}
      data-open={open || undefined}
      aria-label={title}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open && !docked) {
          event.stopPropagation();
          setOpen(false);
        }
      }}
    >
      <button
        type="button"
        className="side-panel__toggle"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls={bodyId}
        title={open ? `Zsuń panel „${title}”` : `Rozsuń panel „${title}”`}
      >
        <MorphIcon shape={open ? 'chevron-right' : 'chevron-left'} />
        <span className="side-panel__toggle-label">
          {title}
          {badge && <span className="side-panel__badge">{badge}</span>}
        </span>
      </button>
      <div className="side-panel__body" id={bodyId} inert={!open}>
        <header className="side-panel__header">
          <h2>{title}</h2>
          {badge && <span className="side-panel__badge">{badge}</span>}
          <button
            type="button"
            className="icon-button side-panel__close"
            onClick={() => setOpen(false)}
            aria-label={`Zsuń panel „${title}”`}
          >
            <LuX aria-hidden className="icon" />
          </button>
        </header>
        <div className="side-panel__content">
          {typeof children === 'function' ? children(() => setOpen(false)) : children}
        </div>
        {footer && <div className="side-panel__footer">{footer(() => setOpen(false))}</div>}
      </div>
    </aside>
  );
  // Szuflada leży nad wszystkim (także nad nagłówkiem i dolnym paskiem), więc
  // renderujemy ją w <body> – strona zadania ma własny kontekst warstw.
  return docked ? panel : createPortal(panel, document.body);
}
