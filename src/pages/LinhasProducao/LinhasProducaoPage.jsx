import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Cog } from 'lucide-react';
import ModuleLayout from '../../components/ModuleLayout/ModuleLayout';
import Modal from '../../components/Modal/Modal';
import ConfirmDeleteModal from '../../components/Modal/ConfirmDeleteModal';
import StatusBadge from '../../components/StatusBadge/StatusBadge';
import { useControlTower } from '../../context/ControlTowerContext';
import { useToast } from '../../context/ToastContext';
import { useModulePagination } from '../../hooks/useModulePagination';
import linhasProducaoService from '../../services/linhasProducaoService';
import {
  formatDate,
  formatDecimal,
  isStatusFinalized,
  normalizeText,
} from '../../utils/formatters';
import {
  validateMaxLength,
  validatePositiveNumber,
  validateRequired,
} from '../../utils/validators';

const LINHA_STATUS_OPTIONS = ['Operando', 'Disponível', 'Manutenção', 'Parada'];

const INITIAL_FORM = {
  nome: '',
  capacidade_diaria: '',
  unidade_medida: '',
  status: 'Operando',
};

export default function LinhasProducaoPage() {
  const { tables, loadingByTable, errorsByTable, loadTables, refreshTables } =
    useControlTower();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ status: 'all', sobrecarga: 'all' });

  const [formOpen, setFormOpen] = useState(false);
  const [editingRow, setEditingRow] = useState(null);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [detailRow, setDetailRow] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    loadTables(['linhas_producao', 'ordens_producao', 'produtos', 'alertas']);
  }, [loadTables]);

  const linhas = tables.linhas_producao || [];
  const ordens = tables.ordens_producao || [];
  const produtos = tables.produtos || [];
  const alertas = tables.alertas || [];

  const produtoMap = useMemo(() => {
    const map = new Map();
    produtos.forEach((p) => map.set(Number(p.id_produto), p));
    return map;
  }, [produtos]);

  /**
   * Calcula a carga planejada ativa por linha (ordens não finalizadas)
   * e estima a taxa diária quando há datas de início e previsão.
   */
  const lineLoadStats = useMemo(() => {
    const map = new Map();
    linhas.forEach((l) => {
      const linked = ordens.filter((o) => Number(o.id_linha) === Number(l.id_linha));
      const activeOrders = linked.filter((o) => !isStatusFinalized(o.status));
      const activePlannedTotal = activeOrders.reduce(
        (sum, o) => sum + Number(o.quantidade_planejada || 0),
        0
      );

      // Soma da demanda diária estimada nas ordens ativas
      const estimatedDailyDemand = activeOrders.reduce((sum, o) => {
        const qty = Number(o.quantidade_planejada || 0);
        if (o.data_inicio && o.data_previsao) {
          const d1 = new Date(o.data_inicio);
          const d2 = new Date(o.data_previsao);
          const diffDays = Math.max(
            1,
            Math.round((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24)) + 1
          );
          return sum + qty / diffDays;
        }
        return sum + qty;
      }, 0);

      const cap = Number(l.capacidade_diaria || 0);
      const overloaded = cap > 0 && estimatedDailyDemand > cap;

      map.set(Number(l.id_linha), {
        totalOrders: linked.length,
        activeOrdersCount: activeOrders.length,
        activePlannedTotal,
        estimatedDailyDemand,
        overloaded,
      });
    });
    return map;
  }, [linhas, ordens]);

  const statusOptions = useMemo(() => {
    const set = new Set(LINHA_STATUS_OPTIONS);
    linhas.forEach((l) => {
      if (l.status) set.add(l.status);
    });
    return Array.from(set).map((s) => ({ value: s, label: s }));
  }, [linhas]);

  const filtered = useMemo(() => {
    const q = normalizeText(search);
    return linhas.filter((l) => {
      if (filters.status !== 'all' && l.status !== filters.status) return false;
      const stats = lineLoadStats.get(Number(l.id_linha));
      if (filters.sobrecarga === 'sim' && !stats?.overloaded) return false;
      if (filters.sobrecarga === 'nao' && stats?.overloaded) return false;

      if (!q) return true;
      return (
        normalizeText(l.nome).includes(q) ||
        normalizeText(l.status).includes(q) ||
        normalizeText(l.unidade_medida).includes(q) ||
        String(l.id_linha).includes(q)
      );
    });
  }, [linhas, filters, search, lineLoadStats]);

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
      capacidade_diaria:
        row.capacidade_diaria !== null && row.capacidade_diaria !== undefined
          ? String(row.capacidade_diaria)
          : '',
      unidade_medida: row.unidade_medida || '',
      status: row.status || 'Operando',
    });
    setFormErrors({});
    setFormOpen(true);
  };

  const validate = () => {
    const errs = {};
    errs.nome =
      validateRequired(formData.nome, 'Nome') ||
      validateMaxLength(formData.nome, 100, 'Nome');
    errs.capacidade_diaria = validatePositiveNumber(
      formData.capacidade_diaria,
      'Capacidade Diária',
      { allowZero: true }
    );
    errs.unidade_medida = validateMaxLength(
      formData.unidade_medida,
      20,
      'Unidade de Medida'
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
        nome: formData.nome.trim(),
        capacidade_diaria:
          formData.capacidade_diaria !== '' ? Number(formData.capacidade_diaria) : null,
        unidade_medida: formData.unidade_medida.trim() || null,
        status: formData.status.trim() || null,
      };
      if (editingRow) {
        await linhasProducaoService.atualizar(editingRow.id_linha, payload);
        showToast({
          type: 'success',
          title: 'Linha atualizada',
          message: `"${payload.nome}" atualizada com sucesso.`,
        });
      } else {
        await linhasProducaoService.criar(payload);
        showToast({
          type: 'success',
          title: 'Linha cadastrada',
          message: `"${payload.nome}" cadastrada com sucesso.`,
        });
      }
      setFormOpen(false);
      await refreshTables(['linhas_producao']);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Erro ao salvar linha de produção',
        message: err.message,
      });
    } finally {
      setSaving(false);
    }
  };

  const deleteDependencies = useMemo(() => {
    if (!deleteTarget) return [];
    const deps = [];
    const id = Number(deleteTarget.id_linha);
    const linkedOrders = ordens.filter((o) => Number(o.id_linha) === id);
    const linkedAlerts = alertas.filter((a) => Number(a.id_linha) === id);

    if (linkedOrders.length > 0) {
      deps.push({
        tableLabel: 'Ordens de Produção (tabela ordens_producao)',
        items: linkedOrders.map((o) => `Ordem #${o.id_ordem} (${o.status || 'Sem status'})`),
      });
    }
    if (linkedAlerts.length > 0) {
      deps.push({
        tableLabel: 'Alertas (tabela alertas)',
        items: linkedAlerts.map((a) => `Alerta #${a.id_alerta} (${a.tipo})`),
      });
    }
    return deps;
  }, [deleteTarget, ordens, alertas]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleteDependencies.length > 0) return;
    setDeleting(true);
    try {
      await linhasProducaoService.remover(deleteTarget.id_linha);
      showToast({
        type: 'success',
        title: 'Linha excluída',
        message: `Linha "${deleteTarget.nome}" removida.`,
      });
      setDeleteTarget(null);
      await refreshTables(['linhas_producao']);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Erro ao excluir linha',
        message: err.message,
      });
    } finally {
      setDeleting(false);
    }
  };

  const overloadedCount = linhas.filter(
    (l) => lineLoadStats.get(Number(l.id_linha))?.overloaded
  ).length;

  const columns = [
    {
      key: 'id_linha',
      label: 'ID',
      width: '72px',
      render: (r) => <span className="mono text-muted">#{r.id_linha}</span>,
    },
    {
      key: 'nome',
      label: 'Linha de Produção',
      render: (r) => <strong>{r.nome}</strong>,
    },
    {
      key: 'capacidade_diaria',
      label: 'Capacidade Diária',
      align: 'right',
      render: (r) => (
        <span className="mono">
          {formatDecimal(r.capacidade_diaria)} {r.unidade_medida || ''}
        </span>
      ),
    },
    {
      key: 'demanda_ativa',
      label: 'Demanda Diária Est.',
      align: 'right',
      render: (r) => {
        const stats = lineLoadStats.get(Number(r.id_linha));
        return (
          <span className="mono">
            {formatDecimal(stats?.estimatedDailyDemand || 0)} {r.unidade_medida || ''}
          </span>
        );
      },
    },
    {
      key: 'sobrecarga',
      label: 'Carga',
      render: (r) => {
        const stats = lineLoadStats.get(Number(r.id_linha));
        return stats?.overloaded ? (
          <StatusBadge value="Possível Sobrecarga" variant="danger" />
        ) : (
          <StatusBadge value="Dentro da Capacidade" variant="success" />
        );
      },
    },
    {
      key: 'status',
      label: 'Status',
      render: (r) => <StatusBadge value={r.status || 'Sem status'} />,
    },
  ];

  const detailOrders = detailRow
    ? ordens.filter((o) => Number(o.id_linha) === Number(detailRow.id_linha))
    : [];
  const detailAlerts = detailRow
    ? alertas.filter((a) => Number(a.id_linha) === Number(detailRow.id_linha))
    : [];

  return (
    <ModuleLayout
      breadcrumb="Produção"
      tableName="linhas_producao"
      title="Linhas de Produção"
      description="Capacidade diária instalada, status operacional e detecção automática de possíveis sobrecargas."
      addLabel="Nova Linha"
      onAdd={openCreate}
      onRefresh={() => refreshTables(['linhas_producao', 'ordens_producao', 'alertas'])}
      loading={Boolean(loadingByTable.linhas_producao)}
      apiError={errorsByTable.linhas_producao}
      summaryCards={[
        { label: 'Total de Linhas', value: linhas.length },
        {
          label: 'Linhas com Possível Sobrecarga',
          value: overloadedCount,
          color: overloadedCount > 0 ? 'var(--danger)' : 'var(--success)',
        },
      ]}
      searchValue={search}
      onSearchChange={(val) => {
        setSearch(val);
        pagination.setCurrentPage(1);
      }}
      searchPlaceholder="Pesquisar por nome, unidade ou status..."
      filters={[
        {
          key: 'status',
          label: 'Status',
          allLabel: 'Status: Todos',
          options: statusOptions,
        },
        {
          key: 'sobrecarga',
          label: 'Carga',
          allLabel: 'Carga: Todas',
          options: [
            { value: 'sim', label: 'Possível Sobrecarga' },
            { value: 'nao', label: 'Dentro da Capacidade' },
          ],
        },
      ]}
      filterValues={filters}
      onFilterChange={(k, v) => {
        setFilters((p) => ({ ...p, [k]: v }));
        pagination.setCurrentPage(1);
      }}
      onFilterReset={() => {
        setFilters({ status: 'all', sobrecarga: 'all' });
        pagination.setCurrentPage(1);
      }}
      columns={columns}
      rows={pagination.paginatedRows}
      rowKey="id_linha"
      getRowClassName={(r) =>
        lineLoadStats.get(Number(r.id_linha))?.overloaded ? 'row-highlight-danger' : ''
      }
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
            ? `Editar Linha #${editingRow.id_linha}`
            : 'Cadastrar Linha de Produção'
        }
        subtitle="Tabela 10 — linhas_producao"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setFormOpen(false)}>
              Cancelar
            </button>
            <button type="submit" form="linha-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Salvando...' : editingRow ? 'Salvar Alterações' : 'Cadastrar'}
            </button>
          </>
        }
      >
        <form id="linha-form" onSubmit={handleSubmit} className="form-grid">
          <div className="form-field full-width">
            <label className="form-label" htmlFor="lin-nome">
              Nome <span className="required-mark">*</span>
            </label>
            <input
              id="lin-nome"
              type="text"
              className="form-input"
              maxLength={100}
              value={formData.nome}
              onChange={(e) => setFormData((p) => ({ ...p, nome: e.target.value }))}
              placeholder="Ex.: Linha de Extrusão 01"
            />
            {formErrors.nome && <span className="form-error">{formErrors.nome}</span>}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="lin-cap">
              Capacidade Diária
            </label>
            <input
              id="lin-cap"
              type="number"
              step="0.01"
              min="0"
              className="form-input"
              value={formData.capacidade_diaria}
              onChange={(e) =>
                setFormData((p) => ({ ...p, capacidade_diaria: e.target.value }))
              }
            />
            {formErrors.capacidade_diaria && (
              <span className="form-error">{formErrors.capacidade_diaria}</span>
            )}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="lin-un">
              Unidade de Medida
            </label>
            <input
              id="lin-un"
              type="text"
              className="form-input"
              maxLength={20}
              value={formData.unidade_medida}
              onChange={(e) =>
                setFormData((p) => ({ ...p, unidade_medida: e.target.value }))
              }
              placeholder="Ex.: m/dia, kg/dia"
            />
            {formErrors.unidade_medida && (
              <span className="form-error">{formErrors.unidade_medida}</span>
            )}
          </div>

          <div className="form-field full-width">
            <label className="form-label" htmlFor="lin-status">
              Status
            </label>
            <select
              id="lin-status"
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
        </form>
      </Modal>

      <Modal
        open={Boolean(detailRow)}
        onClose={() => setDetailRow(null)}
        size="lg"
        title={detailRow ? `Linha: ${detailRow.nome}` : ''}
        subtitle="Capacidade produtiva, ordens programadas e alertas"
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
                <span className="detail-label">ID Linha</span>
                <span className="detail-value mono">#{detailRow.id_linha}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Status</span>
                <span className="detail-value">
                  <StatusBadge value={detailRow.status || 'Sem status'} />
                </span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Capacidade Diária</span>
                <span className="detail-value mono">
                  {formatDecimal(detailRow.capacidade_diaria)} {detailRow.unidade_medida || ''}
                </span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Demanda Diária Estimada</span>
                <span className="detail-value mono">
                  {formatDecimal(
                    lineLoadStats.get(Number(detailRow.id_linha))?.estimatedDailyDemand || 0
                  )}{' '}
                  {detailRow.unidade_medida || ''}
                </span>
              </div>
            </div>

            <div className="detail-relations-section">
              <h3 className="detail-relations-title">
                <Cog size={16} /> Ordens de Produção Vinculadas ({detailOrders.length})
              </h3>
              {detailOrders.length === 0 ? (
                <p className="text-muted" style={{ fontSize: 13 }}>
                  Nenhuma ordem de produção associada a esta linha.
                </p>
              ) : (
                <div className="mini-table-wrap">
                  <table className="mini-table">
                    <thead>
                      <tr>
                        <th>Ordem</th>
                        <th>Produto</th>
                        <th>Qtd. Planejada</th>
                        <th>Início</th>
                        <th>Previsão</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailOrders.map((o) => (
                        <tr key={o.id_ordem}>
                          <td className="mono">#{o.id_ordem}</td>
                          <td>{produtoMap.get(Number(o.id_produto))?.nome || `#${o.id_produto}`}</td>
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

            {detailAlerts.length > 0 && (
              <div className="detail-relations-section">
                <h3 className="detail-relations-title">
                  <AlertTriangle size={16} /> Alertas da Linha ({detailAlerts.length})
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
        entityLabel="linha de produção"
        recordName={deleteTarget ? `#${deleteTarget.id_linha} — ${deleteTarget.nome}` : ''}
        dependencies={deleteDependencies}
      />
    </ModuleLayout>
  );
}
