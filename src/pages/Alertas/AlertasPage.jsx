import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ShieldAlert } from 'lucide-react';
import ModuleLayout from '../../components/ModuleLayout/ModuleLayout';
import Modal from '../../components/Modal/Modal';
import ConfirmDeleteModal from '../../components/Modal/ConfirmDeleteModal';
import StatusBadge from '../../components/StatusBadge/StatusBadge';
import { useControlTower } from '../../context/ControlTowerContext';
import { useToast } from '../../context/ToastContext';
import { useModulePagination } from '../../hooks/useModulePagination';
import alertasService from '../../services/alertasService';
import { formatDateTime, normalizeText } from '../../utils/formatters';
import { validateMaxLength, validateRequired } from '../../utils/validators';

const CRITICIDADE_PADRAO = ['Crítico', 'Médio', 'Baixo'];
const STATUS_PADRAO = ['Aberto', 'Em Análise', 'Resolvido'];

const INITIAL_FORM = {
  id_material: '',
  id_pedido: '',
  id_linha: '',
  tipo: '',
  nivel_criticidade: 'Médio',
  descricao: '',
  status: 'Aberto',
};

export default function AlertasPage() {
  const { tables, loadingByTable, errorsByTable, loadTables, refreshTables } =
    useControlTower();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({
    criticidade: 'all',
    status: 'all',
    entidade: 'all',
  });

  const [formOpen, setFormOpen] = useState(false);
  const [editingRow, setEditingRow] = useState(null);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [detailRow, setDetailRow] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    loadTables(['alertas', 'materiais', 'pedidos', 'clientes', 'linhas_producao']);
  }, [loadTables]);

  const alertas = tables.alertas || [];
  const materiais = tables.materiais || [];
  const pedidos = tables.pedidos || [];
  const clientes = tables.clientes || [];
  const linhas = tables.linhas_producao || [];

  const materialMap = useMemo(() => {
    const map = new Map();
    materiais.forEach((m) => map.set(Number(m.id_material), m));
    return map;
  }, [materiais]);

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

  const linhaMap = useMemo(() => {
    const map = new Map();
    linhas.forEach((l) => map.set(Number(l.id_linha), l));
    return map;
  }, [linhas]);

  const criticidadeOptions = useMemo(() => {
    const set = new Set(CRITICIDADE_PADRAO);
    alertas.forEach((a) => {
      if (a.nivel_criticidade) set.add(a.nivel_criticidade);
    });
    return Array.from(set).map((c) => ({ value: c, label: c }));
  }, [alertas]);

  const statusOptions = useMemo(() => {
    const set = new Set(STATUS_PADRAO);
    alertas.forEach((a) => {
      if (a.status) set.add(a.status);
    });
    return Array.from(set).map((s) => ({ value: s, label: s }));
  }, [alertas]);

  const filtered = useMemo(() => {
    const q = normalizeText(search);
    return alertas.filter((a) => {
      if (filters.criticidade !== 'all' && a.nivel_criticidade !== filters.criticidade) {
        return false;
      }
      if (filters.status !== 'all' && a.status !== filters.status) return false;
      if (filters.entidade === 'material' && !a.id_material) return false;
      if (filters.entidade === 'pedido' && !a.id_pedido) return false;
      if (filters.entidade === 'linha' && !a.id_linha) return false;

      if (!q) return true;
      const matName = materialMap.get(Number(a.id_material))?.nome || '';
      const linName = linhaMap.get(Number(a.id_linha))?.nome || '';
      return (
        normalizeText(a.tipo).includes(q) ||
        normalizeText(a.descricao).includes(q) ||
        normalizeText(a.nivel_criticidade).includes(q) ||
        normalizeText(matName).includes(q) ||
        normalizeText(linName).includes(q) ||
        String(a.id_alerta).includes(q)
      );
    });
  }, [alertas, filters, search, materialMap, linhaMap]);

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
      id_material: row.id_material ? String(row.id_material) : '',
      id_pedido: row.id_pedido ? String(row.id_pedido) : '',
      id_linha: row.id_linha ? String(row.id_linha) : '',
      tipo: row.tipo || '',
      nivel_criticidade: row.nivel_criticidade || 'Médio',
      descricao: row.descricao || '',
      status: row.status || 'Aberto',
    });
    setFormErrors({});
    setFormOpen(true);
  };

  const validate = () => {
    const errs = {};
    errs.tipo =
      validateRequired(formData.tipo, 'Tipo') ||
      validateMaxLength(formData.tipo, 50, 'Tipo');
    errs.nivel_criticidade =
      validateRequired(formData.nivel_criticidade, 'Nível de Criticidade') ||
      validateMaxLength(formData.nivel_criticidade, 20, 'Nível de Criticidade');
    errs.descricao = validateRequired(formData.descricao, 'Descrição');
    errs.status = validateMaxLength(formData.status, 30, 'Status');

    // REGRA OBRIGATÓRIA: pelo menos um material, pedido ou linha de produção
    if (!formData.id_material && !formData.id_pedido && !formData.id_linha) {
      errs.associacao =
        'Regra obrigatória: o alerta deve estar associado a pelo menos um Material, Pedido ou Linha de Produção.';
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
        id_material: formData.id_material ? Number(formData.id_material) : null,
        id_pedido: formData.id_pedido ? Number(formData.id_pedido) : null,
        id_linha: formData.id_linha ? Number(formData.id_linha) : null,
        tipo: formData.tipo.trim(),
        nivel_criticidade: formData.nivel_criticidade.trim(),
        descricao: formData.descricao.trim(),
        status: formData.status.trim() || null,
      };
      if (editingRow) {
        await alertasService.atualizar(editingRow.id_alerta, payload);
        showToast({
          type: 'success',
          title: 'Alerta atualizado',
          message: `Alerta #${editingRow.id_alerta} atualizado.`,
        });
      } else {
        await alertasService.criar(payload);
        showToast({
          type: 'success',
          title: 'Alerta cadastrado',
          message: 'Novo alerta registrado no sistema.',
        });
      }
      setFormOpen(false);
      await refreshTables(['alertas']);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Erro ao salvar alerta',
        message: err.message,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleResolveAlert = async (row) => {
    try {
      await alertasService.atualizar(row.id_alerta, {
        ...row,
        status: 'Resolvido',
      });
      showToast({
        type: 'success',
        title: 'Alerta resolvido',
        message: `Status do Alerta #${row.id_alerta} atualizado para Resolvido.`,
      });
      await refreshTables(['alertas']);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Erro ao atualizar alerta',
        message: err.message,
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await alertasService.remover(deleteTarget.id_alerta);
      showToast({
        type: 'success',
        title: 'Alerta excluído',
        message: `Alerta #${deleteTarget.id_alerta} removido.`,
      });
      setDeleteTarget(null);
      await refreshTables(['alertas']);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Erro ao excluir alerta',
        message: err.message,
      });
    } finally {
      setDeleting(false);
    }
  };

  const criticosCount = alertas.filter((a) =>
    normalizeText(a.nivel_criticidade).includes('crit')
  ).length;
  const resolvidosCount = alertas.filter((a) =>
    normalizeText(a.status).includes('resolvid')
  ).length;

  const renderRelatedEntities = (row) => {
    const badges = [];
    if (row.id_material) {
      const m = materialMap.get(Number(row.id_material));
      badges.push(`Material: ${m?.nome || `#${row.id_material}`}`);
    }
    if (row.id_pedido) {
      badges.push(`Pedido #${row.id_pedido}`);
    }
    if (row.id_linha) {
      const l = linhaMap.get(Number(row.id_linha));
      badges.push(`Linha: ${l?.nome || `#${row.id_linha}`}`);
    }
    return badges.length > 0 ? badges.join(' · ') : 'Sem associação';
  };

  const columns = [
    {
      key: 'id_alerta',
      label: 'ID',
      width: '72px',
      render: (r) => <span className="mono text-muted">#{r.id_alerta}</span>,
    },
    {
      key: 'tipo',
      label: 'Tipo / Descrição',
      render: (r) => (
        <div>
          <strong>{r.tipo}</strong>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{r.descricao}</div>
        </div>
      ),
    },
    {
      key: 'entidades',
      label: 'Entidade Relacionada',
      render: (r) => <span style={{ fontSize: 12.5 }}>{renderRelatedEntities(r)}</span>,
    },
    {
      key: 'nivel_criticidade',
      label: 'Criticidade',
      render: (r) => <StatusBadge value={r.nivel_criticidade} />,
    },
    {
      key: 'status',
      label: 'Status',
      render: (r) => <StatusBadge value={r.status || 'Sem status'} />,
    },
    {
      key: 'data_criacao',
      label: 'Criação',
      render: (r) => <span className="mono">{formatDateTime(r.data_criacao)}</span>,
    },
  ];

  return (
    <ModuleLayout
      breadcrumb="Logística & Monitoramento"
      tableName="alertas"
      title="Alertas"
      description="Monitoramento de criticidades relacionadas a materiais, pedidos e linhas de produção."
      addLabel="Novo Alerta"
      onAdd={openCreate}
      onRefresh={() =>
        refreshTables(['alertas', 'materiais', 'pedidos', 'linhas_producao'])
      }
      loading={Boolean(loadingByTable.alertas)}
      apiError={errorsByTable.alertas}
      summaryCards={[
        { label: 'Total de Alertas', value: alertas.length },
        {
          label: 'Alertas Críticos',
          value: criticosCount,
          color: criticosCount > 0 ? 'var(--danger)' : undefined,
        },
        { label: 'Resolvidos', value: resolvidosCount, color: 'var(--success)' },
      ]}
      searchValue={search}
      onSearchChange={(val) => {
        setSearch(val);
        pagination.setCurrentPage(1);
      }}
      searchPlaceholder="Pesquisar por tipo, descrição ou entidade relacionada..."
      filters={[
        {
          key: 'criticidade',
          label: 'Criticidade',
          allLabel: 'Criticidade: Todas',
          options: criticidadeOptions,
        },
        {
          key: 'status',
          label: 'Status',
          allLabel: 'Status: Todos',
          options: statusOptions,
        },
        {
          key: 'entidade',
          label: 'Origem',
          allLabel: 'Origem: Todas',
          options: [
            { value: 'material', label: 'Relacionados a Materiais' },
            { value: 'pedido', label: 'Relacionados a Pedidos' },
            { value: 'linha', label: 'Relacionados a Linhas' },
          ],
        },
      ]}
      filterValues={filters}
      onFilterChange={(k, v) => {
        setFilters((p) => ({ ...p, [k]: v }));
        pagination.setCurrentPage(1);
      }}
      onFilterReset={() => {
        setFilters({ criticidade: 'all', status: 'all', entidade: 'all' });
        pagination.setCurrentPage(1);
      }}
      columns={columns}
      rows={pagination.paginatedRows}
      rowKey="id_alerta"
      getRowClassName={(r) =>
        normalizeText(r.nivel_criticidade).includes('crit') &&
        !normalizeText(r.status).includes('resolvid')
          ? 'row-highlight-danger'
          : ''
      }
      extraActions={(r) =>
        !normalizeText(r.status).includes('resolvid') ? (
          <button
            type="button"
            className="btn-icon"
            title="Marcar alerta como Resolvido"
            onClick={() => handleResolveAlert(r)}
          >
            <CheckCircle2 size={15} color="var(--success)" />
          </button>
        ) : null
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
        size="lg"
        title={editingRow ? `Editar Alerta #${editingRow.id_alerta}` : 'Cadastrar Alerta'}
        subtitle="Tabela 14 — alertas"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setFormOpen(false)}>
              Cancelar
            </button>
            <button type="submit" form="alerta-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Salvando...' : editingRow ? 'Salvar Alterações' : 'Cadastrar'}
            </button>
          </>
        }
      >
        <form id="alerta-form" onSubmit={handleSubmit} className="form-grid">
          <div className="form-field full-width">
            <div className="alert-banner info" style={{ marginBottom: 0 }}>
              <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                <strong>Regra Obrigatória:</strong> Todo alerta deve estar associado a pelo
                menos um <strong>Material</strong>, <strong>Pedido</strong> ou{' '}
                <strong>Linha de Produção</strong>.
              </span>
            </div>
            {formErrors.associacao && (
              <span className="form-error">{formErrors.associacao}</span>
            )}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="al-tipo">
              Tipo <span className="required-mark">*</span>
            </label>
            <input
              id="al-tipo"
              type="text"
              className="form-input"
              maxLength={50}
              value={formData.tipo}
              onChange={(e) => setFormData((p) => ({ ...p, tipo: e.target.value }))}
              placeholder="Ex.: Estoque Crítico, Risco de Atraso, Sobrecarga"
            />
            {formErrors.tipo && <span className="form-error">{formErrors.tipo}</span>}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="al-crit">
              Nível de Criticidade <span className="required-mark">*</span>
            </label>
            <select
              id="al-crit"
              className="form-select"
              value={formData.nivel_criticidade}
              onChange={(e) =>
                setFormData((p) => ({ ...p, nivel_criticidade: e.target.value }))
              }
            >
              {criticidadeOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {formErrors.nivel_criticidade && (
              <span className="form-error">{formErrors.nivel_criticidade}</span>
            )}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="al-status">
              Status
            </label>
            <select
              id="al-status"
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
            <label className="form-label" htmlFor="al-mat">
              Material Relacionado
            </label>
            <select
              id="al-mat"
              className="form-select"
              value={formData.id_material}
              onChange={(e) => setFormData((p) => ({ ...p, id_material: e.target.value }))}
            >
              <option value="">Nenhum material</option>
              {materiais.map((m) => (
                <option key={m.id_material} value={m.id_material}>
                  {m.nome}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="al-ped">
              Pedido Relacionado
            </label>
            <select
              id="al-ped"
              className="form-select"
              value={formData.id_pedido}
              onChange={(e) => setFormData((p) => ({ ...p, id_pedido: e.target.value }))}
            >
              <option value="">Nenhum pedido</option>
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
            <label className="form-label" htmlFor="al-lin">
              Linha de Produção Relacionada
            </label>
            <select
              id="al-lin"
              className="form-select"
              value={formData.id_linha}
              onChange={(e) => setFormData((p) => ({ ...p, id_linha: e.target.value }))}
            >
              <option value="">Nenhuma linha</option>
              {linhas.map((l) => (
                <option key={l.id_linha} value={l.id_linha}>
                  {l.nome}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field full-width">
            <label className="form-label" htmlFor="al-desc">
              Descrição <span className="required-mark">*</span>
            </label>
            <textarea
              id="al-desc"
              className="form-textarea"
              value={formData.descricao}
              onChange={(e) => setFormData((p) => ({ ...p, descricao: e.target.value }))}
              placeholder="Descreva a situação crítica identificada e o impacto operacional..."
            />
            {formErrors.descricao && (
              <span className="form-error">{formErrors.descricao}</span>
            )}
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(detailRow)}
        onClose={() => setDetailRow(null)}
        size="md"
        title={detailRow ? `Alerta #${detailRow.id_alerta} — ${detailRow.tipo}` : ''}
        subtitle="Detalhes do alerta e entidades impactadas"
        footer={
          <button type="button" className="btn btn-secondary" onClick={() => setDetailRow(null)}>
            Fechar
          </button>
        }
      >
        {detailRow && (
          <div className="detail-grid">
            <div className="detail-item">
              <span className="detail-label">Criticidade</span>
              <span className="detail-value">
                <StatusBadge value={detailRow.nivel_criticidade} />
              </span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Status</span>
              <span className="detail-value">
                <StatusBadge value={detailRow.status || 'Sem status'} />
              </span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Material</span>
              <span className="detail-value">
                {detailRow.id_material
                  ? materialMap.get(Number(detailRow.id_material))?.nome ||
                    `#${detailRow.id_material}`
                  : '—'}
              </span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Pedido</span>
              <span className="detail-value mono">
                {detailRow.id_pedido ? `#${detailRow.id_pedido}` : '—'}
              </span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Linha de Produção</span>
              <span className="detail-value">
                {detailRow.id_linha
                  ? linhaMap.get(Number(detailRow.id_linha))?.nome ||
                    `#${detailRow.id_linha}`
                  : '—'}
              </span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Data de Criação</span>
              <span className="detail-value mono">
                {formatDateTime(detailRow.data_criacao)}
              </span>
            </div>
            <div className="detail-item full-width">
              <span className="detail-label">Descrição</span>
              <span className="detail-value">{detailRow.descricao}</span>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        entityLabel="alerta"
        recordName={
          deleteTarget ? `Alerta #${deleteTarget.id_alerta} (${deleteTarget.tipo})` : ''
        }
      />
    </ModuleLayout>
  );
}
