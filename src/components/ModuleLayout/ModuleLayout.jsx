import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Database,
  Layers,
  Plus,
  RefreshCw,
} from 'lucide-react';
import SearchBar from '../SearchBar/SearchBar';
import FilterBar from '../FilterBar/FilterBar';
import DataTable from '../DataTable/DataTable';
import Pagination from '../Pagination/Pagination';

function resolveCardTone(card, idx) {
  if (card.tone) return card.tone;
  if (card.color === 'var(--danger)') return 'danger';
  if (card.color === 'var(--success)') return 'success';
  if (card.color === 'var(--warning)') return 'warning';
  if (card.color === 'var(--info)') return 'info';
  return idx === 0 ? 'neutral' : 'info';
}

function DefaultCardIcon({ tone }) {
  if (tone === 'danger') return <AlertCircle size={18} />;
  if (tone === 'success') return <CheckCircle2 size={18} />;
  if (tone === 'warning') return <AlertCircle size={18} />;
  if (tone === 'info') return <BarChart3 size={18} />;
  return <Layers size={18} />;
}

export default function ModuleLayout({
  breadcrumb,
  title,
  description,
  tableName,
  tableTitle,
  tableSubtitle,
  addLabel = 'Novo Registro',
  onAdd,
  extraHeaderActions,
  onRefresh,
  loading = false,
  apiError = null,
  summaryCards = [],
  searchValue = '',
  onSearchChange,
  searchPlaceholder = 'Pesquisar registros...',
  filters = [],
  filterValues = {},
  onFilterChange,
  onFilterReset,
  columns = [],
  rows = [],
  rowKey = 'id',
  onView,
  onEdit,
  onDelete,
  extraActions,
  getRowClassName,
  currentPage = 1,
  totalItems = 0,
  pageSize = 10,
  onPageChange,
  onPageSizeChange,
  emptyTitle,
  emptyDescription,
  children,
}) {
  return (
    <section>
      <div className="page-header">
        <div className="page-title-group">
          <div className="page-breadcrumb">
            <span>{breadcrumb || 'Módulo'}</span>
            {tableName && (
              <>
                <span>/</span>
                <span className="mono">{tableName}</span>
              </>
            )}
          </div>
          <h1 className="page-title">{title}</h1>
          {description && <p className="page-description">{description}</p>}
        </div>

        <div className="page-actions">
          {extraHeaderActions}
          {onRefresh && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onRefresh}
              disabled={loading}
              title="Recarregar dados do PostgreSQL"
            >
              <RefreshCw size={15} className={loading ? 'spin-icon' : ''} />
              Atualizar
            </button>
          )}
          {onAdd && (
            <button type="button" className="btn btn-primary" onClick={onAdd}>
              <Plus size={16} />
              {addLabel}
            </button>
          )}
        </div>
      </div>

      {summaryCards.length > 0 && (
        <div className="summary-strip">
          {summaryCards.map((card, idx) => {
            const tone = resolveCardTone(card, idx);
            const IconComp = card.icon;
            return (
              <div key={idx} className="summary-pill-card">
                <div className="summary-pill-content">
                  <span className="summary-pill-label">{card.label}</span>
                  <span
                    className="summary-pill-value"
                    style={card.color ? { color: card.color } : undefined}
                  >
                    {card.value}
                  </span>
                  {card.subtitle && (
                    <span className="summary-pill-sub">{card.subtitle}</span>
                  )}
                </div>
                <div className={`summary-pill-icon ${tone}`}>
                  {IconComp ? <IconComp size={18} /> : <DefaultCardIcon tone={tone} />}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {apiError && (
        <div className="alert-banner error" role="alert">
          <AlertCircle size={18} style={{ flexShrink: 0 }} />
          <div>
            <strong>Conexão com dados indisponível.</strong> {apiError}
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">{tableTitle || `Todos os registros de ${title}`}</h2>
            <p className="card-subtitle">
              {tableSubtitle || 'Acompanhe, pesquise e gerencie os dados da operação'}
            </p>
          </div>
          {tableName && (
            <span
              className="mono"
              style={{
                fontSize: 11,
                color: 'var(--text-muted)',
                background: 'var(--bg-surface-alt)',
                border: '1px solid var(--border-color)',
                padding: '3px 9px',
                borderRadius: 999,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
              }}
            >
              <Database size={11} />
              {tableName}
            </span>
          )}
        </div>

        <div className="module-toolbar">
          {onSearchChange && (
            <SearchBar
              value={searchValue}
              onChange={onSearchChange}
              placeholder={searchPlaceholder}
            />
          )}
          {filters.length > 0 && (
            <FilterBar
              filters={filters}
              values={filterValues}
              onChange={onFilterChange}
              onReset={onFilterReset}
            />
          )}
        </div>

        <DataTable
          columns={columns}
          data={rows}
          rowKey={rowKey}
          loading={loading}
          onView={onView}
          onEdit={onEdit}
          onDelete={onDelete}
          extraActions={extraActions}
          getRowClassName={getRowClassName}
          emptyTitle={emptyTitle}
          emptyDescription={emptyDescription}
        />

        <Pagination
          currentPage={currentPage}
          totalItems={totalItems}
          pageSize={pageSize}
          onPageChange={onPageChange}
          onPageSizeChange={onPageSizeChange}
        />
      </div>

      {children}
    </section>
  );
}
