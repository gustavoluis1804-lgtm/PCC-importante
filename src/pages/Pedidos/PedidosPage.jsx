import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Cog, ListChecks, Truck } from 'lucide-react';
import ModuleLayout from '../../components/ModuleLayout/ModuleLayout';
import Modal from '../../components/Modal/Modal';
import ConfirmDeleteModal from '../../components/Modal/ConfirmDeleteModal';
import StatusBadge from '../../components/StatusBadge/StatusBadge';
import { useControlTower } from '../../context/ControlTowerContext';
import { useToast } from '../../context/ToastContext';
import { useModulePagination } from '../../hooks/useModulePagination';
import pedidosService from '../../services/pedidosService';
import {
  formatCurrency,
  formatDate,
  formatDecimal,
  isDatePast,
  isStatusFinalized,
  normalizeText,
  toInputDate,
} from '../../utils/formatters';
import { validateMaxLength, validateRequired } from '../../utils/validators';

const PEDIDO_STATUS_OPTIONS = [
  'Pendente',
  'Em Produção',
  'Em Separação',
  'Em Trânsito',
  'Entregue',
  'Cancelado',
];

const INITIAL_FORM = {
  id_cliente: '',
  data_pedido: '',
  prazo_entrega: '',
  status: 'Pendente',
  observacao: '',
};

export default function PedidosPage() {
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
    loadTables([
      'pedidos',
      'clientes',
      'itens_pedido',
      'produtos',
      'ordens_producao',
      'entregas',
      'alertas',
    ]);
  }, [loadTables]);

  const pedidos = tables.pedidos || [];
  const clientes = tables.clientes || [];
  const itensPedido = tables.itens_pedido || [];
  const produtos = tables.produtos || [];
  const ordensProducao = tables.ordens_producao || [];
  const entregas = tables.entregas || [];
  const alertas = tables.alertas || [];

  const clienteMap = useMemo(() => {
    const map = new Map();
    clientes.forEach((c) => map.set(Number(c.id_cliente), c));
    return map;
  }, [clientes]);

  const produtoMap = useMemo(() => {
    const map = new Map();
    produtos.forEach((p) => map.set(Number(p.id_produto), p));
    return map;
  }, [produtos]);

  const isPedidoAtrasado = (pedido) =>
    Boolean(pedido.prazo_entrega) &&
    isDatePast(pedido.prazo_entrega) &&
    !isStatusFinalized(pedido.status);

  const statusFilterOptions = useMemo(() => {
    const set = new Set(PEDIDO_STATUS_OPTIONS);
    pedidos.forEach((p) => {
      if (p.status) set.add(p.status);
    });
    return Array.from(set).map((s) => ({ value: s, label: s }));
  }, [pedidos]);

  const filtered = useMemo(() => {
    const q = normalizeText(search);
    return pedidos.filter((p) => {
      if (filters.status !== 'all' && p.status !== filters.status) return false;
      if (filters.atraso === 'atrasados' && !isPedidoAtrasado(p)) return false;
      if (filters.atraso === 'no_prazo' && isPedidoAtrasado(p)) return false;

      if (!q) return true;
      const clientName = clienteMap.get(Number(p.id_cliente))?.nome || '';
      return (
        normalizeText(clientName).includes(q) ||
        normalizeText(p.status).includes(q) ||
        normalizeText(p.observacao).includes(q) ||
        String(p.id_pedido).includes(q)
      );
    });
  }, [pedidos, filters, search, clienteMap]);

  const pagination = useModulePagination(filtered, 10);

  const openCreate = () => {
    setEditingRow(null);
    setFormData({
      ...INITIAL_FORM,
      data_pedido: new Date().toISOString().slice(0, 10),
    });
    setFormErrors({});
    setFormOpen(true);
  };

  const openEdit = (row) => {
    setEditingRow(row);
    setFormData({
      id_cliente: row.id_cliente ? String(row.id_cliente) : '',
      data_pedido: toInputDate(row.data_pedido),
      prazo_entrega: toInputDate(row.prazo_entrega),
      status: row.status || 'Pendente',
      observacao: row.observacao || '',
    });
    setFormErrors({});
    setFormOpen(true);
  };

  const validate = () => {
    const errs = {};
    errs.id_cliente = validateRequired(formData.id_cliente, 'Cliente');
    errs.data_pedido = validateRequired(formData.data_pedido, 'Data do Pedido');
    errs.status =
      validateRequired(formData.status, 'Status') ||
      validateMaxLength(formData.status, 30, 'Status');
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
        id_cliente: Number(formData.id_cliente),
        data_pedido: formData.data_pedido,
        prazo_entrega: formData.prazo_entrega || null,
        status: formData.status.trim(),
        observacao: formData.observacao.trim() || null,
      };
      if (editingRow) {
        await pedidosService.atualizar(editingRow.id_pedido, payload);
        showToast({
          type: 'success',
          title: 'Pedido atualizado',
          message: `Pedido #${editingRow.id_pedido} atualizado.`,
        });
      } else {
        await pedidosService.criar(payload);
        showToast({
          type: 'success',
          title: 'Pedido cadastrado',
          message: 'Novo pedido registrado no PostgreSQL.',
        });
      }
      setFormOpen(false);
      await refreshTables(['pedidos']);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Erro ao salvar pedido',
        message: err.message,
      });
    } finally {
      setSaving(false);
    }
  };

  const deleteDependencies = useMemo(() => {
    if (!deleteTarget) return [];
    const deps = [];
    const id = Number(deleteTarget.id_pedido);
    const items = itensPedido.filter((i) => Number(i.id_pedido) === id);
    const prodOrders = ordensProducao.filter((o) => Number(o.id_pedido) === id);
    const deliveries = entregas.filter((e) => Number(e.id_pedido) === id);
    const alerts = alertas.filter((a) => Number(a.id_pedido) === id);

    if (items.length > 0) {
      deps.push({
        tableLabel: 'Itens do Pedido (tabela itens_pedido)',
        items: items.map((i) => `Item #${i.id_item} (Qtd: ${formatDecimal(i.quantidade)})`),
      });
    }
    if (prodOrders.length > 0) {
      deps.push({
        tableLabel: 'Ordens de Produção (tabela ordens_producao)',
        items: prodOrders.map((o) => `Ordem #${o.id_ordem} (${o.status || 'Sem status'})`),
      });
    }
    if (deliveries.length > 0) {
      deps.push({
        tableLabel: 'Entregas (tabela entregas)',
        items: deliveries.map((e) => `Entrega #${e.id_entrega} (${e.status || 'Sem status'})`),
      });
    }
    if (alerts.length > 0) {
      deps.push({
        tableLabel: 'Alertas (tabela alertas)',
        items: alerts.map((a) => `Alerta #${a.id_alerta} (${a.tipo})`),
      });
    }
    return deps;
  }, [deleteTarget, itensPedido, ordensProducao, entregas, alertas]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleteDependencies.length > 0) return;
    setDeleting(true);
    try {
      await pedidosService.remover(deleteTarget.id_pedido);
      showToast({
        type: 'success',
        title: 'Pedido excluído',
        message: `Pedido #${deleteTarget.id_pedido} removido.`,
      });
      setDeleteTarget(null);
      await refreshTables(['pedidos']);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Erro ao excluir pedido',
        message: err.message,
      });
    } finally {
      setDeleting(false);
    }
  };

  const atrasadosCount = pedidos.filter(isPedidoAtrasado).length;

  const columns = [
    {
      key: 'id_pedido',
      label: 'Pedido',
      width: '80px',
      render: (r) => <span className="mono text-muted">#{r.id_pedido}</span>,
    },
    {
      key: 'id_cliente',
      label: 'Cliente',
      render: (r) => {
        const cli = clienteMap.get(Number(r.id_cliente));
        return <strong>{cli?.nome || `Cliente #${r.id_cliente}`}</strong>;
      },
    },
    {
      key: 'data_pedido',
      label: 'Data do Pedido',
      render: (r) => <span className="mono">{formatDate(r.data_pedido)}</span>,
    },
    {
      key: 'prazo_entrega',
      label: 'Prazo de Entrega',
      render: (r) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span className="mono">{formatDate(r.prazo_entrega)}</span>
          {isPedidoAtrasado(r) && <StatusBadge value="Atrasado" variant="danger" />}
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (r) => <StatusBadge value={r.status} />,
    },
  ];

  const detailItems = detailRow
    ? itensPedido.filter((i) => Number(i.id_pedido) === Number(detailRow.id_pedido))
    : [];
  const detailTotal = detailItems.reduce(
    (sum, i) => sum + Number(i.quantidade || 0) * Number(i.valor_unitario || 0),
    0
  );
  const detailProdOrders = detailRow
    ? ordensProducao.filter((o) => Number(o.id_pedido) === Number(detailRow.id_pedido))
    : [];
  const detailDeliveries = detailRow
    ? entregas.filter((e) => Number(e.id_pedido) === Number(detailRow.id_pedido))
    : [];
  const detailAlerts = detailRow
    ? alertas.filter((a) => Number(a.id_pedido) === Number(detailRow.id_pedido))
    : [];

  return (
    <ModuleLayout
      breadcrumb="Comercial"
      tableName="pedidos"
      title="Pedidos"
      description="Gerenciamento de pedidos com identificação do cliente, prazos de entrega, itens, produção e entregas vinculadas."
      addLabel="Novo Pedido"
      onAdd={openCreate}
      onRefresh={() =>
        refreshTables([
          'pedidos',
          'clientes',
          'itens_pedido',
          'ordens_producao',
          'entregas',
          'alertas',
        ])
      }
      loading={Boolean(loadingByTable.pedidos)}
      apiError={errorsByTable.pedidos}
      summaryCards={[
        { label: 'Total de Pedidos', value: pedidos.length },
        {
          label: 'Pedidos Atrasados',
          value: atrasadosCount,
          color: atrasadosCount > 0 ? 'var(--danger)' : 'var(--success)',
        },
        {
          label: 'Em Andamento / Abertos',
          value: pedidos.filter((p) => !isStatusFinalized(p.status)).length,
        },
      ]}
      searchValue={search}
      onSearchChange={(val) => {
        setSearch(val);
        pagination.setCurrentPage(1);
      }}
      searchPlaceholder="Pesquisar por cliente, número do pedido, status ou observação..."
      filters={[
        {
          key: 'status',
          label: 'Status',
          allLabel: 'Status: Todos',
          options: statusFilterOptions,
        },
        {
          key: 'atraso',
          label: 'Prazo',
          allLabel: 'Prazo: Todos',
          options: [
            { value: 'atrasados', label: 'Somente Atrasados' },
            { value: 'no_prazo', label: 'No Prazo / Finalizados' },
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
      rowKey="id_pedido"
      getRowClassName={(r) => (isPedidoAtrasado(r) ? 'row-highlight-danger' : '')}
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
        title={editingRow ? `Editar Pedido #${editingRow.id_pedido}` : 'Cadastrar Pedido'}
        subtitle="Tabela 08 — pedidos"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setFormOpen(false)}>
              Cancelar
            </button>
            <button type="submit" form="pedido-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Salvando...' : editingRow ? 'Salvar Alterações' : 'Cadastrar'}
            </button>
          </>
        }
      >
        <form id="pedido-form" onSubmit={handleSubmit} className="form-grid">
          <div className="form-field full-width">
            <label className="form-label" htmlFor="ped-cliente">
              Cliente <span className="required-mark">*</span>
            </label>
            <select
              id="ped-cliente"
              className="form-select"
              value={formData.id_cliente}
              onChange={(e) => setFormData((p) => ({ ...p, id_cliente: e.target.value }))}
            >
              <option value="">Selecione um cliente cadastrado...</option>
              {clientes.map((c) => (
                <option key={c.id_cliente} value={c.id_cliente}>
                  {c.nome} {c.documento ? `(${c.documento})` : ''}
                </option>
              ))}
            </select>
            {formErrors.id_cliente && (
              <span className="form-error">{formErrors.id_cliente}</span>
            )}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="ped-data">
              Data do Pedido <span className="required-mark">*</span>
            </label>
            <input
              id="ped-data"
              type="date"
              className="form-input"
              value={formData.data_pedido}
              onChange={(e) => setFormData((p) => ({ ...p, data_pedido: e.target.value }))}
            />
            {formErrors.data_pedido && (
              <span className="form-error">{formErrors.data_pedido}</span>
            )}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="ped-prazo">
              Prazo de Entrega
            </label>
            <input
              id="ped-prazo"
              type="date"
              className="form-input"
              value={formData.prazo_entrega}
              onChange={(e) => setFormData((p) => ({ ...p, prazo_entrega: e.target.value }))}
            />
          </div>

          <div className="form-field full-width">
            <label className="form-label" htmlFor="ped-status">
              Status <span className="required-mark">*</span>
            </label>
            <select
              id="ped-status"
              className="form-select"
              value={formData.status}
              onChange={(e) => setFormData((p) => ({ ...p, status: e.target.value }))}
            >
              {statusFilterOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {formErrors.status && <span className="form-error">{formErrors.status}</span>}
          </div>

          <div className="form-field full-width">
            <label className="form-label" htmlFor="ped-obs">
              Observação
            </label>
            <textarea
              id="ped-obs"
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
        size="xl"
        title={
          detailRow
            ? `Pedido #${detailRow.id_pedido} — ${
                clienteMap.get(Number(detailRow.id_cliente))?.nome ||
                `Cliente #${detailRow.id_cliente}`
              }`
            : ''
        }
        subtitle="Visão integrada: itens do pedido, ordens de produção, entregas e alertas"
        footer={
          <button type="button" className="btn btn-secondary" onClick={() => setDetailRow(null)}>
            Fechar
          </button>
        }
      >
        {detailRow && (
          <>
            {isPedidoAtrasado(detailRow) && (
              <div className="alert-banner error">
                <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>
                  Este pedido está <strong>atrasado</strong> em relação ao prazo de entrega (
                  {formatDate(detailRow.prazo_entrega)}).
                </span>
              </div>
            )}

            <div className="detail-grid">
              <div className="detail-item">
                <span className="detail-label">Cliente</span>
                <span className="detail-value">
                  {clienteMap.get(Number(detailRow.id_cliente))?.nome ||
                    `Cliente #${detailRow.id_cliente}`}
                </span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Status</span>
                <span className="detail-value">
                  <StatusBadge value={detailRow.status} />
                </span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Data do Pedido</span>
                <span className="detail-value mono">{formatDate(detailRow.data_pedido)}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Prazo de Entrega</span>
                <span className="detail-value mono">{formatDate(detailRow.prazo_entrega)}</span>
              </div>
              <div className="detail-item full-width">
                <span className="detail-label">Observação</span>
                <span className="detail-value">{detailRow.observacao || '—'}</span>
              </div>
            </div>

            <div className="detail-relations-section">
              <h3 className="detail-relations-title" style={{ justifyContent: 'space-between' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <ListChecks size={16} /> Itens do Pedido ({detailItems.length})
                </span>
                <span className="mono" style={{ color: 'var(--primary)' }}>
                  Total Estimado: {formatCurrency(detailTotal)}
                </span>
              </h3>
              {detailItems.length === 0 ? (
                <p className="text-muted" style={{ fontSize: 13 }}>
                  Nenhum item cadastrado neste pedido.
                </p>
              ) : (
                <div className="mini-table-wrap">
                  <table className="mini-table">
                    <thead>
                      <tr>
                        <th>Item</th>
                        <th>Produto</th>
                        <th>Quantidade</th>
                        <th>Valor Unitário</th>
                        <th>Subtotal</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailItems.map((i) => {
                        const subtotal =
                          Number(i.quantidade || 0) * Number(i.valor_unitario || 0);
                        return (
                          <tr key={i.id_item}>
                            <td className="mono">#{i.id_item}</td>
                            <td>{produtoMap.get(Number(i.id_produto))?.nome || `#${i.id_produto}`}</td>
                            <td className="mono">{formatDecimal(i.quantidade)}</td>
                            <td className="mono">{formatCurrency(i.valor_unitario)}</td>
                            <td className="mono">
                              <strong>{formatCurrency(subtotal)}</strong>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="detail-relations-section">
              <h3 className="detail-relations-title">
                <Cog size={16} /> Ordens de Produção Relacionadas ({detailProdOrders.length})
              </h3>
              {detailProdOrders.length === 0 ? (
                <p className="text-muted" style={{ fontSize: 13 }}>
                  Nenhuma ordem de produção vinculada.
                </p>
              ) : (
                <div className="mini-table-wrap">
                  <table className="mini-table">
                    <thead>
                      <tr>
                        <th>Ordem</th>
                        <th>Produto</th>
                        <th>Qtd. Planejada</th>
                        <th>Previsão</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailProdOrders.map((o) => (
                        <tr key={o.id_ordem}>
                          <td className="mono">#{o.id_ordem}</td>
                          <td>{produtoMap.get(Number(o.id_produto))?.nome || `#${o.id_produto}`}</td>
                          <td className="mono">{formatDecimal(o.quantidade_planejada)}</td>
                          <td className="mono">{formatDate(o.data_previsao)}</td>
                          <td><StatusBadge value={o.status || 'Sem status'} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="detail-relations-section">
              <h3 className="detail-relations-title">
                <Truck size={16} /> Entregas Relacionadas ({detailDeliveries.length})
              </h3>
              {detailDeliveries.length === 0 ? (
                <p className="text-muted" style={{ fontSize: 13 }}>
                  Nenhuma entrega registrada para este pedido.
                </p>
              ) : (
                <div className="mini-table-wrap">
                  <table className="mini-table">
                    <thead>
                      <tr>
                        <th>Entrega</th>
                        <th>Data Prevista</th>
                        <th>Data Realizada</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailDeliveries.map((d) => (
                        <tr key={d.id_entrega}>
                          <td className="mono">#{d.id_entrega}</td>
                          <td className="mono">{formatDate(d.data_prevista)}</td>
                          <td className="mono">{formatDate(d.data_realizada)}</td>
                          <td><StatusBadge value={d.status || 'Sem status'} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {detailAlerts.length > 0 && (
              <div className="detail-relations-section">
                <h3 className="detail-relations-title">
                  <AlertTriangle size={16} /> Alertas Relacionados ({detailAlerts.length})
                </h3>
                <div className="mini-table-wrap">
                  <table className="mini-table">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Tipo</th>
                        <th>Criticidade</th>
                        <th>Status</th>
                        <th>Descrição</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailAlerts.map((a) => (
                        <tr key={a.id_alerta}>
                          <td className="mono">#{a.id_alerta}</td>
                          <td>{a.tipo}</td>
                          <td><StatusBadge value={a.nivel_criticidade} /></td>
                          <td><StatusBadge value={a.status || 'Aberto'} /></td>
                          <td>{a.descricao}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </Modal>

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        entityLabel="pedido"
        recordName={deleteTarget ? `Pedido #${deleteTarget.id_pedido}` : ''}
        dependencies={deleteDependencies}
      />
    </ModuleLayout>
  );
}
