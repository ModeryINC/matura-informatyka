import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SidePanel } from './SidePanel';

function mockWide(wide: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: wide && query.includes('min-width'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

function touch(target: Element, type: string, x: number, y: number, timeStamp: number) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'touches', {
    value: type === 'touchend' ? [] : [{ clientX: x, clientY: y }],
  });
  Object.defineProperty(event, 'timeStamp', { value: timeStamp });
  fireEvent(target, event);
}

/** Przesunięcie palcem od (x1, y1) do (x2, y2) w ciągu `ms` milisekund. */
function swipe(target: Element, [x1, y1]: number[], [x2, y2]: number[], ms = 500) {
  touch(target, 'touchstart', x1!, y1!, 0);
  touch(target, 'touchmove', (x1! + x2!) / 2, (y1! + y2!) / 2, ms / 2);
  touch(target, 'touchmove', x2!, y2!, ms);
  touch(target, 'touchend', x2!, y2!, ms);
}

const renderPanel = () =>
  render(
    <SidePanel title="Odpowiedzi" badge="1/4">
      <p>Podpunkty</p>
    </SidePanel>,
  );

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('SidePanel', () => {
  it('na węższym ekranie wysuwa się z boku i chowa (także Esc)', async () => {
    mockWide(false);
    renderPanel();
    const panel = screen.getByRole('complementary', { name: 'Odpowiedzi' });
    expect(panel).toHaveClass('side-panel--drawer');
    expect(panel).not.toHaveAttribute('data-open');
    expect(screen.getByText('Podpunkty').closest('[inert]')).not.toBeNull();

    const toggle = screen.getByRole('button', { name: /Odpowiedzi.*1\/4/ });
    await userEvent.click(toggle);
    expect(panel).toHaveAttribute('data-open');
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Podpunkty').closest('[inert]')).toBeNull();

    await userEvent.keyboard('{Escape}');
    expect(panel).not.toHaveAttribute('data-open');
  });

  it('na szerokim ekranie stoi obok i zapamiętuje zwinięcie', async () => {
    mockWide(true);
    const { unmount } = renderPanel();
    const panel = screen.getByRole('complementary', { name: 'Odpowiedzi' });
    expect(panel).toHaveClass('side-panel--docked');
    expect(panel).toHaveAttribute('data-open');

    await userEvent.click(screen.getByRole('button', { name: /Odpowiedzi.*1\/4/ }));
    expect(panel).not.toHaveAttribute('data-open');
    unmount();

    renderPanel();
    expect(screen.getByRole('complementary', { name: 'Odpowiedzi' })).not.toHaveAttribute(
      'data-open',
    );
  });

  it('na dotyku przesunięcie w lewo wysuwa szufladę, a w prawo ją chowa', () => {
    mockWide(false);
    render(
      <>
        <main>
          <p>Treść strony</p>
          <textarea aria-label="Kod" />
        </main>
        <SidePanel title="Odpowiedzi">
          <p>Podpunkty</p>
        </SidePanel>
      </>,
    );
    const panel = screen.getByRole('complementary', { name: 'Odpowiedzi' });
    vi.spyOn(panel, 'getBoundingClientRect').mockReturnValue({ width: 300 } as DOMRect);
    const page = screen.getByText('Treść strony');

    // Ruch w pionie (przewijanie) i w polu tekstowym nie przełącza panelu.
    swipe(page, [300, 100], [280, 400]);
    swipe(screen.getByRole('textbox', { name: 'Kod' }), [300, 100], [50, 100]);
    expect(panel).not.toHaveAttribute('data-open');

    // Za krótko i za wolno – panel wraca na miejsce.
    swipe(page, [300, 100], [250, 100], 1000);
    expect(panel).not.toHaveAttribute('data-open');
    expect(panel).not.toHaveClass('is-dragging');

    swipe(page, [300, 100], [100, 110]);
    expect(panel).toHaveAttribute('data-open');
    expect(panel.style.translate).toBe('');

    // Przesunięcie w lewo przy otwartym panelu nic nie zmienia, w prawo – chowa.
    swipe(screen.getByText('Podpunkty'), [300, 100], [100, 100]);
    expect(panel).toHaveAttribute('data-open');
    swipe(screen.getByText('Podpunkty'), [100, 100], [300, 100]);
    expect(panel).not.toHaveAttribute('data-open');
  });

  it('na szerokim ekranie gest przesuwania nie działa', () => {
    mockWide(true);
    renderPanel();
    const panel = screen.getByRole('complementary', { name: 'Odpowiedzi' });
    swipe(document.body, [300, 100], [100, 100]);
    swipe(document.body, [100, 100], [300, 100]);
    expect(panel).toHaveAttribute('data-open');
  });
});
