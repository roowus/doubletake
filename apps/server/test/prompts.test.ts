import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseAnswerBlock } from '@doubletake/shared';
import { describe, expect, it } from 'vitest';
import { renderBrief, renderFollowUp, SYSTEM_FRAMING } from '../src/brains/prompts.js';

const fixture = readFileSync(resolve(import.meta.dirname, 'fixtures/rich-answer.md'), 'utf8');

describe('SYSTEM_FRAMING', () => {
  it('documents the three drawn fences and keeps the text-first rule', () => {
    for (const fence of ['`chart`', '`mermaid`', '`svg`', '`answer`']) {
      expect(SYSTEM_FRAMING).toContain(`tagged ${fence}`);
    }
    expect(SYSTEM_FRAMING).toContain('never put essential facts only in the picture');
    // The chart spec the web renderer validates against (packages/shared/src/chart.ts).
    expect(SYSTEM_FRAMING).toContain('"type":"bar"|"line"|"pie"');
    expect(SYSTEM_FRAMING).toContain('"type":"stat"');
    // The page is headed with the brain's own title, not the post's caption (ADR 0037).
    expect(SYSTEM_FRAMING).toContain('"title": string');
    // The reader's screen size changes which blocks make sense (ADR 0037).
    expect(SYSTEM_FRAMING).toMatch(/Match the layout to the reading screen/);
    expect(SYSTEM_FRAMING).toMatch(/no hashtags/);
    expect(SYSTEM_FRAMING).toMatch(/no click directives/);
  });

  it('forbids answering "I don\'t know" without searching and asks for a worth-it judgement', () => {
    expect(SYSTEM_FRAMING).toMatch(
      /Never answer "I don't know what X is" while a search tool is available/,
    );
    expect(SYSTEM_FRAMING).toContain('is it practical, is it necessary, is it worth the cost');
    expect(SYSTEM_FRAMING).toContain('"Worth it?"');
  });

  it('ships a fixture answer that exercises table, chart, mermaid and the answer block', () => {
    expect(fixture).toMatch(/^\| Sensor \|/m);
    expect(fixture).toContain('```chart\n{"type":"bar"');
    expect(fixture).toContain('```mermaid\nflowchart TD');
    const { text, structured } = parseAnswerBlock(fixture);
    expect(structured?.entities.map((e) => e.kind)).toEqual(['product', 'product']);
    expect(structured?.title).toBe('Osmo Pocket 3 vs Ace Pro 2 for a travel trip');
    expect(text).not.toContain('```answer');
    expect(text).toContain('```mermaid');
  });
});

describe('renderFollowUp', () => {
  const chat = {
    chatId: 'c1',
    history: [{ role: 'user' as const, content: 'what is this' }],
    brief: {
      systemFraming: SYSTEM_FRAMING,
      untrusted: [],
      note: null,
      focus: 'whole',
      questionType: 'other' as const,
      outputTemplate: '',
      localContextHints: [],
      sourceUrl: null,
      title: null,
    },
  };

  it('tells the model to search unknown terms instead of saying it does not know (both paths)', () => {
    for (const resume of [true, false]) {
      const p = renderFollowUp(chat, 'is grill me any good?', resume);
      expect(p).toMatch(
        /never reply that you do not know what something is without having searched/,
      );
      expect(p).not.toMatch(/Answer from what you know\./);
    }
  });

  it('states the real search budget in the non-resume path, not "not available"', () => {
    const p = renderFollowUp(chat, 'q', false);
    expect(p).toContain('Web search: up to 2 searches.');
    expect(p).not.toContain('Web search: not available');
    const custom = renderFollowUp(chat, 'q', false, {
      webSearch: true,
      webFetch: false,
      maxSearches: 5,
      maxFetches: 0,
      readRoots: [],
      readDeny: [],
      maxReadBytes: 0,
      writeRoot: null,
    });
    expect(custom).toContain('Web search: up to 5 searches.');
  });
});

describe('the asking screen (ADR 0037)', () => {
  const brief = (viewport?: number) => ({
    systemFraming: SYSTEM_FRAMING,
    untrusted: [],
    note: null,
    focus: 'whole',
    questionType: 'compare' as const,
    outputTemplate: 'compare them',
    localContextHints: [],
    sourceUrl: null,
    title: null,
    ...(viewport === undefined ? {} : { viewport }),
  });
  const policy = {
    webSearch: true,
    webFetch: true,
    maxSearches: 3,
    maxFetches: 3,
    readRoots: [],
    readDeny: [],
    maxReadBytes: 0,
    writeRoot: null,
  };

  it('names the width when the screen is narrow', () => {
    const p = renderBrief(brief(390), policy, 'standard');
    expect(p).toContain('## Where it will be read');
    expect(p).toContain('390 CSS px');
  });

  it('says nothing about layout when no narrow screen was reported', () => {
    expect(renderBrief(brief(), policy, 'standard')).not.toContain('Where it will be read');
    // A wide screen is not narrow: the brief stays silent rather than saying "wide".
    expect(renderBrief(brief(1280), policy, 'standard')).not.toContain('Where it will be read');
  });
});
