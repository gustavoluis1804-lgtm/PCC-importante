import { RotateCcw } from 'lucide-react';
import './FilterBar.css';

/**
 * Barra de filtros reutilizável para selects e intervalos de data.
 */
export default function FilterBar({
  filters = [],
  values = {},
  onChange,
  onReset,
}) {
  const hasActiveFilter = Object.values(values).some(
    (v) => v !== undefined && v !== null && v !== '' && v !== 'all'
  );

  return (
    <div className="filter-bar">
      {filters.map((filter) => {
        const val = values[filter.key] ?? (filter.type === 'date' ? '' : 'all');

        if (filter.type === 'date') {
          return (
            <label key={filter.key} className="filter-item">
              <span className="filter-item-label">{filter.label}:</span>
              <input
                type="date"
                className="filter-date-input"
                value={val}
                onChange={(e) => onChange(filter.key, e.target.value)}
              />
            </label>
          );
        }

        return (
          <label key={filter.key} className="filter-item">
            {filter.showLabel && (
              <span className="filter-item-label">{filter.label}:</span>
            )}
            <select
              className="filter-select"
              value={val}
              aria-label={filter.label}
              onChange={(e) => onChange(filter.key, e.target.value)}
            >
              <option value="all">{filter.allLabel || `${filter.label}: Todos`}</option>
              {(filter.options || []).map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        );
      })}

      {hasActiveFilter && onReset && (
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={onReset}
          title="Limpar filtros"
        >
          <RotateCcw size={13} />
          Limpar
        </button>
      )}
    </div>
  );
}
