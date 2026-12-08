import { useEffect, useMemo, useState } from 'react';
import ModuleLayout from '../../components/ModuleLayout/ModuleLayout';
import Modal from '../../components/Modal/Modal';
import ConfirmDeleteModal from '../../components/Modal/ConfirmDeleteModal';
import StatusBadge from '../../components/StatusBadge/StatusBadge';
import { useControlTower } from '../../context/ControlTowerContext';
import { useToast } from '../../context/ToastContext';
import { useModulePagination } from '../../hooks/useModulePagination';
import entregasService from '../../services/entregasService';
import {
  formatDate,
  isDatePast,
  isStatusFinalized,
  normalizeText,
  toInputDate,
} from '../../utils/formatters';
import { validateMaxLength, validateRequired } from '../../utils/validators';

const ENTREGA_STATUS_OPTIONS = [
  'Pendente',
  'Programada',
  'Em Trânsito',
  'Realizada',
  'Entregue',
  'Atrasada',
  'Cancelada',
];

const INITIAL_FORM = {
  id_pedido: '',
  data_prevista: '',
  data_realizada: '',
  status: 'Pendente',
  observacao: '',
};

export default function EntregasPage() {
  const { tables, loadingByTable, errorsByTable, loadTables, refreshTables } =
    useControlTower();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ status: 'all', atraso: 'all' });

  const [formOpen, setFormOpen] = useState(false);
  const [editingRow, setEditingRow] = useState(null);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [detailRow, setDetailRow] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    loadTables(['entregas', 'pedidos', 'clientes']);
  }, [loadTables]);

  const entregas = tables.entregas || [];
  const pedidos = tables.pedidos || [];
  const clientes = tables.clientes || [];

  const pedidoMap = useMemo(() => {
    const map = new Map();
    pedidos.forEach((p) => map.set(Number(p.id_pedido), p));
    return map;
  }, [pedidos]);

  const clienteMap = useMemo(() => {
    const map = new Map();
    clientes.forEach((c) => map.set(Number(c.id_cliente), c));
    return map;
  }, [clientes]);

  const isEntregaAtrasada = (e) => {
    if (!e.data_prevista) return false;
    if (e.data_realizada) {
      return String(e.data_realizada).slice(0, 10) > String(e.data_prevista).slice(0, 10);
    }
    return isDatePast(e.data_prevista) && !isStatusFinalized(e.status);
  };

  const statusOptions = useMemo(() => {
    const set = new Set(ENTREGA_STATUS_OPTIONS);
    entregas.forEach((e) => {
      if (e.status) set.add(e.status);
    });
    return Array.from(set).map((s) => ({ value: s, label: s }));
  }, [entregas]);

  const filtered = useMemo(() => {
    const q = normalizeText(search);
    return entregas.filter((e) => {
      if (filters.status !== 'all' && e.status !== filters.status) return false;
      if (filters.atraso === 'atrasadas' && !isEntregaAtrasada(e)) return false;
      if (filters.atraso === 'no_prazo' && isEntregaAtrasada(e)) return false;

      if (!q) return true;
      const ped = pedidoMap.get(Number(e.id_pedido));
      const cli = ped ? clienteMap.get(Number(ped.id_cliente)) : null;
      return (
        normalizeText(cli?.nome).includes(q) ||
        normalizeText(e.status).includes(q) ||
        normalizeText(e.observacao).includes(q) ||
        String(e.id_entrega).includes(q) ||
        String(e.id_pedido).includes(q)
      );
    });
  }, [entregas, filters, search, pedidoMap, clienteMap]);

  const pagination = useModulePagination(filtered, 10);

  const openCreate = () => {
    setEditingRow(null);
    setFormData(INITIAL_FORM);
    setFormErrors({});
    setFormOpen(true);
  };

  const openEdit = (row) => {
    setEditingRow(row);
    setFormData({
      id_pedido: row.id_pedido ? String(row.id_pedido) : '',
      data_prevista: toInputDate(row.data_prevista),
      data_realizada: toInputDate(row.data_realizada),
      status: row.status || 'Pendente',
      observacao: row.observacao || '',
    });
    setFormErrors({});
    setFormOpen(true);
  };

  const validate = () => {
    const errs = {};
    errs.id_pedido = validateRequired(formData.id_pedido, 'Pedido');
    errs.status = validateMaxLength(formData.status, 30, 'Status');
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
        id_pedido: Number(formData.id_pedido),
        data_prevista: formData.data_prevista || null,
        data_realizada: formData.data_realizada || null,
        status: formData.status.trim() || null,
        observacao: formData.observacao.trim() || null,
      };
      if (editingRow) {
        await entregasService.atualizar(editingRow.id_entrega, payload);
        showToast({
          type: 'success',
          title: 'Entrega atualizada',
          message: `Entrega #${editingRow.id_entrega} atualizada.`,
        });
      } else {
        await entregasService.criar(payload);
        showToast({
          type: 'success',
          title: 'Entrega cadastrada',
          message: `Entrega vinculada ao Pedido #${payload.id_pedido}.`,
        });
      }
      setFormOpen(false);
      await refreshTables(['entregas']);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Erro ao salvar entrega',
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
      await entregasService.remover(deleteTarget.id_entrega);
      showToast({
        type: 'success',
        title: 'Entrega excluída',
        message: `Entrega #${deleteTarget.id_entrega} removida.`,
      });
      setDeleteTarget(null);
      await refreshTables(['entregas']);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Erro ao excluir entrega',
        message: err.message,
      });
    } finally {
      setDeleting(false);
    }
  };

  const atrasadasCount = entregas.filter(isEntregaAtrasada).length;
  const realizadasCount = entregas.filter(
    (e) => Boolean(e.data_realizada) || isStatusFinalized(e.status)
  ).length;

  const columns = [
    {
      key: 'id_entrega',
      label: 'Entrega',
      width: '80px',
      render: (r) => <span className="mono text-muted">#{r.id_entrega}</span>,
    },
    {
      key: 'id_pedido',
      label: 'Pedido / Cliente',
      render: (r) => {
        const ped = pedidoMap.get(Number(r.id_pedido));
        const cli = ped ? clienteMap.get(Number(ped.id_cliente)) : null;
        return (
          <div>
            <strong className="mono">Pedido #{r.id_pedido}</strong>
            <span className="text-muted" style={{ marginLeft: 6 }}>
              — {cli?.nome || (ped ? `Cliente #${ped.id_cliente}` : '—')}
            </span>
          </div>
        );
      },
    },
    {
      key: 'data_prevista',
      label: 'Data Prevista',
      render: (r) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span className="mono">{formatDate(r.data_prevista)}</span>
          {isEntregaAtrasada(r) && <StatusBadge value="Atrasada" variant="danger" />}
        </div>
      ),
    },
    {
      key: 'data_realizada',
      label: 'Data Realizada',
      render: (r) => <span className="mono">{formatDate(r.data_realizada)}</span>,
    },
    {
      key: 'status',
      label: 'Situação',
      render: (r) => <StatusBadge value={r.status || 'Sem status'} />,
    },
  ];

  return (
    <ModuleLayout
      breadcrumb="Logística & Monitoramento"
      tableName="entregas"
      title="Entregas"
      description="Acompanhamento de datas previstas e realizadas por pedido, com identificação automática de atrasos."
      addLabel="Nova Entrega"
      onAdd={openCreate}
      onRefresh={() => refreshTables(['entregas', 'pedidos', 'clientes'])}
      loading={Boolean(loadingByTable.entregas)}
      apiError={errorsByTable.entregas}
      summaryCards={[
        { label: 'Total de Entregas', value: entregas.length },
        { label: 'Realizadas', value: realizadasCount, color: 'var(--success)' },
        {
          label: 'Entregas Atrasadas',
          value: atrasadasCount,
          color: atrasadasCount > 0 ? 'var(--danger)' : 'var(--success)',
        },
      ]}
      searchValue={search}
      onSearchChange={(val) => {
        setSearch(val);
        pagination.setCurrentPage(1);
      }}
      searchPlaceholder="Pesquisar por pedido, cliente, status ou observação..."
      filters={[
        {
          key: 'status',
          label: 'Situação',
          allLabel: 'Situação: Todas',
          options: statusOptions,
        },
        {
          key: 'atraso',
          label: 'Prazo',
          allLabel: 'Prazo: Todos',
          options: [
            { value: 'atrasadas', label: 'Somente Atrasadas' },
            { value: 'no_prazo', label: 'No Prazo' },
          ],
        },
      ]}
      filterValues={filters}
      onFilterChange={(k, v) => {
        setFilters((p) => ({ ...p, [k]: v }));
        pagination.setCurrentPage(1);
      }}
      onFilterReset={() => {
        setFilters({ status: 'all', atraso: 'all' });
        pagination.setCurrentPage(1);
      }}
      columns={columns}
      rows={pagination.paginatedRows}
      rowKey="id_entrega"
      getRowClassName={(r) => (isEntregaAtrasada(r) ? 'row-highlight-danger' : '')}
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
        title={editingRow ? `Editar Entrega #${editingRow.id_entrega}` : 'Cadastrar Entrega'}
        subtitle="Tabela 13 — entregas"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setFormOpen(false)}>
              Cancelar
            </button>
            <button type="submit" form="entrega-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Salvando...' : editingRow ? 'Salvar Alterações' : 'Cadastrar'}
            </button>
          </>
        }
      >
        <form id="entrega-form" onSubmit={handleSubmit} className="form-grid">
          <div className="form-field full-width">
            <label className="form-label" htmlFor="ent-pedido">
              Pedido <span className="required-mark">*</span>
            </label>
            <select
              id="ent-pedido"
              className="form-select"
              value={formData.id_pedido}
              onChange={(e) => setFormData((p) => ({ ...p, id_pedido: e.target.value }))}
            >
              <option value="">Selecione um pedido...</option>
              {pedidos.map((p) => {
                const cli = clienteMap.get(Number(p.id_cliente));
                return (
                  <option key={p.id_pedido} value={p.id_pedido}>
                    Pedido #{p.id_pedido} — {cli?.nome || `Cliente #${p.id_cliente}`}
                  </option>
                );
              })}
            </select>
            {formErrors.id_pedido && (
              <span className="form-error">{formErrors.id_pedido}</span>
            )}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="ent-prev">
              Data Prevista
            </label>
            <input
              id="ent-prev"
              type="date"
              className="form-input"
              value={formData.data_prevista}
              onChange={(e) => setFormData((p) => ({ ...p, data_prevista: e.target.value }))}
            />
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="ent-real">
              Data Realizada
            </label>
            <input
              id="ent-real"
              type="date"
              className="form-input"
              value={formData.data_realizada}
              onChange={(e) =>
                setFormData((p) => ({ ...p, data_realizada: e.target.value }))
              }
            />
          </div>

          <div className="form-field full-width">
            <label className="form-label" htmlFor="ent-status">
              Status
            </label>
            <select
              id="ent-status"
              className="form-select"
              value={formData.status}
              onChange={(e) => setFormData((p) => ({ ...p, status: e.target.value }))}
            >
              {statusOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {formErrors.status && <span className="form-error">{formErrors.status}</span>}
          </div>

          <div className="form-field full-width">
            <label className="form-label" htmlFor="ent-obs">
              Observação
            </label>
            <textarea
              id="ent-obs"
              className="form-textarea"
              value={formData.observacao}
              onChange={(e) => setFormData((p) => ({ ...p, observacao: e.target.value }))}
            />
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(detailRow)}
        onClose={() => setDetailRow(null)}
        size="md"
        title={detailRow ? `Entrega #${detailRow.id_entrega}` : ''}
        subtitle="Detalhes logísticos e pedido vinculado"
        footer={
          <button type="button" className="btn btn-secondary" onClick={() => setDetailRow(null)}>
            Fechar
          </button>
        }
      >
        {detailRow && (
          <div className="detail-grid">
            <div className="detail-item">
              <span className="detail-label">Pedido</span>
              <span className="detail-value mono">#{detailRow.id_pedido}</span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Status</span>
              <span className="detail-value">
                <StatusBadge value={detailRow.status || 'Sem status'} />
              </span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Data Prevista</span>
              <span className="detail-value mono">{formatDate(detailRow.data_prevista)}</span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Data Realizada</span>
              <span className="detail-value mono">{formatDate(detailRow.data_realizada)}</span>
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
        entityLabel="entrega"
        recordName={deleteTarget ? `Entrega #${deleteTarget.id_entrega}` : ''}
      />
    </ModuleLayout>
  );
}
