import type { Answer, ExtractionDto } from '@doubletake/shared';
import { Claims, citedCount, Drawer, SourcesReport, tally } from './Answer';

/** What each extraction kind is called on the page (mirrors AnswerTabs' source chips). */
const KIND_LABEL: Record<string, string> = {
  caption: 'Caption',
  transcript: 'Transcript',
  ocr: 'On-screen text',
  frame_description: 'Frames',
  comments: 'Comments',
  thread: 'Thread',
  page_text: 'Page text',
};

/** Caption first: it is the author's own words about the post, the rest is derived from it. */
const ORDER = [
  'caption',
  'transcript',
  'ocr',
  'page_text',
  'frame_description',
  'comments',
  'thread',
];

/**
 * Everything under an answer that you consult rather than read (ADR 0037): what was checked,
 * what it was checked against, and the shared post in its own words.
 *
 * All three used to print open, which meant every finished page ended in a wall of claim rows,
 * URLs and a caption longer than the answer. They are one row each now, and the row says what
 * is inside — the number of claims and their verdicts, how many sources, which extractions the
 * brain actually had — so nothing is hidden so far that you have to open a drawer to find out
 * whether it is worth opening.
 */
export function AnswerDrawers({
  claims,
  extractions,
  fallbackTitle,
}: {
  claims: Answer['claims'];
  extractions: ExtractionDto[];
  /** The share's own title, used when no caption was extracted. */
  fallbackTitle: string;
}) {
  const sources = citedCount(claims);
  const rows = extractions
    .filter((e) => e.text.trim().length > 0)
    .sort((a, b) => idx(a.kind) - idx(b.kind));
  const bodyCounts = rows
    .map((e) => KIND_LABEL[e.kind] ?? e.kind)
    .filter((label, i, all) => all.indexOf(label) === i)
    .map((label) => label.toLowerCase());
  const originalTally =
    bodyCounts.length > 0 ? bodyCounts.join(', ') : fallbackTitle ? 'the post' : null;

  return (
    <div className="drawers">
      {claims.length > 0 && (
        <Drawer title="Claims" id="answer-claims" tally={tally(claims)}>
          <Claims claims={claims} />
        </Drawer>
      )}
      <Drawer title="Sources" tally={sources > 0 ? `${sources} cited` : 'none cited'}>
        <SourcesReport claims={claims} />
      </Drawer>
      {(rows.length > 0 || fallbackTitle) && (
        <Drawer title="Original post" tally={originalTally ?? undefined}>
          {rows.length === 0 ? (
            <>
              <div className="orig-label">As shared</div>
              <p className="orig-text">{fallbackTitle}</p>
            </>
          ) : (
            rows.map((e) => (
              <div key={e.id}>
                <div className="orig-label">{KIND_LABEL[e.kind] ?? e.kind}</div>
                <p className="orig-text">{e.text}</p>
              </div>
            ))
          )}
        </Drawer>
      )}
    </div>
  );
}

function idx(kind: string): number {
  const i = ORDER.indexOf(kind);
  return i === -1 ? ORDER.length : i;
}
