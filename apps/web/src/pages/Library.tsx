import type { CollectionDto, EntityKind, TodoDto } from '@doubletake/shared';
import { useEffect, useState } from 'react';
import { api } from '../api';
import { Icon, type IconName } from '../components/Icon';
import { useLive } from '../live';
import { Link } from '../router';

/**
 * Library is a hub, not a list (ADR 0034). Three things live here: the owner's To do list, and
 * two doors. **Things** is everything the answers named that has a kind; **Collections** is
 * everything the owner made plus every tag in use. Each is its own page, so neither competes
 * with the other for the fold and the hub stays a table of contents.
 */

const HUB: { to: string; title: string; icon: IconName; body: string }[] = [
  {
    to: '/library/things',
    title: 'Things',
    icon: 'sparkles',
    body: 'Places, recipes, tools, tips and more. Plus the map.',
  },
  {
    to: '/library/collections',
    title: 'Collections',
    icon: 'library',
    body: 'Your lists, saved searches, categories and tags.',
  },
];

export function Library() {
  const [todos, setTodos] = useState<TodoDto[] | null>(null);

  const load = () => {
    api
      .todos()
      .then(setTodos)
      .catch(() => {});
  };
  useEffect(load, []);
  useLive((e) => {
    if (e.kind === 'chat_updated') load();
  });

  return (
    <div className="page stack loose library-page">
      <h1 className="page-title">Library</h1>
      <p className="lede">
        Everything your answers have turned up, sorted two ways: by what a thing is, and by how you
        filed it.
      </p>

      <Link to="/todo" className="todo-row">
        <Icon name="check-square" size={22} />
        <span className="todo-row-body">
          <span className="todo-row-title">To do</span>
          <span className="todo-row-hint">
            {todos === null
              ? 'Places to visit, tools to try, tasks you saved from answers.'
              : todos.length === 0
                ? 'Nothing saved yet. Use the bookmark on any answer.'
                : todos
                    .slice(0, 3)
                    .map((t) => t.title)
                    .join(' · ')}
          </span>
        </span>
        {todos && todos.length > 0 && <span className="count-badge">{todos.length}</span>}
        <Icon name="chevron-right" size={18} />
      </Link>

      <nav className="hub" aria-label="Library sections">
        {HUB.map((h) => (
          <Link key={h.to} to={h.to} className="hub-card">
            <Icon name={h.icon} size={34} className="hub-icon" />
            <span className="hub-body">
              <span className="hub-title">{h.title}</span>
              <span className="hub-text">{h.body}</span>
            </span>
            <Icon name="chevron-right" size={18} className="hub-go" />
          </Link>
        ))}
      </nav>
    </div>
  );
}

/** One entity kind's count, taken from the seeded `entity:<kind>` auto collection. */
export function entityCount(cols: CollectionDto[] | null, kind: EntityKind): number {
  return cols?.find((c) => c.query === `entity:${kind}`)?.count ?? 0;
}
