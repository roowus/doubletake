// @vitest-environment jsdom

import { describe, expect, it } from 'vitest';
import { ApiError, fetchWithRetry, OFFLINE_MESSAGE } from './api';

const networkDown = () => Promise.reject(new TypeError('Failed to fetch'));

describe('fetchWithRetry', () => {
  it('retries a GET while the network is down and returns the first response', async () => {
    let calls = 0;
    const impl = (() => {
      calls++;
      return calls < 3 ? networkDown() : Promise.resolve(new Response('{}', { status: 200 }));
    }) as typeof fetch;
    const res = await fetchWithRetry('/api/status', { method: 'GET' }, impl, [1, 1]);
    expect(res.status).toBe(200);
    expect(calls).toBe(3);
  });

  it('gives up with a readable offline ApiError(0) after the retries', async () => {
    let calls = 0;
    const impl = (() => {
      calls++;
      return networkDown();
    }) as typeof fetch;
    const err = await fetchWithRetry('/api/status', { method: 'GET' }, impl, [1, 1]).catch(
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(0);
    expect((err as ApiError).message).toBe(OFFLINE_MESSAGE);
    expect(calls).toBe(3);
  });

  it('never retries a non-GET (an ingest must not be sent twice)', async () => {
    let calls = 0;
    const impl = (() => {
      calls++;
      return networkDown();
    }) as typeof fetch;
    const err = await fetchWithRetry('/api/ingest', { method: 'POST' }, impl, [1, 1]).catch(
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(ApiError);
    expect(calls).toBe(1);
  });

  it('passes HTTP error responses through untouched', async () => {
    const impl = (() => Promise.resolve(new Response('nope', { status: 404 }))) as typeof fetch;
    const res = await fetchWithRetry('/api/x', { method: 'GET' }, impl, [1]);
    expect(res.status).toBe(404);
  });
});

describe('the asking screen width (ADR 0037)', () => {
  /** Capture the body of the one request `api` makes, with `window.innerWidth` set. */
  const posted = async (width: number, run: () => Promise<unknown>): Promise<unknown> => {
    const seen: unknown[] = [];
    const original = globalThis.fetch;
    globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
      seen.push(init?.body === undefined ? undefined : JSON.parse(String(init.body)));
      return new Response(JSON.stringify({ runId: 'r1' }), { status: 200 });
    }) as typeof fetch;
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
    try {
      await run();
    } finally {
      globalThis.fetch = original;
    }
    return seen[0];
  };

  it('sends the width from a phone and sends nothing from a desktop', async () => {
    const { api } = await import('./api');
    expect(await posted(390, () => api.sendMessage('c1', 'why?'))).toMatchObject({
      content: 'why?',
      viewport: { width: 390 },
    });
    expect(await posted(1280, () => api.sendMessage('c1', 'why?'))).toEqual({ content: 'why?' });
  });
});
