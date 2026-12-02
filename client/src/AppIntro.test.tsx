import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import { AppIntro } from './components/brand/AppIntro';

describe('AppIntro logo loading animation', () => {
  beforeEach(() => { vi.useFakeTimers(); sessionStorage.clear(); });
  afterEach(() => { vi.useRealTimers(); });

  const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });

  it('renders all 9 logo layers and waits for the app to be ready', () => {
    const { container, rerender } = render(<AppIntro ready={false} force />);
    expect(container.querySelectorAll('.layer')).toHaveLength(9);
    advance(2600);   // image-load fallback (jsdom never loads images) -> animation starts
    advance(5000);
    // animation finished but app still loading -> intro stays, bar capped below 100%
    expect(screen.getByTestId('app-intro')).toBeTruthy();
    const bar = screen.getByRole('progressbar');
    expect(Number(bar.getAttribute('aria-valuenow'))).toBeLessThan(100);

    rerender(<AppIntro ready force />);
    advance(200);
    expect(screen.getByTestId('app-intro').className).toContain('exit');
    advance(600);
    expect(screen.queryByTestId('app-intro')).toBeNull();
    expect(sessionStorage.getItem('cb_intro_shown')).toBe('1');
  });

  it('can be skipped with a tap', () => {
    render(<AppIntro ready={false} force />);
    fireEvent.click(screen.getByTestId('app-intro'));
    advance(600);
    expect(screen.queryByTestId('app-intro')).toBeNull();
  });

  it('never blocks the app longer than ~12.5 seconds (2.5 s image wait + 10 s)', () => {
    render(<AppIntro ready={false} force />);
    advance(2600);
    advance(10200);
    advance(600);
    expect(screen.queryByTestId('app-intro')).toBeNull();
  });

  it('does not show again in the same session (non-forced)', () => {
    sessionStorage.setItem('cb_intro_shown', '1');
    render(<AppIntro ready />);
    expect(screen.queryByTestId('app-intro')).toBeNull();
  });
});
