import { useEffect, useMemo, useState } from 'react';
import ModuleLayout from '../../components/ModuleLayout/ModuleLayout';
import Modal from '../../components/Modal/Modal';
import ConfirmDeleteModal from '../../components/Modal/ConfirmDeleteModal';
import StatusBadge from '../../components/StatusBadge/StatusBadge';
import { useControlTower } from '../../context/ControlTowerContext';
import { useToast } from '../../context/ToastContext';
import { useModulePagination } from '../../hooks/useModulePagination';
import registrosProducaoService from '../../services/registrosProducaoService';
import {
  formatDateTime,
  formatDecimal,
  normalizeText,
  toInputDateTime,
} from '../../utils/formatters';
import { validatePositiveNumber, validateRequired } from '../../utils/validators';

const INITIAL_FORM = {
  id_ordem: '',
  quantidade_produzida: '',
  data_producao: '',
  observacao: '',
};

export default function RegistrosProducaoPage() {
  const { tables, loadingByTable, errorsByTable, loadTables, refreshTables } =
    useControlTower();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ id_ordem: 'all' });

  const [formOpen, setFormOpen] = useState(false);
  const [editingRow, setEditingRow] = useState(null);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [detailRow, setDetailRow] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    loadTables(['registros_producao', 'ordens_producao', 'produtos']);
  }, [loadTables]);

  const registros = tables.registros_producao || [];
  const ordens = tables.ordens_producao || [];
  const produtos = tables.produtos || [];

  const ordemMap = useMemo(() => {
    const map = new Map();
    ordens.forEach((o) => map.set(Number(o.id_ordem), o));
    return map;
  }, [ordens]);

  const produtoMap = useMemo(() => {
    const map = new Map();
    produtos.forEach((p) => map.set(Number(p.id_produto), p));
    return map;
  }, [produtos]);

  const totalProducedByOrder = useMemo(() => {
    const map = new Map();
    registros.forEach((r) => {
      const k = Number(r.id_ordem);
      map.set(k, (map.get(k) || 0) + Number(r.quantidade_produzida || 0));
    });
    return map;
  }, [registros]);

  const filtered = useMemo(() => {
    const q = normalizeText(search);
    return registros.filter((r) => {
      if (
        filters.id_ordem !== 'all' &&
        Number(r.id_ordem) !== Number(filters.id_ordem)
      ) {
        return false;
      }
      if (!q) return true;
      const ord = ordemMap.get(Number(r.id_ordem));
      const prod = ord ? produtoMap.get(Number(ord.id_produto)) : null;
      return (
        normalizeText(prod?.nome).includes(q) ||
        normalizeText(r.observacao).includes(q) ||
        String(r.id_registro).includes(q) ||
        String(r.id_ordem).includes(q)
      );
    });
  }, [registros, filters, search, ordemMap, produtoMap]);

  const pagination = useModulePagination(filtered, 10);

  const openCreate = () => {
    setEditingRow(null);
    setFormData({
      ...INITIAL_FORM,
      data_producao: toInputDateTime(new Date().toISOString()),
    });
    setFormErrors({});
    setFormOpen(true);
  };

  const openEdit = (row) => {
    setEditingRow(row);
    setFormData({
      id_ordem: row.id_ordem ? String(row.id_ordem) : '',
      quantidade_produzida:
        row.quantidade_produzida !== null && row.quantidade_produzida !== undefined
          ? String(row.quantidade_produzida)
          : '',
      data_producao: toInputDateTime(row.data_producao),
      observacao: row.observacao || '',
    });
    setFormErrors({});
    setFormOpen(true);
  };

  const validate = () => {
    const errs = {};
    errs.id_ordem = validateRequired(formData.id_ordem, 'Ordem de Produção');
    errs.quantidade_produzida =
      validateRequired(formData.quantidade_produzida, 'Quantidade Produzida') ||
      validatePositiveNumber(formData.quantidade_produzida, 'Quantidade Produzida', {
        allowZero: true,
      });
    Object.keys(errs).forEach((k) => {
      if (!errs[k]) delete errs[k];
    });
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      const payload = {
        id_ordem: Number(formData.id_ordem),
        quantidade_produzida: Number(formData.quantidade_produzida),
        data_producao: formData.data_producao
          ? new Date(formData.data_producao).toISOString()
          : null,
        observacao: formData.observacao.trim() || null,
      };
      if (editingRow) {
        await registrosProducaoService.atualizar(editingRow.id_registro, payload);
        showToast({
          type: 'success',
          title: 'Registro atualizado',
          message: `Registro #${editingRow.id_registro} atualizado.`,
        });
      } else {
        await registrosProducaoService.criar(payload);
        showToast({
          type: 'success',
          title: 'Produção registrada',
          message: `Apontamento registrado na Ordem #${payload.id_ordem}.`,
        });
      }
      setFormOpen(false);
      await refreshTables(['registros_producao']);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Erro ao salvar registro de produção',
        message: err.message,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await registrosProducaoService.remover(deleteTarget.id_registro);
      showToast({
        type: 'success',
        title: 'Registro excluído',
        message: `Registro #${deleteTarget.id_registro} removido.`,
      });
      setDeleteTarget(null);
      await refreshTables(['registros_producao']);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Erro ao excluir registro',
        message: err.message,
      });
    } finally {
      setDeleting(false);
    }
  };

  const totalProduzidoGeral = registros.reduce(
    (sum, r) => sum + Number(r.quantidade_produzida || 0),
    0
  );

  const columns = [
    {
      key: 'id_registro',
      label: 'ID',
      width: '72px',
      render: (r) => <span className="mono text-muted">#{r.id_registro}</span>,
    },
    {
      key: 'id_ordem',
      label: 'Ordem / Produto',
      render: (r) => {
        const ord = ordemMap.get(Number(r.id_ordem));
        const prod = ord ? produtoMap.get(Number(ord.id_produto)) : null;
        return (
          <div>
            <strong className="mono">Ordem #{r.id_ordem}</strong>
            <span className="text-muted" style={{ marginLeft: 6 }}>
              — {prod?.nome || (ord ? `Produto #${ord.id_produto}` : '—')}
            </span>
          </div>
        );
      },
    },
    {
      key: 'quantidade_produzida',
      label: 'Produzido no Apontamento',
      align: 'right',
      render: (r) => <strong className="mono">{formatDecimal(r.quantidade_produzida)}</strong>,
    },
    {
      key: 'comparativo',
      label: 'Acumulado vs Planejado (Ordem)',
      render: (r) => {
        const ord = ordemMap.get(Number(r.id_ordem));
        const totalAcc = totalProducedByOrder.get(Number(r.id_ordem)) || 0;
        const planned = Number(ord?.quantidade_planejada || 0);
        const pct = planned > 0 ? Math.min(100, Math.round((totalAcc / planned) * 100)) : 0;
        return (
          <div style={{ minWidth: 150 }}>
            <div className="mono" style={{ fontSize: 12, marginBottom: 4 }}>
              {formatDecimal(totalAcc)} / {formatDecimal(planned)} ({pct}%)
            </div>
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{
                  width: `${pct}%`,
                  background: pct >= 100 ? 'var(--success)' : 'var(--primary)',
                }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: 'data_producao',
      label: 'Data / Hora',
      render: (r) => <span className="mono">{formatDateTime(r.data_producao)}</span>,
    },
  ];

  const detailOrder = detailRow ? ordemMap.get(Number(detailRow.id_ordem)) : null;
  const detailAccumulated = detailRow
    ? totalProducedByOrder.get(Number(detailRow.id_ordem)) || 0
    : 0;

  return (
    <ModuleLayout
      breadcrumb="Produção"
      tableName="registros_producao"
      title="Registros de Produção"
      description="Histórico de apontamentos realizados comparado à quantidade planejada das ordens de produção."
      addLabel="Registrar Produção"
      onAdd={openCreate}
      onRefresh={() =>
        refreshTables(['registros_producao', 'ordens_producao', 'produtos'])
      }
      loading={Boolean(loadingByTable.registros_producao)}
      apiError={errorsByTable.registros_producao}
      summaryCards={[
        { label: 'Total de Apontamentos', value: registros.length },
        {
          label: 'Volume Total Produzido',
          value: formatDecimal(totalProduzidoGeral),
          color: 'var(--primary)',
        },
      ]}
      searchValue={search}
      onSearchChange={(val) => {
        setSearch(val);
        pagination.setCurrentPage(1);
      }}
      searchPlaceholder="Pesquisar por ordem, produto ou observação..."
      filters={[
        {
          key: 'id_ordem',
          label: 'Ordem',
          allLabel: 'Ordem: Todas',
          options: ordens.map((o) => ({
            value: String(o.id_ordem),
            label: `Ordem #${o.id_ordem} — ${
              produtoMap.get(Number(o.id_produto))?.nome || `Produto #${o.id_produto}`
            }`,
          })),
        },
      ]}
      filterValues={filters}
      onFilterChange={(k, v) => {
        setFilters((p) => ({ ...p, [k]: v }));
        pagination.setCurrentPage(1);
      }}
      onFilterReset={() => {
        setFilters({ id_ordem: 'all' });
        pagination.setCurrentPage(1);
      }}
      columns={columns}
      rows={pagination.paginatedRows}
      rowKey="id_registro"
      onView={setDetailRow}
      onEdit={openEdit}
      onDelete={setDeleteTarget}
      currentPage={pagination.currentPage}
      totalItems={pagination.totalItems}
      pageSize={pagination.pageSize}
      onPageChange={pagination.setCurrentPage}
      onPageSizeChange={pagination.setPageSize}
    >
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={
          editingRow
            ? `Editar Registro #${editingRow.id_registro}`
            : 'Registrar Produção Realizada'
        }
        subtitle="Tabela 12 — registros_producao"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setFormOpen(false)}>
              Cancelar
            </button>
            <button type="submit" form="reg-prod-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Salvando...' : editingRow ? 'Salvar Alterações' : 'Registrar'}
            </button>
          </>
        }
      >
        <form id="reg-prod-form" onSubmit={handleSubmit} className="form-grid">
          <div className="form-field full-width">
            <label className="form-label" htmlFor="rp-ordem">
              Ordem de Produção <span className="required-mark">*</span>
            </label>
            <select
              id="rp-ordem"
              className="form-select"
              value={formData.id_ordem}
              onChange={(e) => setFormData((p) => ({ ...p, id_ordem: e.target.value }))}
            >
              <option value="">Selecione uma ordem de produção...</option>
              {ordens.map((o) => (
                <option key={o.id_ordem} value={o.id_ordem}>
                  Ordem #{o.id_ordem} —{' '}
                  {produtoMap.get(Number(o.id_produto))?.nome || `Produto #${o.id_produto}`} (Plan:{' '}
                  {formatDecimal(o.quantidade_planejada)})
                </option>
              ))}
            </select>
            {formErrors.id_ordem && <span className="form-error">{formErrors.id_ordem}</span>}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="rp-qtd">
              Quantidade Produzida <span className="required-mark">*</span>
            </label>
            <input
              id="rp-qtd"
              type="number"
              step="0.01"
              min="0"
              className="form-input"
              value={formData.quantidade_produzida}
              onChange={(e) =>
                setFormData((p) => ({ ...p, quantidade_produzida: e.target.value }))
              }
            />
            {formErrors.quantidade_produzida && (
              <span className="form-error">{formErrors.quantidade_produzida}</span>
            )}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="rp-data">
              Data e Horário
            </label>
            <input
              id="rp-data"
              type="datetime-local"
              className="form-input"
              value={formData.data_producao}
              onChange={(e) => setFormData((p) => ({ ...p, data_producao: e.target.value }))}
            />
          </div>

          <div className="form-field full-width">
            <label className="form-label" htmlFor="rp-obs">
              Observação
            </label>
            <textarea
              id="rp-obs"
              className="form-textarea"
              value={formData.observacao}
              onChange={(e) => setFormData((p) => ({ ...p, observacao: e.target.value }))}
              placeholder="Turno, ocorrências operacionais ou lote produzido..."
            />
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(detailRow)}
        onClose={() => setDetailRow(null)}
        size="md"
        title={detailRow ? `Registro de Produção #${detailRow.id_registro}` : ''}
        subtitle="Comparativo entre produção acumulada e meta planejada da ordem"
        footer={
          <button type="button" className="btn btn-secondary" onClick={() => setDetailRow(null)}>
            Fechar
          </button>
        }
      >
        {detailRow && (
          <div className="detail-grid">
            <div className="detail-item">
              <span className="detail-label">Ordem de Produção</span>
              <span className="detail-value mono">#{detailRow.id_ordem}</span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Status da Ordem</span>
              <span className="detail-value">
                <StatusBadge value={detailOrder?.status || '—'} />
              </span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Produzido neste Registro</span>
              <span className="detail-value mono">
                {formatDecimal(detailRow.quantidade_produzida)}
              </span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Acumulado vs Planejado</span>
              <span className="detail-value mono">
                {formatDecimal(detailAccumulated)} /{' '}
                {formatDecimal(detailOrder?.quantidade_planejada)}
              </span>
            </div>
            <div className="detail-item full-width">
              <span className="detail-label">Data e Hora</span>
              <span className="detail-value mono">
                {formatDateTime(detailRow.data_producao)}
              </span>
            </div>
            <div className="detail-item full-width">
              <span className="detail-label">Observação</span>
              <span className="detail-value">{detailRow.observacao || '—'}</span>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        entityLabel="registro de produção"
        recordName={deleteTarget ? `Registro #${deleteTarget.id_registro}` : ''}
      />
    </ModuleLayout>
  );
}
