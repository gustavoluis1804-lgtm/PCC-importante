import { useEffect, useMemo, useState } from 'react';
import { Warehouse } from 'lucide-react';
import ModuleLayout from '../../components/ModuleLayout/ModuleLayout';
import Modal from '../../components/Modal/Modal';
import ConfirmDeleteModal from '../../components/Modal/ConfirmDeleteModal';
import StatusBadge from '../../components/StatusBadge/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useControlTower } from '../../context/ControlTowerContext';
import { useToast } from '../../context/ToastContext';
import { useModulePagination } from '../../hooks/useModulePagination';
import movimentacoesService from '../../services/movimentacoesService';
import {
  formatDateTime,
  formatDecimal,
  normalizeText,
  toInputDateTime,
} from '../../utils/formatters';
import { validatePositiveNumber, validateRequired } from '../../utils/validators';

export default function MovimentacoesPage() {
  const { user } = useAuth();
  const { tables, loadingByTable, errorsByTable, loadTables, refreshTables } =
    useControlTower();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({
    id_material: 'all',
    tipo: 'all',
    data_inicio: '',
    data_fim: '',
  });

  const [formOpen, setFormOpen] = useState(false);
  const [editingRow, setEditingRow] = useState(null);
  const [formData, setFormData] = useState({
    id_material: '',
    id_usuario: '',
    tipo: 'ENTRADA',
    quantidade: '',
    data_movimentacao: '',
    observacao: '',
  });
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [detailRow, setDetailRow] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    loadTables(['movimentacoes_estoque', 'materiais', 'usuarios', 'estoques']);
  }, [loadTables]);

  const movimentacoes = tables.movimentacoes_estoque || [];
  const materiais = tables.materiais || [];
  const usuarios = tables.usuarios || [];
  const estoques = tables.estoques || [];

  const materialMap = useMemo(() => {
    const map = new Map();
    materiais.forEach((m) => map.set(Number(m.id_material), m));
    return map;
  }, [materiais]);

  const userMap = useMemo(() => {
    const map = new Map();
    usuarios.forEach((u) => map.set(Number(u.id_usuario), u));
    return map;
  }, [usuarios]);

  const estoqueByMaterial = useMemo(() => {
    const map = new Map();
    estoques.forEach((e) => map.set(Number(e.id_material), e));
    return map;
  }, [estoques]);

  const filtered = useMemo(() => {
    const q = normalizeText(search);
    return movimentacoes.filter((m) => {
      if (
        filters.id_material !== 'all' &&
        Number(m.id_material) !== Number(filters.id_material)
      ) {
        return false;
      }
      if (filters.tipo !== 'all' && String(m.tipo).toUpperCase() !== filters.tipo) {
        return false;
      }
      if (filters.data_inicio && m.data_movimentacao) {
        if (String(m.data_movimentacao).slice(0, 10) < filters.data_inicio) return false;
      }
      if (filters.data_fim && m.data_movimentacao) {
        if (String(m.data_movimentacao).slice(0, 10) > filters.data_fim) return false;
      }

      if (!q) return true;
      const matName = materialMap.get(Number(m.id_material))?.nome || '';
      const userName = userMap.get(Number(m.id_usuario))?.nome || '';
      return (
        normalizeText(matName).includes(q) ||
        normalizeText(userName).includes(q) ||
        normalizeText(m.tipo).includes(q) ||
        normalizeText(m.observacao).includes(q) ||
        String(m.id_movimentacao).includes(q)
      );
    });
  }, [movimentacoes, filters, search, materialMap, userMap]);

  const pagination = useModulePagination(filtered, 10);

  const openCreate = () => {
    setEditingRow(null);
    setFormData({
      id_material: '',
      id_usuario: user?.id_usuario ? String(user.id_usuario) : '',
      tipo: 'ENTRADA',
      quantidade: '',
      data_movimentacao: '',
      observacao: '',
    });
    setFormErrors({});
    setFormOpen(true);
  };

  const openEdit = (row) => {
    setEditingRow(row);
    setFormData({
      id_material: String(row.id_material || ''),
      id_usuario: row.id_usuario ? String(row.id_usuario) : '',
      tipo: row.tipo || 'ENTRADA',
      quantidade: row.quantidade !== undefined ? String(row.quantidade) : '',
      data_movimentacao: toInputDateTime(row.data_movimentacao),
      observacao: row.observacao || '',
    });
    setFormErrors({});
    setFormOpen(true);
  };

  const validate = () => {
    const errs = {};
    errs.id_material = validateRequired(formData.id_material, 'Material');
    errs.tipo = validateRequired(formData.tipo, 'Tipo');
    errs.quantidade =
      validateRequired(formData.quantidade, 'Quantidade') ||
      validatePositiveNumber(formData.quantidade, 'Quantidade');

    if (!errs.id_material && !errs.quantidade && formData.tipo === 'SAIDA') {
      const est = estoqueByMaterial.get(Number(formData.id_material));
      const disponivel = Number(est?.quantidade_disponivel ?? 0);
      // Em edição de uma saída existente, soma a quantidade anterior ao saldo disponível
      const creditoEdicao =
        editingRow &&
        editingRow.tipo === 'SAIDA' &&
        Number(editingRow.id_material) === Number(formData.id_material)
          ? Number(editingRow.quantidade ?? 0)
          : 0;
      const saldoEfetivo = disponivel + creditoEdicao;

      if (!est && creditoEdicao === 0) {
        errs.quantidade =
          'Este material não possui saldo cadastrado na tabela estoques. Registre uma ENTRADA primeiro.';
      } else if (Number(formData.quantidade) > saldoEfetivo) {
        errs.quantidade = `Saída (${formatDecimal(
          formData.quantidade
        )}) excede o saldo disponível (${formatDecimal(saldoEfetivo)}).`;
      }
    }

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
        id_material: Number(formData.id_material),
        id_usuario: formData.id_usuario ? Number(formData.id_usuario) : null,
        tipo: formData.tipo,
        quantidade: Number(formData.quantidade),
        observacao: formData.observacao.trim() || null,
      };
      if (formData.data_movimentacao) {
        payload.data_movimentacao = new Date(formData.data_movimentacao).toISOString();
      }

      if (editingRow) {
        await movimentacoesService.atualizar(editingRow.id_movimentacao, payload);
        showToast({
          type: 'success',
          title: 'Movimentação atualizada',
          message: 'Registro e saldo de estoque atualizados.',
        });
      } else {
        await movimentacoesService.criar(payload);
        showToast({
          type: 'success',
          title: 'Movimentação registrada',
          message: `${payload.tipo} de ${formatDecimal(payload.quantidade)} registrada.`,
        });
      }
      setFormOpen(false);
      await refreshTables(['movimentacoes_estoque', 'estoques']);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Erro ao registrar movimentação',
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
      await movimentacoesService.remover(deleteTarget.id_movimentacao);
      showToast({
        type: 'success',
        title: 'Movimentação excluída',
        message: `Movimentação #${deleteTarget.id_movimentacao} removida.`,
      });
      setDeleteTarget(null);
      await refreshTables(['movimentacoes_estoque', 'estoques']);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Erro ao excluir movimentação',
        message: err.message,
      });
    } finally {
      setDeleting(false);
    }
  };

  const totalEntradas = movimentacoes.filter((m) => m.tipo === 'ENTRADA').length;
  const totalSaidas = movimentacoes.filter((m) => m.tipo === 'SAIDA').length;

  const selectedStock = formData.id_material
    ? estoqueByMaterial.get(Number(formData.id_material))
    : null;
  const selectedMat = formData.id_material
    ? materialMap.get(Number(formData.id_material))
    : null;

  const columns = [
    {
      key: 'id_movimentacao',
      label: 'ID',
      width: '72px',
      render: (r) => <span className="mono text-muted">#{r.id_movimentacao}</span>,
    },
    {
      key: 'id_material',
      label: 'Material',
      render: (r) => {
        const mat = materialMap.get(Number(r.id_material));
        return <strong>{mat?.nome || `Material #${r.id_material}`}</strong>;
      },
    },
    {
      key: 'tipo',
      label: 'Tipo',
      render: (r) => <StatusBadge value={r.tipo} />,
    },
    {
      key: 'quantidade',
      label: 'Quantidade',
      align: 'right',
      render: (r) => {
        const mat = materialMap.get(Number(r.id_material));
        return (
          <span className="mono">
            {formatDecimal(r.quantidade)} {mat?.unidade_medida || ''}
          </span>
        );
      },
    },
    {
      key: 'id_usuario',
      label: 'Responsável',
      render: (r) => {
        const usr = userMap.get(Number(r.id_usuario));
        return usr?.nome || (r.id_usuario ? `Usuário #${r.id_usuario}` : '—');
      },
    },
    {
      key: 'data_movimentacao',
      label: 'Data / Hora',
      render: (r) => <span className="mono">{formatDateTime(r.data_movimentacao)}</span>,
    },
  ];

  return (
    <ModuleLayout
      breadcrumb="Estoque"
      tableName="movimentacoes_estoque"
      title="Movimentações de Estoque"
      description="Registro de entradas e saídas com validação automática contra saldo disponível."
      addLabel="Nova Movimentação"
      onAdd={openCreate}
      onRefresh={() => refreshTables(['movimentacoes_estoque', 'materiais', 'usuarios', 'estoques'])}
      loading={Boolean(loadingByTable.movimentacoes_estoque)}
      apiError={errorsByTable.movimentacoes_estoque}
      summaryCards={[
        { label: 'Total de Movimentações', value: movimentacoes.length },
        { label: 'Entradas', value: totalEntradas, color: 'var(--success)' },
        { label: 'Saídas', value: totalSaidas, color: 'var(--danger)' },
      ]}
      searchValue={search}
      onSearchChange={(val) => {
        setSearch(val);
        pagination.setCurrentPage(1);
      }}
      searchPlaceholder="Pesquisar por material, usuário ou observação..."
      filters={[
        {
          key: 'id_material',
          label: 'Material',
          allLabel: 'Material: Todos',
          options: materiais.map((m) => ({
            value: String(m.id_material),
            label: m.nome,
          })),
        },
        {
          key: 'tipo',
          label: 'Tipo',
          allLabel: 'Tipo: Todos',
          options: [
            { value: 'ENTRADA', label: 'ENTRADA' },
            { value: 'SAIDA', label: 'SAIDA' },
          ],
        },
        { key: 'data_inicio', label: 'De', type: 'date' },
        { key: 'data_fim', label: 'Até', type: 'date' },
      ]}
      filterValues={filters}
      onFilterChange={(k, v) => {
        setFilters((p) => ({ ...p, [k]: v }));
        pagination.setCurrentPage(1);
      }}
      onFilterReset={() => {
        setFilters({ id_material: 'all', tipo: 'all', data_inicio: '', data_fim: '' });
        pagination.setCurrentPage(1);
      }}
      columns={columns}
      rows={pagination.paginatedRows}
      rowKey="id_movimentacao"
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
            ? `Editar Movimentação #${editingRow.id_movimentacao}`
            : 'Registrar Movimentação de Estoque'
        }
        subtitle="Tabela 05 — movimentacoes_estoque"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setFormOpen(false)}>
              Cancelar
            </button>
            <button type="submit" form="mov-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Salvando...' : editingRow ? 'Salvar Alterações' : 'Registrar'}
            </button>
          </>
        }
      >
        <form id="mov-form" onSubmit={handleSubmit} className="form-grid">
          <div className="form-field full-width">
            <label className="form-label" htmlFor="mov-mat">
              Material <span className="required-mark">*</span>
            </label>
            <select
              id="mov-mat"
              className="form-select"
              value={formData.id_material}
              onChange={(e) => setFormData((p) => ({ ...p, id_material: e.target.value }))}
            >
              <option value="">Selecione um material...</option>
              {materiais.map((m) => (
                <option key={m.id_material} value={m.id_material}>
                  {m.nome} ({m.unidade_medida})
                </option>
              ))}
            </select>
            {formErrors.id_material && (
              <span className="form-error">{formErrors.id_material}</span>
            )}
            {formData.id_material && (
              <span className="form-help">
                Saldo atual disponível:{' '}
                <strong className="mono">
                  {selectedStock
                    ? `${formatDecimal(selectedStock.quantidade_disponivel)} ${selectedMat?.unidade_medida || ''}`
                    : 'Sem registro na tabela estoques'}
                </strong>
              </span>
            )}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="mov-tipo">
              Tipo <span className="required-mark">*</span>
            </label>
            <select
              id="mov-tipo"
              className="form-select"
              value={formData.tipo}
              onChange={(e) => setFormData((p) => ({ ...p, tipo: e.target.value }))}
            >
              <option value="ENTRADA">ENTRADA</option>
              <option value="SAIDA">SAIDA</option>
            </select>
            {formErrors.tipo && <span className="form-error">{formErrors.tipo}</span>}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="mov-qtd">
              Quantidade <span className="required-mark">*</span>
            </label>
            <input
              id="mov-qtd"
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
            <label className="form-label" htmlFor="mov-usr">
              Usuário Responsável
            </label>
            <select
              id="mov-usr"
              className="form-select"
              value={formData.id_usuario}
              onChange={(e) => setFormData((p) => ({ ...p, id_usuario: e.target.value }))}
            >
              <option value="">Selecione o responsável...</option>
              {usuarios.map((u) => (
                <option key={u.id_usuario} value={u.id_usuario}>
                  {u.nome}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="mov-data">
              Data/Hora (opcional)
            </label>
            <input
              id="mov-data"
              type="datetime-local"
              className="form-input"
              value={formData.data_movimentacao}
              onChange={(e) =>
                setFormData((p) => ({ ...p, data_movimentacao: e.target.value }))
              }
            />
          </div>

          <div className="form-field full-width">
            <label className="form-label" htmlFor="mov-obs">
              Observação
            </label>
            <textarea
              id="mov-obs"
              className="form-textarea"
              value={formData.observacao}
              onChange={(e) => setFormData((p) => ({ ...p, observacao: e.target.value }))}
              placeholder="Nota fiscal, ordem de produção atendida, motivo do ajuste..."
            />
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(detailRow)}
        onClose={() => setDetailRow(null)}
        size="md"
        title={detailRow ? `Movimentação #${detailRow.id_movimentacao}` : ''}
        subtitle="Detalhes da movimentação e saldo atual do material"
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
                <span className="detail-label">Material</span>
                <span className="detail-value">
                  {materialMap.get(Number(detailRow.id_material))?.nome ||
                    `#${detailRow.id_material}`}
                </span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Tipo</span>
                <span className="detail-value">
                  <StatusBadge value={detailRow.tipo} />
                </span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Quantidade</span>
                <span className="detail-value mono">{formatDecimal(detailRow.quantidade)}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Usuário Responsável</span>
                <span className="detail-value">
                  {userMap.get(Number(detailRow.id_usuario))?.nome || '—'}
                </span>
              </div>
              <div className="detail-item full-width">
                <span className="detail-label">Data da Movimentação</span>
                <span className="detail-value mono">
                  {formatDateTime(detailRow.data_movimentacao)}
                </span>
              </div>
              <div className="detail-item full-width">
                <span className="detail-label">Observação</span>
                <span className="detail-value">{detailRow.observacao || '—'}</span>
              </div>
            </div>

            <div className="detail-relations-section">
              <h3 className="detail-relations-title">
                <Warehouse size={16} /> Saldo Atual em Estoque
              </h3>
              <p style={{ fontSize: 13, margin: 0 }}>
                Saldo disponível atual:{' '}
                <strong className="mono">
                  {formatDecimal(
                    estoqueByMaterial.get(Number(detailRow.id_material))?.quantidade_disponivel
                  )}
                </strong>
              </p>
            </div>
          </>
        )}
      </Modal>

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        entityLabel="movimentação"
        recordName={
          deleteTarget
            ? `#${deleteTarget.id_movimentacao} (${deleteTarget.tipo} · ${formatDecimal(deleteTarget.quantidade)})`
            : ''
        }
      />
    </ModuleLayout>
  );
}
