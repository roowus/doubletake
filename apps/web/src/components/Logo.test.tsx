// @vitest-environment jsdom
import { BRAND } from '@doubletake/shared';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { Logo } from './Logo';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('Logo', () => {
  it('draws the master artwork from BRAND, and is decorative next to the wordmark', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    act(() => root.render(<Logo />));

    const img = host.querySelector('img');
    expect(img).not.toBeNull();
    // The path must come from BRAND, never be written into the component: ADR 0035.
    expect(img?.getAttribute('src')).toBe(BRAND.svg);
    expect(img?.getAttribute('aria-hidden')).toBe('true');
    expect(img?.getAttribute('alt')).toBe('');

    act(() => root.unmount());
    host.remove();
  });
});
