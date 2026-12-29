import { Layers } from 'lucide-react';
import { categories } from '../presentation.ts';
import { kinds, type Report } from '../types.ts';
import type { Filter } from '../dashboard.ts';

const filters = ['all', ...kinds] as const;
export default function ReportFilters({
  events,
  filter,
  onFilter,
  unavailable,
}: {
  events: Report[];
  filter: Filter;
  onFilter: (kind: Filter) => void;
  unavailable: (kind: Filter) => boolean;
}) {
  return (
    <nav className="filters" aria-label="Filter reports">
      {filters.map((kind) => {
        const { Icon, label } =
          kind === 'all' ? { Icon: Layers, label: 'All reports' } : categories[kind];
        const count =
          kind === 'all' ? events.length : events.filter((event) => event.kind === kind).length;
        return (
          <button
            key={kind}
            className={'filter ' + kind}
            aria-pressed={filter === kind}
            onClick={() => onFilter(kind)}
          >
            <span className="glyph">
              <Icon />
            </span>
            <span>{label}</span>
            <b>{unavailable(kind) ? '–' : count}</b>
          </button>
        );
      })}
    </nav>
  );
}
