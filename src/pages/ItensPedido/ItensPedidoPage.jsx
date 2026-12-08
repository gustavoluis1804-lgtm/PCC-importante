import { useEffect, useMemo, useState } from 'react';
import ModuleLayout from '../../components/ModuleLayout/ModuleLayout';
import Modal from '../../components/Modal/Modal';
import ConfirmDeleteModal from '../../components/Modal/ConfirmDeleteModal';
import { useControlTower } from '../../context/ControlTowerContext';
import { useToast } from '../../context/ToastContext';
import { useModulePagination } from '../../hooks/useModulePagination';
import itensPedidoService from '../../services/itensPedidoService';
import { formatCurrency, formatDecimal, normalizeText } from '../../utils/formatters';
import { validatePositiveNumber, validateRequired } from '../../utils/validators';

const INITIAL_FORM = {
  id_pedido: '',
  id_produto: '',
  quantidade: '',
  valor_unitario: '',
};

export default function ItensPedidoPage() {
  const { tables, loadingByTable, errorsByTable, loadTables, refreshTables } =
    useControlTower();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ id_pedido: 'all', id_produto: 'all' });

  const [formOpen, setFormOpen] = useState(false);
  const [editingRow, setEditingRow] = useState(null);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [detailRow, setDetailRow] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    loadTables(['itens_pedido', 'pedidos', 'produtos', 'clientes']);
  }, [loadTables]);

  const itens = tables.itens_pedido || [];
  const pedidos = tables.pedidos || [];
  const produtos = tables.produtos || [];
  const clientes = tables.clientes || [];

  const pedidoMap = useMemo(() => {
    const map = new Map();
    pedidos.forEach((p) => map.set(Number(p.id_pedido), p));
    return map;
  }, [pedidos]);

  const produtoMap = useMemo(() => {
    const map = new Map();
    produtos.forEach((p) => map.set(Number(p.id_produto), p));
    return map;
  }, [produtos]);

  const clienteMap = useMemo(() => {
    const map = new Map();
    clientes.forEach((c) => map.set(Number(c.id_cliente), c));
    return map;
  }, [clientes]);

  const getItemSubtotal = (item) =>
    Number(item.quantidade || 0) * Number(item.valor_unitario || 0);

  const totalByOrder = useMemo(() => {
    const map = new Map();
    itens.forEach((i) => {
      const key = Number(i.id_pedido);
      map.set(key, (map.get(key) || 0) + getItemSubtotal(i));
    });
    return map;
  }, [itens]);

  const filtered = useMemo(() => {
    const q = normalizeText(search);
    return itens.filter((i) => {
      if (
        filters.id_pedido !== 'all' &&
        Number(i.id_pedido) !== Number(filters.id_pedido)
      ) {
        return false;
      }
      if (
        filters.id_produto !== 'all' &&
        Number(i.id_produto) !== Number(filters.id_produto)
      ) {
        return false;
      }
      if (!q) return true;
      const prod = produtoMap.get(Number(i.id_produto));
      const ped = pedidoMap.get(Number(i.id_pedido));
      const cli = ped ? clienteMap.get(Number(ped.id_cliente)) : null;
      return (
        normalizeText(prod?.nome).includes(q) ||
        normalizeText(cli?.nome).includes(q) ||
        String(i.id_pedido).includes(q) ||
        String(i.id_item).includes(q)
      );
    });
  }, [itens, filters, search, produtoMap, pedidoMap, clienteMap]);

  const pagination = useModulePagination(filtered, 10);

  const filteredEstimatedTotal = useMemo(
    () => filtered.reduce((sum, item) => sum + getItemSubtotal(item), 0),
    [filtered]
  );

  const openCreate = () => {
    setEditingRow(null);
    setFormData({
      ...INITIAL_FORM,
      id_pedido: filters.id_pedido !== 'all' ? filters.id_pedido : '',
    });
    setFormErrors({});
    setFormOpen(true);
  };

  const openEdit = (row) => {
    setEditingRow(row);
    setFormData({
      id_pedido: String(row.id_pedido || ''),
      id_produto: String(row.id_produto || ''),
      quantidade: row.quantidade !== undefined ? String(row.quantidade) : '',
      valor_unitario:
        row.valor_unitario !== null && row.valor_unitario !== undefined
          ? String(row.valor_unitario)
          : '',
    });
    setFormErrors({});
    setFormOpen(true);
  };

  const validate = () => {
    const errs = {};
    errs.id_pedido = validateRequired(formData.id_pedido, 'Pedido');
    errs.id_produto = validateRequired(formData.id_produto, 'Produto');
    errs.quantidade =
      validateRequired(formData.quantidade, 'Quantidade') ||
      validatePositiveNumber(formData.quantidade, 'Quantidade');
    errs.valor_unitario = validatePositiveNumber(
      formData.valor_unitario,
      'Valor Unitário',
      { allowZero: true }
    );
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
        id_produto: Number(formData.id_produto),
        quantidade: Number(formData.quantidade),
        valor_unitario:
          formData.valor_unitario !== '' ? Number(formData.valor_unitario) : null,
      };
      if (editingRow) {
        await itensPedidoService.atualizar(editingRow.id_item, payload);
        showToast({
          type: 'success',
          title: 'Item atualizado',
          message: `Item #${editingRow.id_item} atualizado.`,
        });
      } else {
        await itensPedidoService.criar(payload);
        showToast({
          type: 'success',
          title: 'Item adicionado ao pedido',
          message: `Item adicionado ao Pedido #${payload.id_pedido}.`,
        });
      }
      setFormOpen(false);
      await refreshTables(['itens_pedido']);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Erro ao salvar item do pedido',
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
      await itensPedidoService.remover(deleteTarget.id_item);
      showToast({
        type: 'success',
        title: 'Item excluído',
        message: `Item #${deleteTarget.id_item} removido do pedido.`,
      });
      setDeleteTarget(null);
      await refreshTables(['itens_pedido']);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Erro ao excluir item',
        message: err.message,
      });
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: 'id_item',
      label: 'ID',
      width: '72px',
      render: (r) => <span className="mono text-muted">#{r.id_item}</span>,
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
      key: 'id_produto',
      label: 'Produto',
      render: (r) => {
        const prod = produtoMap.get(Number(r.id_produto));
        return prod?.nome || `Produto #${r.id_produto}`;
      },
    },
    {
      key: 'quantidade',
      label: 'Quantidade',
      align: 'right',
      render: (r) => {
        const prod = produtoMap.get(Number(r.id_produto));
        return (
          <span className="mono">
            {formatDecimal(r.quantidade)} {prod?.unidade_medida || ''}
          </span>
        );
      },
    },
    {
      key: 'valor_unitario',
      label: 'Valor Unitário',
      align: 'right',
      render: (r) => <span className="mono">{formatCurrency(r.valor_unitario)}</span>,
    },
    {
      key: 'subtotal',
      label: 'Subtotal',
      align: 'right',
      render: (r) => (
        <strong className="mono" style={{ color: 'var(--primary)' }}>
          {formatCurrency(getItemSubtotal(r))}
        </strong>
      ),
    },
  ];

  const formSubtotal =
    Number(formData.quantidade || 0) * Number(formData.valor_unitario || 0);

  return (
    <ModuleLayout
      breadcrumb="Comercial"
      tableName="itens_pedido"
      title="Itens dos Pedidos"
      description="Produtos solicitados por pedido, com cálculo automático de subtotal e valor total estimado do pedido."
      addLabel="Adicionar Item"
      onAdd={openCreate}
      onRefresh={() => refreshTables(['itens_pedido', 'pedidos', 'produtos', 'clientes'])}
      loading={Boolean(loadingByTable.itens_pedido)}
      apiError={errorsByTable.itens_pedido}
      summaryCards={[
        { label: 'Itens Listados', value: filtered.length },
        {
          label:
            filters.id_pedido !== 'all'
              ? `Total Estimado Pedido #${filters.id_pedido}`
              : 'Soma Estimada dos Itens Filtrados',
          value: formatCurrency(filteredEstimatedTotal),
          color: 'var(--primary)',
        },
      ]}
      searchValue={search}
      onSearchChange={(val) => {
        setSearch(val);
        pagination.setCurrentPage(1);
      }}
      searchPlaceholder="Pesquisar por pedido, cliente ou produto..."
      filters={[
        {
          key: 'id_pedido',
          label: 'Pedido',
          allLabel: 'Pedido: Todos',
          options: pedidos.map((p) => {
            const cli = clienteMap.get(Number(p.id_cliente));
            return {
              value: String(p.id_pedido),
              label: `Pedido #${p.id_pedido} — ${cli?.nome || `Cliente #${p.id_cliente}`}`,
            };
          }),
        },
        {
          key: 'id_produto',
          label: 'Produto',
          allLabel: 'Produto: Todos',
          options: produtos.map((pr) => ({
            value: String(pr.id_produto),
            label: pr.nome,
          })),
        },
      ]}
      filterValues={filters}
      onFilterChange={(k, v) => {
        setFilters((p) => ({ ...p, [k]: v }));
        pagination.setCurrentPage(1);
      }}
      onFilterReset={() => {
        setFilters({ id_pedido: 'all', id_produto: 'all' });
        pagination.setCurrentPage(1);
      }}
      columns={columns}
      rows={pagination.paginatedRows}
      rowKey="id_item"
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
        title={editingRow ? `Editar Item #${editingRow.id_item}` : 'Adicionar Item ao Pedido'}
        subtitle="Tabela 09 — itens_pedido"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setFormOpen(false)}>
              Cancelar
            </button>
            <button type="submit" form="item-pedido-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Salvando...' : editingRow ? 'Salvar Alterações' : 'Adicionar Item'}
            </button>
          </>
        }
      >
        <form id="item-pedido-form" onSubmit={handleSubmit} className="form-grid">
          <div className="form-field full-width">
            <label className="form-label" htmlFor="ip-pedido">
              Pedido <span className="required-mark">*</span>
            </label>
            <select
              id="ip-pedido"
              className="form-select"
              value={formData.id_pedido}
              onChange={(e) => setFormData((p) => ({ ...p, id_pedido: e.target.value }))}
            >
              <option value="">Selecione um pedido...</option>
              {pedidos.map((p) => {
                const cli = clienteMap.get(Number(p.id_cliente));
                return (
                  <option key={p.id_pedido} value={p.id_pedido}>
                    Pedido #{p.id_pedido} — {cli?.nome || `Cliente #${p.id_cliente}`} ({p.status})
                  </option>
                );
              })}
            </select>
            {formErrors.id_pedido && (
              <span className="form-error">{formErrors.id_pedido}</span>
            )}
          </div>

          <div className="form-field full-width">
            <label className="form-label" htmlFor="ip-produto">
              Produto <span className="required-mark">*</span>
            </label>
            <select
              id="ip-produto"
              className="form-select"
              value={formData.id_produto}
              onChange={(e) => setFormData((p) => ({ ...p, id_produto: e.target.value }))}
            >
              <option value="">Selecione um produto...</option>
              {produtos.map((pr) => (
                <option key={pr.id_produto} value={pr.id_produto}>
                  {pr.nome} {pr.unidade_medida ? `(${pr.unidade_medida})` : ''}
                </option>
              ))}
            </select>
            {formErrors.id_produto && (
              <span className="form-error">{formErrors.id_produto}</span>
            )}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="ip-qtd">
              Quantidade <span className="required-mark">*</span>
            </label>
            <input
              id="ip-qtd"
              type="number"
              step="0.01"
              min="0.01"
              className="form-input"
              value={formData.quantidade}
              onChange={(e) => setFormData((p) => ({ ...p, quantidade: e.target.value }))}
            />
            {formErrors.quantidade && (
              <span className="form-error">{formErrors.quantidade}</span>
            )}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="ip-valor">
              Valor Unitário (R$)
            </label>
            <input
              id="ip-valor"
              type="number"
              step="0.01"
              min="0"
              className="form-input"
              value={formData.valor_unitario}
              onChange={(e) => setFormData((p) => ({ ...p, valor_unitario: e.target.value }))}
            />
            {formErrors.valor_unitario && (
              <span className="form-error">{formErrors.valor_unitario}</span>
            )}
          </div>

          <div className="form-field full-width">
            <div className="alert-banner info" style={{ marginBottom: 0 }}>
              <span>
                Subtotal estimado deste item:{' '}
                <strong className="mono">{formatCurrency(formSubtotal)}</strong>
              </span>
            </div>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(detailRow)}
        onClose={() => setDetailRow(null)}
        size="md"
        title={detailRow ? `Item de Pedido #${detailRow.id_item}` : ''}
        subtitle="Detalhes do item e total estimado do pedido"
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
              <span className="detail-label">Produto</span>
              <span className="detail-value">
                {produtoMap.get(Number(detailRow.id_produto))?.nome ||
                  `#${detailRow.id_produto}`}
              </span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Quantidade</span>
              <span className="detail-value mono">{formatDecimal(detailRow.quantidade)}</span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Valor Unitário</span>
              <span className="detail-value mono">
                {formatCurrency(detailRow.valor_unitario)}
              </span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Subtotal do Item</span>
              <span className="detail-value mono">
                <strong>{formatCurrency(getItemSubtotal(detailRow))}</strong>
              </span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Total Estimado do Pedido #{detailRow.id_pedido}</span>
              <span className="detail-value mono" style={{ color: 'var(--primary)' }}>
                <strong>
                  {formatCurrency(totalByOrder.get(Number(detailRow.id_pedido)) || 0)}
                </strong>
              </span>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        entityLabel="item do pedido"
        recordName={
          deleteTarget
            ? `Item #${deleteTarget.id_item} (Pedido #${deleteTarget.id_pedido})`
            : ''
        }
      />
    </ModuleLayout>
  );
}
