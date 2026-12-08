import { useEffect, useMemo, useState } from 'react';
import { ClipboardList, Cog, Power } from 'lucide-react';
import ModuleLayout from '../../components/ModuleLayout/ModuleLayout';
import Modal from '../../components/Modal/Modal';
import ConfirmDeleteModal from '../../components/Modal/ConfirmDeleteModal';
import StatusBadge from '../../components/StatusBadge/StatusBadge';
import { useControlTower } from '../../context/ControlTowerContext';
import { useToast } from '../../context/ToastContext';
import { useModulePagination } from '../../hooks/useModulePagination';
import produtosService from '../../services/produtosService';
import { formatDate, formatDecimal, normalizeText } from '../../utils/formatters';
import { validateMaxLength, validateRequired } from '../../utils/validators';

const INITIAL_FORM = {
  nome: '',
  descricao: '',
  unidade_medida: '',
  ativo: true,
};

export default function ProdutosPage() {
  const { tables, loadingByTable, errorsByTable, loadTables, refreshTables } =
    useControlTower();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ ativo: 'all' });

  const [formOpen, setFormOpen] = useState(false);
  const [editingRow, setEditingRow] = useState(null);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [detailRow, setDetailRow] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    loadTables(['produtos', 'itens_pedido', 'pedidos', 'clientes', 'ordens_producao']);
  }, [loadTables]);

  const produtos = tables.produtos || [];
  const itensPedido = tables.itens_pedido || [];
  const pedidos = tables.pedidos || [];
  const clientes = tables.clientes || [];
  const ordensProducao = tables.ordens_producao || [];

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

  const filtered = useMemo(() => {
    const q = normalizeText(search);
    return produtos.filter((p) => {
      if (filters.ativo === 'true' && !p.ativo) return false;
      if (filters.ativo === 'false' && p.ativo) return false;
      if (!q) return true;
      return (
        normalizeText(p.nome).includes(q) ||
        normalizeText(p.descricao).includes(q) ||
        normalizeText(p.unidade_medida).includes(q) ||
        String(p.id_produto).includes(q)
      );
    });
  }, [produtos, filters, search]);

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
      nome: row.nome || '',
      descricao: row.descricao || '',
      unidade_medida: row.unidade_medida || '',
      ativo: row.ativo !== false,
    });
    setFormErrors({});
    setFormOpen(true);
  };

  const validate = () => {
    const errs = {};
    errs.nome =
      validateRequired(formData.nome, 'Nome') ||
      validateMaxLength(formData.nome, 150, 'Nome');
    errs.unidade_medida = validateMaxLength(
      formData.unidade_medida,
      20,
      'Unidade de Medida'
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
        nome: formData.nome.trim(),
        descricao: formData.descricao.trim() || null,
        unidade_medida: formData.unidade_medida.trim() || null,
        ativo: Boolean(formData.ativo),
      };
      if (editingRow) {
        await produtosService.atualizar(editingRow.id_produto, payload);
        showToast({
          type: 'success',
          title: 'Produto atualizado',
          message: `"${payload.nome}" atualizado.`,
        });
      } else {
        await produtosService.criar(payload);
        showToast({
          type: 'success',
          title: 'Produto cadastrado',
          message: `"${payload.nome}" cadastrado com sucesso.`,
        });
      }
      setFormOpen(false);
      await refreshTables(['produtos']);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Erro ao salvar produto',
        message: err.message,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAtivo = async (row) => {
    try {
      await produtosService.alterarStatus(row.id_produto, !row.ativo, row);
      showToast({
        type: 'success',
        title: !row.ativo ? 'Produto ativado' : 'Produto desativado',
        message: `"${row.nome}" alterado para ${!row.ativo ? 'Ativo' : 'Inativo'}.`,
      });
      await refreshTables(['produtos']);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Erro ao alterar status',
        message: err.message,
      });
    }
  };

  const deleteDependencies = useMemo(() => {
    if (!deleteTarget) return [];
    const deps = [];
    const id = Number(deleteTarget.id_produto);
    const linkedItems = itensPedido.filter((i) => Number(i.id_produto) === id);
    const linkedOrders = ordensProducao.filter((o) => Number(o.id_produto) === id);

    if (linkedItems.length > 0) {
      deps.push({
        tableLabel: 'Itens dos Pedidos (tabela itens_pedido)',
        items: linkedItems.map(
          (i) => `Item #${i.id_item} (Pedido #${i.id_pedido} · Qtd: ${formatDecimal(i.quantidade)})`
        ),
      });
    }
    if (linkedOrders.length > 0) {
      deps.push({
        tableLabel: 'Ordens de Produção (tabela ordens_producao)',
        items: linkedOrders.map((o) => `Ordem #${o.id_ordem} (${o.status || 'Sem status'})`),
      });
    }
    return deps;
  }, [deleteTarget, itensPedido, ordensProducao]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleteDependencies.length > 0) return;
    setDeleting(true);
    try {
      await produtosService.remover(deleteTarget.id_produto);
      showToast({
        type: 'success',
        title: 'Produto excluído',
        message: `Produto "${deleteTarget.nome}" removido.`,
      });
      setDeleteTarget(null);
      await refreshTables(['produtos']);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Erro ao excluir produto',
        message: err.message,
      });
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: 'id_produto',
      label: 'ID',
      width: '72px',
      render: (r) => <span className="mono text-muted">#{r.id_produto}</span>,
    },
    {
      key: 'nome',
      label: 'Produto',
      render: (r) => <strong>{r.nome}</strong>,
    },
    {
      key: 'descricao',
      label: 'Descrição',
      render: (r) => r.descricao || <span className="text-muted">—</span>,
    },
    {
      key: 'unidade_medida',
      label: 'Unidade',
      render: (r) => <span className="mono">{r.unidade_medida || '—'}</span>,
    },
    {
      key: 'ativo',
      label: 'Status',
      render: (r) => <StatusBadge value={Boolean(r.ativo)} />,
    },
  ];

  const detailItems = detailRow
    ? itensPedido.filter((i) => Number(i.id_produto) === Number(detailRow.id_produto))
    : [];
  const detailProdOrders = detailRow
    ? ordensProducao.filter((o) => Number(o.id_produto) === Number(detailRow.id_produto))
    : [];

  return (
    <ModuleLayout
      breadcrumb="Comercial"
      tableName="produtos"
      title="Produtos"
      description="Catálogo de produtos acabados com ativação/desativação e rastreio de pedidos e ordens de produção."
      addLabel="Novo Produto"
      onAdd={openCreate}
      onRefresh={() =>
        refreshTables(['produtos', 'itens_pedido', 'pedidos', 'ordens_producao'])
      }
      loading={Boolean(loadingByTable.produtos)}
      apiError={errorsByTable.produtos}
      summaryCards={[
        { label: 'Total de Produtos', value: produtos.length },
        {
          label: 'Ativos',
          value: produtos.filter((p) => p.ativo).length,
          color: 'var(--success)',
        },
        {
          label: 'Inativos',
          value: produtos.filter((p) => !p.ativo).length,
          color: 'var(--text-muted)',
        },
      ]}
      searchValue={search}
      onSearchChange={(val) => {
        setSearch(val);
        pagination.setCurrentPage(1);
      }}
      searchPlaceholder="Pesquisar por nome, descrição ou unidade..."
      filters={[
        {
          key: 'ativo',
          label: 'Status',
          allLabel: 'Status: Todos',
          options: [
            { value: 'true', label: 'Ativos' },
            { value: 'false', label: 'Inativos' },
          ],
        },
      ]}
      filterValues={filters}
      onFilterChange={(k, v) => {
        setFilters((p) => ({ ...p, [k]: v }));
        pagination.setCurrentPage(1);
      }}
      onFilterReset={() => {
        setFilters({ ativo: 'all' });
        pagination.setCurrentPage(1);
      }}
      columns={columns}
      rows={pagination.paginatedRows}
      rowKey="id_produto"
      extraActions={(r) => (
        <button
          type="button"
          className="btn-icon"
          title={r.ativo ? 'Desativar produto' : 'Ativar produto'}
          onClick={() => handleToggleAtivo(r)}
        >
          <Power size={15} color={r.ativo ? 'var(--success)' : 'var(--text-muted)'} />
        </button>
      )}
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
        title={editingRow ? `Editar Produto #${editingRow.id_produto}` : 'Cadastrar Produto'}
        subtitle="Tabela 07 — produtos"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setFormOpen(false)}>
              Cancelar
            </button>
            <button type="submit" form="produto-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Salvando...' : editingRow ? 'Salvar Alterações' : 'Cadastrar'}
            </button>
          </>
        }
      >
        <form id="produto-form" onSubmit={handleSubmit} className="form-grid">
          <div className="form-field full-width">
            <label className="form-label" htmlFor="prod-nome">
              Nome <span className="required-mark">*</span>
            </label>
            <input
              id="prod-nome"
              type="text"
              className="form-input"
              maxLength={150}
              value={formData.nome}
              onChange={(e) => setFormData((p) => ({ ...p, nome: e.target.value }))}
              placeholder="Ex.: Cabo Flexível 750V 4.0mm²"
            />
            {formErrors.nome && <span className="form-error">{formErrors.nome}</span>}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="prod-unidade">
              Unidade de Medida
            </label>
            <input
              id="prod-unidade"
              type="text"
              className="form-input"
              maxLength={20}
              value={formData.unidade_medida}
              onChange={(e) => setFormData((p) => ({ ...p, unidade_medida: e.target.value }))}
              placeholder="Ex.: m, rolo, km, un"
            />
            {formErrors.unidade_medida && (
              <span className="form-error">{formErrors.unidade_medida}</span>
            )}
          </div>

          <div className="form-field" style={{ justifyContent: 'center' }}>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={Boolean(formData.ativo)}
                onChange={(e) => setFormData((p) => ({ ...p, ativo: e.target.checked }))}
              />
              <span>Produto ativo</span>
            </label>
          </div>

          <div className="form-field full-width">
            <label className="form-label" htmlFor="prod-desc">
              Descrição
            </label>
            <textarea
              id="prod-desc"
              className="form-textarea"
              value={formData.descricao}
              onChange={(e) => setFormData((p) => ({ ...p, descricao: e.target.value }))}
            />
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(detailRow)}
        onClose={() => setDetailRow(null)}
        size="lg"
        title={detailRow ? `Produto: ${detailRow.nome}` : ''}
        subtitle="Informações do produto, pedidos e ordens de produção relacionadas"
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
                <span className="detail-label">ID Produto</span>
                <span className="detail-value mono">#{detailRow.id_produto}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Status</span>
                <span className="detail-value">
                  <StatusBadge value={Boolean(detailRow.ativo)} />
                </span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Unidade de Medida</span>
                <span className="detail-value mono">{detailRow.unidade_medida || '—'}</span>
              </div>
              <div className="detail-item full-width">
                <span className="detail-label">Descrição</span>
                <span className="detail-value">{detailRow.descricao || '—'}</span>
              </div>
            </div>

            <div className="detail-relations-section">
              <h3 className="detail-relations-title">
                <ClipboardList size={16} /> Pedidos Relacionados ({detailItems.length} item(ns))
              </h3>
              {detailItems.length === 0 ? (
                <p className="text-muted" style={{ fontSize: 13 }}>
                  Produto não vinculado a nenhum pedido.
                </p>
              ) : (
                <div className="mini-table-wrap">
                  <table className="mini-table">
                    <thead>
                      <tr>
                        <th>Pedido</th>
                        <th>Cliente</th>
                        <th>Quantidade</th>
                        <th>Status Pedido</th>
                        <th>Prazo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailItems.map((item) => {
                        const ped = pedidoMap.get(Number(item.id_pedido));
                        const cli = ped ? clienteMap.get(Number(ped.id_cliente)) : null;
                        return (
                          <tr key={item.id_item}>
                            <td className="mono">#{item.id_pedido}</td>
                            <td>{cli?.nome || (ped ? `Cliente #${ped.id_cliente}` : '—')}</td>
                            <td className="mono">{formatDecimal(item.quantidade)}</td>
                            <td>
                              {ped ? <StatusBadge value={ped.status} /> : '—'}
                            </td>
                            <td className="mono">{formatDate(ped?.prazo_entrega)}</td>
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
                  Nenhuma ordem de produção para este produto.
                </p>
              ) : (
                <div className="mini-table-wrap">
                  <table className="mini-table">
                    <thead>
                      <tr>
                        <th>Ordem</th>
                        <th>Qtd. Planejada</th>
                        <th>Início</th>
                        <th>Previsão</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailProdOrders.map((o) => (
                        <tr key={o.id_ordem}>
                          <td className="mono">#{o.id_ordem}</td>
                          <td className="mono">{formatDecimal(o.quantidade_planejada)}</td>
                          <td className="mono">{formatDate(o.data_inicio)}</td>
                          <td className="mono">{formatDate(o.data_previsao)}</td>
                          <td><StatusBadge value={o.status || 'Sem status'} /></td>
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
        entityLabel="produto"
        recordName={deleteTarget ? `#${deleteTarget.id_produto} — ${deleteTarget.nome}` : ''}
        dependencies={deleteDependencies}
      />
    </ModuleLayout>
  );
}
