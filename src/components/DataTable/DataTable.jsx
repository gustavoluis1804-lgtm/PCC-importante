import { Eye, Pencil, Trash2, Database } from 'lucide-react';
import Loading from '../Loading/Loading';
import './DataTable.css';

export default function DataTable({
  columns = [],
  data = [],
  rowKey = 'id',
  loading = false,
  emptyTitle = 'Nenhum registro encontrado',
  emptyDescription = 'Não há registros cadastrados ou correspondentes aos filtros aplicados.',
  onRowClick,
  onView,
  onEdit,
  onDelete,
  extraActions,
  getRowClassName,
}) {
  if (loading) {
    return <Loading message="Consultando registros no PostgreSQL..." />;
  }

  if (!data || data.length === 0) {
    return (
      <div className="table-empty-state">
        <div className="table-empty-icon-circle">
          <Database size={22} />
        </div>
        <div className="table-empty-title">{emptyTitle}</div>
        <div className="table-empty-desc">{emptyDescription}</div>
      </div>
    );
  }

  const hasActions = Boolean(onView || onEdit || onDelete || extraActions);

  return (
    <div className="data-table-container">
      <table className="data-table">
        <thead>
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                className={col.align ? `align-${col.align}` : ''}
                style={col.width ? { width: col.width } : undefined}
              >
                {col.label}
              </th>
            ))}
            {hasActions && <th className="align-right">Ações</th>}
          </tr>
        </thead>
        <tbody>
          {data.map((row, idx) => {
            const key =
              typeof rowKey === 'function' ? rowKey(row) : row[rowKey] ?? idx;
            const customClass = getRowClassName ? getRowClassName(row) : '';
            const clickableClass = onRowClick || onView ? 'clickable' : '';

            return (
              <tr
                key={key}
                className={`${clickableClass} ${customClass}`.trim()}
                onClick={() => {
                  if (onRowClick) onRowClick(row);
                  else if (onView) onView(row);
                }}
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={col.align ? `align-${col.align}` : ''}
                  >
                    {col.render ? col.render(row) : row[col.key] ?? '—'}
                  </td>
                ))}
                {hasActions && (
                  <td
                    className="align-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="table-actions-cell">
                      {extraActions && extraActions(row)}
                      {onView && (
                        <button
                          type="button"
                          className="btn-icon"
                          title="Visualizar detalhes e relacionamentos"
                          aria-label="Visualizar"
                          onClick={() => onView(row)}
                        >
                          <Eye size={15} />
                        </button>
                      )}
                      {onEdit && (
                        <button
                          type="button"
                          className="btn-icon"
                          title="Editar registro"
                          aria-label="Editar"
                          onClick={() => onEdit(row)}
                        >
                          <Pencil size={15} />
                        </button>
                      )}
                      {onDelete && (
                        <button
                          type="button"
                          className="btn-icon danger"
                          title="Excluir registro"
                          aria-label="Excluir"
                          onClick={() => onDelete(row)}
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
