import type { CollectionDto, EntityKind } from '@doubletake/shared';
import { useEffect, useState } from 'react';
import { api } from '../api';
import { Icon, type IconName } from '../components/Icon';
import { useLive } from '../live';
import { Link } from '../router';
import { entityCount } from './Library';

/**
 * Library → Things: one tile per entity kind, plus the two views that cut across kinds.
 * Counts come from the seeded `entity:<kind>` auto collections, so the page costs one request
 * beyond the shell and never has to walk every entity. Zero-count kinds stay visible but quiet,
 * so the owner learns what can land here instead of seeing the grid change shape over time.
 */

const KIND_TILES: { kind: EntityKind; label: string; icon: IconName }[] = [
  { kind: 'place', label: 'Places', icon: 'map-pin' },
  { kind: 'recipe', label: 'Recipes', icon: 'utensils' },
  { kind: 'product', label: 'Products', icon: 'shopping-bag' },
  { kind: 'tool', label: 'Tools', icon: 'wrench' },
  { kind: 'tip', label: 'Tips', icon: 'lightbulb' },
  { kind: 'media', label: 'Media', icon: 'film' },
  { kind: 'person', label: 'People', icon: 'user' },
  { kind: 'event', label: 'Events', icon: 'calendar' },
];

export function Things() {
  const [cols, setCols] = useState<CollectionDto[] | null>(null);
  const load = () => {
    api
      .collections()
      .then(setCols)
      .catch(() => {});
  };
  useEffect(load, []);
  useLive((e) => {
    if (e.kind === 'chat_updated') load();
  });

  const total = (cols ?? [])
    .filter((c) => c.query.startsWith('entity:'))
    .reduce((n, c) => n + c.count, 0);

  return (
    <div className="page stack loose things-page">
      <div className="page-head">
        <Link to="/library" className="icon-link" aria-label="Back to Library">
          <Icon name="arrow-left" />
        </Link>
        <h1 className="page-title">
          Things
          {cols && <span className="count-badge">{total}</span>}
        </h1>
      </div>
      <p className="lede">
        What your answers named, grouped by what it is. Each one opens as a card with the details
        that matter for that kind.
      </p>
      <ul className="tiles">
        {KIND_TILES.map((t) => {
          const n = entityCount(cols, t.kind);
          return (
            <li key={t.kind}>
              <Link to={`/entities/${t.kind}`} className={n === 0 ? 'tile quiet' : 'tile'}>
                <Icon name={t.icon} size={22} />
                <span className="tile-label">{t.label}</span>
                <span className="tile-count">{n}</span>
              </Link>
            </li>
          );
        })}
        <li>
          <Link to="/map" className="tile">
            <Icon name="map" size={22} />
            <span className="tile-label">Map</span>
            <span className="tile-count">{entityCount(cols, 'place')}</span>
          </Link>
        </li>
        <li>
          <Link to="/graph" className="tile">
            <Icon name="compass" size={22} />
            <span className="tile-label">Map of everything</span>
          </Link>
        </li>
      </ul>
    </div>
  );
}
