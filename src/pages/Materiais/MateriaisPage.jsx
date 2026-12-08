import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowLeftRight, Power, Warehouse } from 'lucide-react';
import ModuleLayout from '../../components/ModuleLayout/ModuleLayout';
import Modal from '../../components/Modal/Modal';
import ConfirmDeleteModal from '../../components/Modal/ConfirmDeleteModal';
import StatusBadge from '../../components/StatusBadge/StatusBadge';
import { useControlTower } from '../../context/ControlTowerContext';
import { useToast } from '../../context/ToastContext';
import { useModulePagination } from '../../hooks/useModulePagination';
import materiaisService from '../../services/materiaisService';
import { formatDateTime, formatDecimal, normalizeText } from '../../utils/formatters';
import {
  validateMaxLength,
  validatePositiveNumber,
  validateRequired,
} from '../../utils/validators';

const INITIAL_FORM = {
  nome: '',
  descricao: '',
  unidade_medida: '',
  estoque_minimo: '',
  ativo: true,
};

export default function MateriaisPage() {
  const { tables, loadingByTable, errorsByTable, loadTables, refreshTables } =
    useControlTower();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ ativo: 'all', situacao_estoque: 'all' });

  const [formOpen, setFormOpen] = useState(false);
  const [editingRow, setEditingRow] = useState(null);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [detailRow, setDetailRow] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    loadTables(['materiais', 'estoques', 'movimentacoes_estoque', 'alertas', 'usuarios']);
  }, [loadTables]);

  const materiais = tables.materiais || [];
  const estoques = tables.estoques || [];
  const movimentacoes = tables.movimentacoes_estoque || [];
  const alertas = tables.alertas || [];
  const usuarios = tables.usuarios || [];

  const estoqueByMaterial = useMemo(() => {
    const map = new Map();
    estoques.forEach((e) => map.set(Number(e.id_material), e));
    return map;
  }, [estoques]);

  const userMap = useMemo(() => {
    const map = new Map();
    usuarios.forEach((u) => map.set(Number(u.id_usuario), u));
    return map;
  }, [usuarios]);

  const getMaterialStockSituation = (material) => {
    const est = estoqueByMaterial.get(Number(material.id_material));
    if (!est) return { status: 'Sem Estoque', variant: 'neutral', qty: null };
    const qty = Number(est.quantidade_disponivel ?? 0);
    const min = Number(material.estoque_minimo ?? 0);
    if (material.estoque_minimo !== null && material.estoque_minimo !== undefined && qty < min) {
      return { status: 'Abaixo do Mínimo', variant: 'danger', qty };
    }
    return { status: 'Adequado', variant: 'success', qty };
  };

  const filtered = useMemo(() => {
    const q = normalizeText(search);
    return materiais.filter((m) => {
      if (filters.ativo === 'true' && !m.ativo) return false;
      if (filters.ativo === 'false' && m.ativo) return false;

      if (filters.situacao_estoque !== 'all') {
        const sit = getMaterialStockSituation(m);
        if (filters.situacao_estoque === 'critico' && sit.variant !== 'danger') return false;
        if (filters.situacao_estoque === 'ok' && sit.variant !== 'success') return false;
        if (filters.situacao_estoque === 'sem' && sit.qty !== null) return false;
      }

      if (!q) return true;
      return (
        normalizeText(m.nome).includes(q) ||
        normalizeText(m.descricao).includes(q) ||
        normalizeText(m.unidade_medida).includes(q) ||
        String(m.id_material).includes(q)
      );
    });
  }, [materiais, filters, search, estoqueByMaterial]);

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
      estoque_minimo:
        row.estoque_minimo !== null && row.estoque_minimo !== undefined
          ? String(row.estoque_minimo)
          : '',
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
    errs.unidade_medida =
      validateRequired(formData.unidade_medida, 'Unidade de Medida') ||
      validateMaxLength(formData.unidade_medida, 20, 'Unidade de Medida');
    errs.estoque_minimo = validatePositiveNumber(
      formData.estoque_minimo,
      'Estoque Mínimo',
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
        nome: formData.nome.trim(),
        descricao: formData.descricao.trim() || null,
        unidade_medida: formData.unidade_medida.trim(),
        estoque_minimo:
          formData.estoque_minimo !== '' ? Number(formData.estoque_minimo) : null,
        ativo: Boolean(formData.ativo),
      };

      if (editingRow) {
        await materiaisService.atualizar(editingRow.id_material, payload);
        showToast({
          type: 'success',
          title: 'Material atualizado',
          message: `"${payload.nome}" atualizado no catálogo.`,
        });
      } else {
        await materiaisService.criar(payload);
        showToast({
          type: 'success',
          title: 'Material cadastrado',
          message: `"${payload.nome}" cadastrado com sucesso.`,
        });
      }
      setFormOpen(false);
      await refreshTables(['materiais']);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Erro ao salvar material',
        message: err.message,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAtivo = async (row) => {
    try {
      await materiaisService.alterarStatus(row.id_material, !row.ativo, row);
      showToast({
        type: 'success',
        title: !row.ativo ? 'Material ativado' : 'Material desativado',
        message: `"${row.nome}" agora está ${!row.ativo ? 'Ativo' : 'Inativo'}.`,
      });
      await refreshTables(['materiais']);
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
    const id = Number(deleteTarget.id_material);
    const linkedStock = estoques.filter((e) => Number(e.id_material) === id);
    const linkedMovs = movimentacoes.filter((m) => Number(m.id_material) === id);
    const linkedAlerts = alertas.filter((a) => Number(a.id_material) === id);

    if (linkedStock.length > 0) {
      deps.push({
        tableLabel: 'Estoques (tabela estoques)',
        items: linkedStock.map(
          (e) =>
            `Estoque #${e.id_estoque} (Qtd. disponível: ${formatDecimal(e.quantidade_disponivel)})`
        ),
      });
    }
    if (linkedMovs.length > 0) {
      deps.push({
        tableLabel: 'Movimentações de Estoque (tabela movimentacoes_estoque)',
        items: linkedMovs.map(
          (m) => `Mov. #${m.id_movimentacao} (${m.tipo} · ${formatDecimal(m.quantidade)})`
        ),
      });
    }
    if (linkedAlerts.length > 0) {
      deps.push({
        tableLabel: 'Alertas (tabela alertas)',
        items: linkedAlerts.map((a) => `Alerta #${a.id_alerta} (${a.tipo})`),
      });
    }
    return deps;
  }, [deleteTarget, estoques, movimentacoes, alertas]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleteDependencies.length > 0) return;
    setDeleting(true);
    try {
      await materiaisService.remover(deleteTarget.id_material);
      showToast({
        type: 'success',
        title: 'Material excluído',
        message: `Material "${deleteTarget.nome}" removido.`,
      });
      setDeleteTarget(null);
      await refreshTables(['materiais']);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Erro ao excluir material',
        message: err.message,
      });
    } finally {
      setDeleting(false);
    }
  };

  const abaixoMinimoCount = materiais.filter(
    (m) => getMaterialStockSituation(m).variant === 'danger'
  ).length;

  const columns = [
    {
      key: 'id_material',
      label: 'ID',
      width: '72px',
      render: (r) => <span className="mono text-muted">#{r.id_material}</span>,
    },
    {
      key: 'nome',
      label: 'Material',
      render: (r) => <strong>{r.nome}</strong>,
    },
    {
      key: 'unidade_medida',
      label: 'Unidade',
      render: (r) => <span className="mono">{r.unidade_medida}</span>,
    },
    {
      key: 'estoque_disponivel',
      label: 'Disponível',
      align: 'right',
      render: (r) => {
        const sit = getMaterialStockSituation(r);
        return (
          <span className="mono">
            {sit.qty !== null ? formatDecimal(sit.qty) : '—'}
          </span>
        );
      },
    },
    {
      key: 'estoque_minimo',
      label: 'Estoque Mínimo',
      align: 'right',
      render: (r) => <span className="mono">{formatDecimal(r.estoque_minimo)}</span>,
    },
    {
      key: 'situacao',
      label: 'Situação Estoque',
      render: (r) => {
        const sit = getMaterialStockSituation(r);
        return <StatusBadge value={sit.status} variant={sit.variant} />;
      },
    },
    {
      key: 'ativo',
      label: 'Status',
      render: (r) => <StatusBadge value={Boolean(r.ativo)} />,
    },
  ];

  const detailStock = detailRow
    ? estoqueByMaterial.get(Number(detailRow.id_material))
    : null;
  const detailMovs = detailRow
    ? movimentacoes.filter((m) => Number(m.id_material) === Number(detailRow.id_material))
    : [];
  const detailAlerts = detailRow
    ? alertas.filter((a) => Number(a.id_material) === Number(detailRow.id_material))
    : [];

  return (
    <ModuleLayout
      breadcrumb="Estoque"
      tableName="materiais"
      title="Materiais"
      description="Gestão de matérias-primas, unidades de medida, níveis mínimos e situação de abastecimento."
      addLabel="Novo Material"
      onAdd={openCreate}
      onRefresh={() =>
        refreshTables(['materiais', 'estoques', 'movimentacoes_estoque', 'alertas'])
      }
      loading={Boolean(loadingByTable.materiais)}
      apiError={errorsByTable.materiais}
      summaryCards={[
        { label: 'Total de Materiais', value: materiais.length },
        {
          label: 'Materiais Ativos',
          value: materiais.filter((m) => m.ativo).length,
          color: 'var(--success)',
        },
        {
          label: 'Abaixo do Mínimo',
          value: abaixoMinimoCount,
          color: abaixoMinimoCount > 0 ? 'var(--danger)' : undefined,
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
        {
          key: 'situacao_estoque',
          label: 'Estoque',
          allLabel: 'Estoque: Todos',
          options: [
            { value: 'critico', label: 'Abaixo do Mínimo' },
            { value: 'ok', label: 'Adequado' },
            { value: 'sem', label: 'Sem Registro de Estoque' },
          ],
        },
      ]}
      filterValues={filters}
      onFilterChange={(k, v) => {
        setFilters((p) => ({ ...p, [k]: v }));
        pagination.setCurrentPage(1);
      }}
      onFilterReset={() => {
        setFilters({ ativo: 'all', situacao_estoque: 'all' });
        pagination.setCurrentPage(1);
      }}
      columns={columns}
      rows={pagination.paginatedRows}
      rowKey="id_material"
      getRowClassName={(r) =>
        getMaterialStockSituation(r).variant === 'danger' ? 'row-highlight-danger' : ''
      }
      extraActions={(r) => (
        <button
          type="button"
          className="btn-icon"
          title={r.ativo ? 'Desativar material' : 'Ativar material'}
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
        title={editingRow ? `Editar Material #${editingRow.id_material}` : 'Cadastrar Material'}
        subtitle="Tabela 03 — materiais"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setFormOpen(false)}>
              Cancelar
            </button>
            <button type="submit" form="material-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Salvando...' : editingRow ? 'Salvar Alterações' : 'Cadastrar'}
            </button>
          </>
        }
      >
        <form id="material-form" onSubmit={handleSubmit} className="form-grid">
          <div className="form-field full-width">
            <label className="form-label" htmlFor="mat-nome">
              Nome <span className="required-mark">*</span>
            </label>
            <input
              id="mat-nome"
              type="text"
              className="form-input"
              maxLength={150}
              value={formData.nome}
              onChange={(e) => setFormData((p) => ({ ...p, nome: e.target.value }))}
              placeholder="Ex.: Fio de Cobre Eletrolítico 2.5mm"
            />
            {formErrors.nome && <span className="form-error">{formErrors.nome}</span>}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="mat-unidade">
              Unidade de Medida <span className="required-mark">*</span>
            </label>
            <input
              id="mat-unidade"
              type="text"
              className="form-input"
              maxLength={20}
              value={formData.unidade_medida}
              onChange={(e) => setFormData((p) => ({ ...p, unidade_medida: e.target.value }))}
              placeholder="Ex.: kg, m, un, L"
            />
            {formErrors.unidade_medida && (
              <span className="form-error">{formErrors.unidade_medida}</span>
            )}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="mat-min">
              Estoque Mínimo
            </label>
            <input
              id="mat-min"
              type="number"
              step="0.01"
              min="0"
              className="form-input"
              value={formData.estoque_minimo}
              onChange={(e) => setFormData((p) => ({ ...p, estoque_minimo: e.target.value }))}
              placeholder="0.00"
            />
            {formErrors.estoque_minimo && (
              <span className="form-error">{formErrors.estoque_minimo}</span>
            )}
          </div>

          <div className="form-field full-width">
            <label className="form-label" htmlFor="mat-desc">
              Descrição
            </label>
            <textarea
              id="mat-desc"
              className="form-textarea"
              value={formData.descricao}
              onChange={(e) => setFormData((p) => ({ ...p, descricao: e.target.value }))}
            />
          </div>

          <div className="form-field full-width">
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={Boolean(formData.ativo)}
                onChange={(e) => setFormData((p) => ({ ...p, ativo: e.target.checked }))}
              />
              <span>Material ativo para uso operacional</span>
            </label>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(detailRow)}
        onClose={() => setDetailRow(null)}
        size="lg"
        title={detailRow ? `Material: ${detailRow.nome}` : ''}
        subtitle="Detalhes, saldo de estoque e histórico de movimentações"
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
                <span className="detail-label">ID Material</span>
                <span className="detail-value mono">#{detailRow.id_material}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Status</span>
                <span className="detail-value">
                  <StatusBadge value={Boolean(detailRow.ativo)} />
                </span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Unidade de Medida</span>
                <span className="detail-value mono">{detailRow.unidade_medida}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Estoque Mínimo</span>
                <span className="detail-value mono">
                  {formatDecimal(detailRow.estoque_minimo)} {detailRow.unidade_medida}
                </span>
              </div>
              <div className="detail-item full-width">
                <span className="detail-label">Descrição</span>
                <span className="detail-value">{detailRow.descricao || '—'}</span>
              </div>
            </div>

            <div className="detail-relations-section">
              <h3 className="detail-relations-title">
                <Warehouse size={16} /> Estoque Relacionado
              </h3>
              {detailStock ? (
                <div className="detail-grid" style={{ marginBottom: 0 }}>
                  <div className="detail-item">
                    <span className="detail-label">Quantidade Disponível</span>
                    <span className="detail-value mono">
                      {formatDecimal(detailStock.quantidade_disponivel)} {detailRow.unidade_medida}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Última Atualização</span>
                    <span className="detail-value mono">
                      {formatDateTime(detailStock.ultima_atualizacao)}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="text-muted" style={{ fontSize: 13 }}>
                  Não há registro na tabela estoques vinculado a este material.
                </p>
              )}
            </div>

            <div className="detail-relations-section">
              <h3 className="detail-relations-title">
                <ArrowLeftRight size={16} /> Movimentações Relacionadas ({detailMovs.length})
              </h3>
              {detailMovs.length === 0 ? (
                <p className="text-muted" style={{ fontSize: 13 }}>
                  Nenhuma movimentação registrada para este material.
                </p>
              ) : (
                <div className="mini-table-wrap">
                  <table className="mini-table">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Tipo</th>
                        <th>Quantidade</th>
                        <th>Responsável</th>
                        <th>Data</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailMovs.map((m) => (
                        <tr key={m.id_movimentacao}>
                          <td className="mono">#{m.id_movimentacao}</td>
                          <td><StatusBadge value={m.tipo} /></td>
                          <td className="mono">{formatDecimal(m.quantidade)}</td>
                          <td>{userMap.get(Number(m.id_usuario))?.nome || (m.id_usuario ? `#${m.id_usuario}` : '—')}</td>
                          <td className="mono">{formatDateTime(m.data_movimentacao)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="detail-relations-section">
              <h3 className="detail-relations-title">
                <AlertTriangle size={16} /> Alertas Relacionados ({detailAlerts.length})
              </h3>
              {detailAlerts.length === 0 ? (
                <p className="text-muted" style={{ fontSize: 13 }}>
                  Nenhum alerta associado a este material.
                </p>
              ) : (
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
        entityLabel="material"
        recordName={deleteTarget ? `#${deleteTarget.id_material} — ${deleteTarget.nome}` : ''}
        dependencies={deleteDependencies}
      />
    </ModuleLayout>
  );
}
