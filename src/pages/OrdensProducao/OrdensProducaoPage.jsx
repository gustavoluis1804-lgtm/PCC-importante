import { useEffect, useMemo, useState } from 'react';
import { CheckSquare } from 'lucide-react';
import ModuleLayout from '../../components/ModuleLayout/ModuleLayout';
import Modal from '../../components/Modal/Modal';
import ConfirmDeleteModal from '../../components/Modal/ConfirmDeleteModal';
import StatusBadge from '../../components/StatusBadge/StatusBadge';
import { useControlTower } from '../../context/ControlTowerContext';
import { useToast } from '../../context/ToastContext';
import { useModulePagination } from '../../hooks/useModulePagination';
import ordensProducaoService from '../../services/ordensProducaoService';
import {
  formatDate,
  formatDateTime,
  formatDecimal,
  isStatusFinalized,
  normalizeText,
  toInputDate,
} from '../../utils/formatters';
import {
  validateMaxLength,
  validatePositiveNumber,
  validateRequired,
} from '../../utils/validators';

const ORDEM_STATUS_OPTIONS = [
  'Planejada',
  'Em Andamento',
  'Pausada',
  'Concluída',
  'Cancelada',
];

const INITIAL_FORM = {
  id_pedido: '',
  id_produto: '',
  id_linha: '',
  quantidade_planejada: '',
  data_inicio: '',
  data_previsao: '',
  status: 'Planejada',
};

export default function OrdensProducaoPage() {
  const { tables, loadingByTable, errorsByTable, loadTables, refreshTables } =
    useControlTower();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ status: 'all', id_linha: 'all' });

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
      'ordens_producao',
      'pedidos',
      'clientes',
      'produtos',
      'linhas_producao',
      'registros_producao',
    ]);
  }, [loadTables]);

  const ordens = tables.ordens_producao || [];
  const pedidos = tables.pedidos || [];
  const clientes = tables.clientes || [];
  const produtos = tables.produtos || [];
  const linhas = tables.linhas_producao || [];
  const registros = tables.registros_producao || [];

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

  const produtoMap = useMemo(() => {
    const map = new Map();
    produtos.forEach((p) => map.set(Number(p.id_produto), p));
    return map;
  }, [produtos]);

  const linhaMap = useMemo(() => {
    const map = new Map();
    linhas.forEach((l) => map.set(Number(l.id_linha), l));
    return map;
  }, [linhas]);

  const producedByOrder = useMemo(() => {
    const map = new Map();
    registros.forEach((r) => {
      const key = Number(r.id_ordem);
      map.set(key, (map.get(key) || 0) + Number(r.quantidade_produzida || 0));
    });
    return map;
  }, [registros]);

  const statusOptions = useMemo(() => {
    const set = new Set(ORDEM_STATUS_OPTIONS);
    ordens.forEach((o) => {
      if (o.status) set.add(o.status);
    });
    return Array.from(set).map((s) => ({ value: s, label: s }));
  }, [ordens]);

  const filtered = useMemo(() => {
    const q = normalizeText(search);
    return ordens.filter((o) => {
      if (filters.status !== 'all' && o.status !== filters.status) return false;
      if (
        filters.id_linha !== 'all' &&
        Number(o.id_linha) !== Number(filters.id_linha)
      ) {
        return false;
      }
      if (!q) return true;
      const prod = produtoMap.get(Number(o.id_produto));
      const lin = linhaMap.get(Number(o.id_linha));
      const ped = pedidoMap.get(Number(o.id_pedido));
      const cli = ped ? clienteMap.get(Number(ped.id_cliente)) : null;
      return (
        normalizeText(prod?.nome).includes(q) ||
        normalizeText(lin?.nome).includes(q) ||
        normalizeText(cli?.nome).includes(q) ||
        normalizeText(o.status).includes(q) ||
        String(o.id_ordem).includes(q) ||
        String(o.id_pedido || '').includes(q)
      );
    });
  }, [ordens, filters, search, produtoMap, linhaMap, pedidoMap, clienteMap]);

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
      id_produto: row.id_produto ? String(row.id_produto) : '',
      id_linha: row.id_linha ? String(row.id_linha) : '',
      quantidade_planejada:
        row.quantidade_planejada !== null && row.quantidade_planejada !== undefined
          ? String(row.quantidade_planejada)
          : '',
      data_inicio: toInputDate(row.data_inicio),
      data_previsao: toInputDate(row.data_previsao),
      status: row.status || 'Planejada',
    });
    setFormErrors({});
    setFormOpen(true);
  };

  const validate = () => {
    const errs = {};
    errs.id_produto = validateRequired(formData.id_produto, 'Produto');
    errs.quantidade_planejada = validatePositiveNumber(
      formData.quantidade_planejada,
      'Quantidade Planejada'
    );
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
        id_pedido: formData.id_pedido ? Number(formData.id_pedido) : null,
        id_produto: Number(formData.id_produto),
        id_linha: formData.id_linha ? Number(formData.id_linha) : null,
        quantidade_planejada:
          formData.quantidade_planejada !== ''
            ? Number(formData.quantidade_planejada)
            : null,
        data_inicio: formData.data_inicio || null,
        data_previsao: formData.data_previsao || null,
        status: formData.status.trim() || null,
      };
      if (editingRow) {
        await ordensProducaoService.atualizar(editingRow.id_ordem, payload);
        showToast({
          type: 'success',
          title: 'Ordem atualizada',
          message: `Ordem de Produção #${editingRow.id_ordem} atualizada.`,
        });
      } else {
        await ordensProducaoService.criar(payload);
        showToast({
          type: 'success',
          title: 'Ordem criada',
          message: 'Nova Ordem de Produção cadastrada.',
        });
      }
      setFormOpen(false);
      await refreshTables(['ordens_producao']);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Erro ao salvar ordem de produção',
        message: err.message,
      });
    } finally {
      setSaving(false);
    }
  };

  const deleteDependencies = useMemo(() => {
    if (!deleteTarget) return [];
    const linkedRegs = registros.filter(
      (r) => Number(r.id_ordem) === Number(deleteTarget.id_ordem)
    );
    if (linkedRegs.length === 0) return [];
    return [
      {
        tableLabel: 'Registros de Produção (tabela registros_producao)',
        items: linkedRegs.map(
          (r) =>
            `Registro #${r.id_registro} (Produzido: ${formatDecimal(r.quantidade_produzida)})`
        ),
      },
    ];
  }, [deleteTarget, registros]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleteDependencies.length > 0) return;
    setDeleting(true);
    try {
      await ordensProducaoService.remover(deleteTarget.id_ordem);
      showToast({
        type: 'success',
        title: 'Ordem excluída',
        message: `Ordem #${deleteTarget.id_ordem} removida.`,
      });
      setDeleteTarget(null);
      await refreshTables(['ordens_producao']);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Erro ao excluir ordem',
        message: err.message,
      });
    } finally {
      setDeleting(false);
    }
  };

  const emAndamentoCount = ordens.filter((o) =>
    normalizeText(o.status).includes('andamento')
  ).length;

  const columns = [
    {
      key: 'id_ordem',
      label: 'Ordem',
      width: '78px',
      render: (r) => <span className="mono text-muted">#{r.id_ordem}</span>,
    },
    {
      key: 'id_produto',
      label: 'Produto',
      render: (r) => {
        const prod = produtoMap.get(Number(r.id_produto));
        return <strong>{prod?.nome || `Produto #${r.id_produto}`}</strong>;
      },
    },
    {
      key: 'id_pedido',
      label: 'Pedido',
      render: (r) => {
        if (!r.id_pedido) return <span className="text-muted">Sem pedido</span>;
        const ped = pedidoMap.get(Number(r.id_pedido));
        const cli = ped ? clienteMap.get(Number(ped.id_cliente)) : null;
        return (
          <span className="mono">
            #{r.id_pedido} {cli ? `(${cli.nome})` : ''}
          </span>
        );
      },
    },
    {
      key: 'id_linha',
      label: 'Linha',
      render: (r) => {
        if (!r.id_linha) return <span className="text-muted">—</span>;
        return linhaMap.get(Number(r.id_linha))?.nome || `Linha #${r.id_linha}`;
      },
    },
    {
      key: 'progresso',
      label: 'Produzido / Planejado',
      render: (r) => {
        const produced = producedByOrder.get(Number(r.id_ordem)) || 0;
        const planned = Number(r.quantidade_planejada || 0);
        const pct = planned > 0 ? Math.min(100, Math.round((produced / planned) * 100)) : 0;
        return (
          <div style={{ minWidth: 135 }}>
            <div className="mono" style={{ fontSize: 12, marginBottom: 4 }}>
              {formatDecimal(produced)} / {formatDecimal(planned)}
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
      key: 'data_previsao',
      label: 'Previsão',
      render: (r) => <span className="mono">{formatDate(r.data_previsao)}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      render: (r) => <StatusBadge value={r.status || 'Sem status'} />,
    },
  ];

  const detailRecords = detailRow
    ? registros.filter((r) => Number(r.id_ordem) === Number(detailRow.id_ordem))
    : [];
  const detailProduced = detailRow
    ? producedByOrder.get(Number(detailRow.id_ordem)) || 0
    : 0;

  return (
    <ModuleLayout
      breadcrumb="Produção"
      tableName="ordens_producao"
      title="Ordens de Produção"
      description="Programação de ordens vinculadas a pedidos, produtos e linhas de produção."
      addLabel="Nova Ordem"
      onAdd={openCreate}
      onRefresh={() =>
        refreshTables([
          'ordens_producao',
          'pedidos',
          'produtos',
          'linhas_producao',
          'registros_producao',
        ])
      }
      loading={Boolean(loadingByTable.ordens_producao)}
      apiError={errorsByTable.ordens_producao}
      summaryCards={[
        { label: 'Total de Ordens', value: ordens.length },
        { label: 'Em Andamento', value: emAndamentoCount, color: 'var(--info)' },
        {
          label: 'Concluídas',
          value: ordens.filter((o) => isStatusFinalized(o.status)).length,
          color: 'var(--success)',
        },
      ]}
      searchValue={search}
      onSearchChange={(val) => {
        setSearch(val);
        pagination.setCurrentPage(1);
      }}
      searchPlaceholder="Pesquisar por ordem, produto, pedido ou linha..."
      filters={[
        {
          key: 'status',
          label: 'Status',
          allLabel: 'Status: Todos',
          options: statusOptions,
        },
        {
          key: 'id_linha',
          label: 'Linha',
          allLabel: 'Linha: Todas',
          options: linhas.map((l) => ({
            value: String(l.id_linha),
            label: l.nome,
          })),
        },
      ]}
      filterValues={filters}
      onFilterChange={(k, v) => {
        setFilters((p) => ({ ...p, [k]: v }));
        pagination.setCurrentPage(1);
      }}
      onFilterReset={() => {
        setFilters({ status: 'all', id_linha: 'all' });
        pagination.setCurrentPage(1);
      }}
      columns={columns}
      rows={pagination.paginatedRows}
      rowKey="id_ordem"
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
            ? `Editar Ordem de Produção #${editingRow.id_ordem}`
            : 'Criar Ordem de Produção'
        }
        subtitle="Tabela 11 — ordens_producao"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setFormOpen(false)}>
              Cancelar
            </button>
            <button type="submit" form="ordem-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Salvando...' : editingRow ? 'Salvar Alterações' : 'Criar Ordem'}
            </button>
          </>
        }
      >
        <form id="ordem-form" onSubmit={handleSubmit} className="form-grid">
          <div className="form-field full-width">
            <label className="form-label" htmlFor="op-produto">
              Produto <span className="required-mark">*</span>
            </label>
            <select
              id="op-produto"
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
            <label className="form-label" htmlFor="op-pedido">
              Pedido Associado
            </label>
            <select
              id="op-pedido"
              className="form-select"
              value={formData.id_pedido}
              onChange={(e) => setFormData((p) => ({ ...p, id_pedido: e.target.value }))}
            >
              <option value="">Sem vínculo com pedido</option>
              {pedidos.map((p) => {
                const cli = clienteMap.get(Number(p.id_cliente));
                return (
                  <option key={p.id_pedido} value={p.id_pedido}>
                    Pedido #{p.id_pedido} — {cli?.nome || `Cliente #${p.id_cliente}`}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="op-linha">
              Linha de Produção
            </label>
            <select
              id="op-linha"
              className="form-select"
              value={formData.id_linha}
              onChange={(e) => setFormData((p) => ({ ...p, id_linha: e.target.value }))}
            >
              <option value="">Selecione uma linha...</option>
              {linhas.map((l) => (
                <option key={l.id_linha} value={l.id_linha}>
                  {l.nome} ({l.status || 'Sem status'})
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="op-qtd">
              Quantidade Planejada
            </label>
            <input
              id="op-qtd"
              type="number"
              step="0.01"
              min="0.01"
              className="form-input"
              value={formData.quantidade_planejada}
              onChange={(e) =>
                setFormData((p) => ({ ...p, quantidade_planejada: e.target.value }))
              }
            />
            {formErrors.quantidade_planejada && (
              <span className="form-error">{formErrors.quantidade_planejada}</span>
            )}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="op-status">
              Status
            </label>
            <select
              id="op-status"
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

          <div className="form-field">
            <label className="form-label" htmlFor="op-inicio">
              Data de Início
            </label>
            <input
              id="op-inicio"
              type="date"
              className="form-input"
              value={formData.data_inicio}
              onChange={(e) => setFormData((p) => ({ ...p, data_inicio: e.target.value }))}
            />
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="op-prev">
              Data de Previsão
            </label>
            <input
              id="op-prev"
              type="date"
              className="form-input"
              value={formData.data_previsao}
              onChange={(e) =>
                setFormData((p) => ({ ...p, data_previsao: e.target.value }))
              }
            />
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(detailRow)}
        onClose={() => setDetailRow(null)}
        size="lg"
        title={detailRow ? `Ordem de Produção #${detailRow.id_ordem}` : ''}
        subtitle="Detalhes da ordem e registros de produção realizados"
        footer={
          <button type="button" className="btn btn-secondary" onClick={() => setDetailRow(null)}>
            Fechar
          </button>
        }
      >
        {detailRow && (
          <>
            <div className="detail-grid">
              <div className="detail-item">
                <span className="detail-label">Produto</span>
                <span className="detail-value">
                  {produtoMap.get(Number(detailRow.id_produto))?.nome ||
                    `#${detailRow.id_produto}`}
                </span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Status</span>
                <span className="detail-value">
                  <StatusBadge value={detailRow.status || 'Sem status'} />
                </span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Pedido Associado</span>
                <span className="detail-value mono">
                  {detailRow.id_pedido ? `#${detailRow.id_pedido}` : '—'}
                </span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Linha de Produção</span>
                <span className="detail-value">
                  {linhaMap.get(Number(detailRow.id_linha))?.nome || '—'}
                </span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Planejado vs Produzido</span>
                <span className="detail-value mono">
                  {formatDecimal(detailProduced)} / {formatDecimal(detailRow.quantidade_planejada)}
                </span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Início / Previsão</span>
                <span className="detail-value mono">
                  {formatDate(detailRow.data_inicio)} → {formatDate(detailRow.data_previsao)}
                </span>
              </div>
            </div>

            <div className="detail-relations-section">
              <h3 className="detail-relations-title">
                <CheckSquare size={16} /> Registros de Produção Relacionados ({detailRecords.length})
              </h3>
              {detailRecords.length === 0 ? (
                <p className="text-muted" style={{ fontSize: 13 }}>
                  Nenhum apontamento registrado para esta ordem.
                </p>
              ) : (
                <div className="mini-table-wrap">
                  <table className="mini-table">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Quantidade Produzida</th>
                        <th>Data Produção</th>
                        <th>Observação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailRecords.map((rec) => (
                        <tr key={rec.id_registro}>
                          <td className="mono">#{rec.id_registro}</td>
                          <td className="mono">{formatDecimal(rec.quantidade_produzida)}</td>
                          <td className="mono">{formatDateTime(rec.data_producao)}</td>
                          <td>{rec.observacao || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </Modal>

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        entityLabel="ordem de produção"
        recordName={deleteTarget ? `Ordem #${deleteTarget.id_ordem}` : ''}
        dependencies={deleteDependencies}
      />
    </ModuleLayout>
  );
}
