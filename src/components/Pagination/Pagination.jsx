import { ChevronLeft, ChevronRight } from 'lucide-react';
import './Pagination.css';

export default function Pagination({
  currentPage,
  totalItems,
  pageSize,
  onPageChange,
  onPageSizeChange,
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const start = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const end = Math.min(totalItems, currentPage * pageSize);

  return (
    <div className="pagination-bar">
      <div className="pagination-info">
        Exibindo <strong className="mono">{start}</strong> a{' '}
        <strong className="mono">{end}</strong> de{' '}
        <strong className="mono">{totalItems}</strong> registro(s)
      </div>

      <div className="pagination-controls">
        {onPageSizeChange && (
          <select
            className="filter-select"
            value={pageSize}
            aria-label="Itens por página"
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
          >
            <option value={10}>10 / pág.</option>
            <option value={20}>20 / pág.</option>
            <option value={50}>50 / pág.</option>
          </select>
        )}

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
          aria-label="Página anterior"
        >
          <ChevronLeft size={14} />
          Anterior
        </button>

        <span className="pagination-page-indicator mono">
          {currentPage} / {totalPages}
        </span>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          aria-label="Próxima página"
        >
          Próxima
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}
