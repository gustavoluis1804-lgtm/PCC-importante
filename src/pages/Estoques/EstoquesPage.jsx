import { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Lock, ShieldAlert } from 'lucide-react';
import ModuleLayout from '../../components/ModuleLayout/ModuleLayout';
import Modal from '../../components/Modal/Modal';
import ConfirmDeleteModal from '../../components/Modal/ConfirmDeleteModal';
import StatusBadge from '../../components/StatusBadge/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useControlTower } from '../../context/ControlTowerContext';
import { useToast } from '../../context/ToastContext';
import { useModulePagination } from '../../hooks/useModulePagination';
import estoquesService from '../../services/estoquesService';
import movimentacoesService from '../../services/movimentacoesService';
import { formatDateTime, formatDecimal, normalizeText } from '../../utils/formatters';
import { validatePositiveNumber, validateRequired } from '../../utils/validators';

export default function EstoquesPage() {
  const { user } = useAuth();
  const { tables, loadingByTable, errorsByTable, loadTables, refreshTables } =
    useControlTower();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ situacao: 'all' });

  // Cadastro inicial de vínculo estoque <-> material
  const [createOpen, setCreateOpen] = useState(false);
  const [editingRow, setEditingRow] = useState(null);
  const [formData, setFormData] = useState({ id_material: '', quantidade_disponivel: '0' });
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);

  // Modal de movimentação rápida (única forma permitida de alterar saldo)
  const [movOpen, setMovOpen] = useState(false);
  const [movData, setMovData] = useState({
    id_material: '',
    id_usuario: '',
    tipo: 'ENTRADA',
    quantidade: '',
    observacao: '',
  });
  const [movErrors, setMovErrors] = useState({});
  const [savingMov, setSavingMov] = useState(false);

  const [detailRow, setDetailRow] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    loadTables(['estoques', 'materiais', 'movimentacoes_estoque', 'usuarios']);
  }, [loadTables]);

  const estoques = tables.estoques || [];
  const materiais = tables.materiais || [];
  const movimentacoes = tables.movimentacoes_estoque || [];
  const usuarios = tables.usuarios || [];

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

  const isBelowMin = (row) => {
    const mat = materialMap.get(Number(row.id_material));
    if (!mat || mat.estoque_minimo === null || mat.estoque_minimo === undefined) return false;
    return Number(row.quantidade_disponivel) < Number(mat.estoque_minimo);
  };

  const filtered = useMemo(() => {
    const q = normalizeText(search);
    return estoques.filter((e) => {
      const below = isBelowMin(e);
      if (filters.situacao === 'abaixo' && !below) return false;
      if (filters.situacao === 'normal' && below) return false;

      if (!q) return true;
      const mat = materialMap.get(Number(e.id_material));
      return (
        normalizeText(mat?.nome).includes(q) ||
        normalizeText(mat?.unidade_medida).includes(q) ||
        String(e.id_estoque).includes(q)
      );
    });
  }, [estoques, filters, search, materialMap]);

  const pagination = useModulePagination(filtered, 10);

  const availableMaterialsForCreate = useMemo(() => {
    const linkedIds = new Set(estoques.map((e) => Number(e.id_material)));
    return materiais.filter((m) => !linkedIds.has(Number(m.id_material)));
  }, [estoques, materiais]);

  const openCreate = () => {
    setEditingRow(null);
    setFormData({ id_material: '', quantidade_disponivel: '0' });
    setFormErrors({});
    setCreateOpen(true);
  };

  const openEdit = (row) => {
    setEditingRow(row);
    setFormData({
      id_material: String(row.id_material),
      quantidade_disponivel: String(row.quantidade_disponivel ?? 0),
    });
    setFormErrors({});
    setCreateOpen(true);
  };

  const openMovementModal = (row) => {
    setMovData({
      id_material: String(row.id_material),
      id_usuario: user?.id_usuario ? String(user.id_usuario) : '',
      tipo: 'ENTRADA',
      quantidade: '',
      observacao: '',
    });
    setMovErrors({});
    setMovOpen(true);
  };

  const handleCreateOrEdit = async (e) => {
    e.preventDefault();
    const errs = {};
    errs.id_material = validateRequired(formData.id_material, 'Material');

    if (!editingRow) {
      // Cadastro inicial só permite 0 (ou exige movimentação correspondente)
      if (Number(formData.quantidade_disponivel) !== 0) {
        errs.quantidade_disponivel =
          'O estoque inicial deve ser cadastrado com saldo 0. Para adicionar saldo, registre uma Movimentação de Entrada.';
      }
    }

    Object.keys(errs).forEach((k) => {
      if (!errs[k]) delete errs[k];
    });
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) return;

    if (editingRow) {
      // Regra obrigatória: não permitir alteração direta do saldo sem movimentação
      showToast({
        type: 'warning',
        title: 'Alteração direta bloqueada',
        message:
          'A quantidade disponível não pode ser editada diretamente. Utilize o botão de Movimentação (Entrada/Saída).',
      });
      setCreateOpen(false);
      return;
    }

    setSaving(true);
    try {
      await estoquesService.criar({
        id_material: Number(formData.id_material),
        quantidade_disponivel: 0,
      });
      showToast({
        type: 'success',
        title: 'Estoque vinculado',
        message: 'Registro de estoque criado com saldo inicial 0. Registre uma entrada para abastecer.',
      });
      setCreateOpen(false);
      await refreshTables(['estoques']);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Erro ao vincular estoque',
        message: err.message,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveMovement = async (e) => {
    e.preventDefault();
    const errs = {};
    errs.id_material = validateRequired(movData.id_material, 'Material');
    errs.tipo = validateRequired(movData.tipo, 'Tipo');
    errs.quantidade =
      validateRequired(movData.quantidade, 'Quantidade') ||
      validatePositiveNumber(movData.quantidade, 'Quantidade');

    if (!errs.quantidade && movData.tipo === 'SAIDA') {
      const est = estoques.find((x) => Number(x.id_material) === Number(movData.id_material));
      const disponivel = Number(est?.quantidade_disponivel ?? 0);
      if (Number(movData.quantidade) > disponivel) {
        errs.quantidade = `Saída (${formatDecimal(
          movData.quantidade
        )}) superior ao estoque disponível (${formatDecimal(disponivel)}).`;
      }
    }

    Object.keys(errs).forEach((k) => {
      if (!errs[k]) delete errs[k];
    });
    setMovErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSavingMov(true);
    try {
      await movimentacoesService.criar({
        id_material: Number(movData.id_material),
        id_usuario: movData.id_usuario ? Number(movData.id_usuario) : null,
        tipo: movData.tipo,
        quantidade: Number(movData.quantidade),
        observacao: movData.observacao.trim() || null,
      });
      showToast({
        type: 'success',
        title: 'Movimentação registrada',
        message: 'Movimentação gravada e solicitação de atualização de estoque enviada.',
      });
      setMovOpen(false);
      await refreshTables(['estoques', 'movimentacoes_estoque']);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Erro ao registrar movimentação',
        message: err.message,
      });
    } finally {
      setSavingMov(false);
    }
  };

  const deleteDependencies = useMemo(() => {
    if (!deleteTarget) return [];
    const linkedMovs = movimentacoes.filter(
      (m) => Number(m.id_material) === Number(deleteTarget.id_material)
    );
    if (linkedMovs.length === 0) return [];
    return [
      {
        tableLabel: 'Movimentações de Estoque vinculadas ao material',
        items: linkedMovs.map(
          (m) => `Mov. #${m.id_movimentacao} (${m.tipo} · ${formatDecimal(m.quantidade)})`
        ),
      },
    ];
  }, [deleteTarget, movimentacoes]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleteDependencies.length > 0) return;
    setDeleting(true);
    try {
      await estoquesService.remover(deleteTarget.id_estoque);
      showToast({
        type: 'success',
        title: 'Registro removido',
        message: `Estoque #${deleteTarget.id_estoque} excluído.`,
      });
      setDeleteTarget(null);
      await refreshTables(['estoques']);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Erro ao excluir estoque',
        message: err.message,
      });
    } finally {
      setDeleting(false);
    }
  };

  const belowMinCount = estoques.filter(isBelowMin).length;

  const columns = [
    {
      key: 'id_estoque',
      label: 'ID',
      width: '72px',
      render: (r) => <span className="mono text-muted">#{r.id_estoque}</span>,
    },
    {
      key: 'id_material',
      label: 'Material',
      render: (r) => {
        const mat = materialMap.get(Number(r.id_material));
        return (
          <div>
            <strong>{mat?.nome || `Material #${r.id_material}`}</strong>
            {mat?.unidade_medida && (
              <span className="text-muted mono" style={{ marginLeft: 6, fontSize: 11.5 }}>
                ({mat.unidade_medida})
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'quantidade_disponivel',
      label: 'Qtd. Disponível',
      align: 'right',
      render: (r) => <strong className="mono">{formatDecimal(r.quantidade_disponivel)}</strong>,
    },
    {
      key: 'estoque_minimo',
      label: 'Mínimo',
      align: 'right',
      render: (r) => {
        const mat = materialMap.get(Number(r.id_material));
        return <span className="mono">{formatDecimal(mat?.estoque_minimo)}</span>;
      },
    },
    {
      key: 'situacao',
      label: 'Situação',
      render: (r) =>
        isBelowMin(r) ? (
          <StatusBadge value="Abaixo do Mínimo" variant="danger" />
        ) : (
          <StatusBadge value="Normal" variant="success" />
        ),
    },
    {
      key: 'ultima_atualizacao',
      label: 'Última Atualização',
      render: (r) => <span className="mono">{formatDateTime(r.ultima_atualizacao)}</span>,
    },
  ];

  const detailMaterial = detailRow
    ? materialMap.get(Number(detailRow.id_material))
    : null;
  const detailMovs = detailRow
    ? movimentacoes.filter((m) => Number(m.id_material) === Number(detailRow.id_material))
    : [];

  return (
    <ModuleLayout
      breadcrumb="Estoque"
      tableName="estoques"
      title="Estoques"
      description="Saldo disponível por material. Alterações de quantidade exigem obrigatoriamente uma Movimentação de Estoque."
      addLabel="Vincular Material"
      onAdd={openCreate}
      onRefresh={() => refreshTables(['estoques', 'materiais', 'movimentacoes_estoque'])}
      loading={Boolean(loadingByTable.estoques)}
      apiError={errorsByTable.estoques}
      summaryCards={[
        { label: 'Materiais em Estoque', value: estoques.length },
        {
          label: 'Abaixo do Mínimo',
          value: belowMinCount,
          color: belowMinCount > 0 ? 'var(--danger)' : 'var(--success)',
        },
        { label: 'Movimentações Totais', value: movimentacoes.length },
      ]}
      searchValue={search}
      onSearchChange={(val) => {
        setSearch(val);
        pagination.setCurrentPage(1);
      }}
      searchPlaceholder="Pesquisar por material ou unidade..."
      filters={[
        {
          key: 'situacao',
          label: 'Situação',
          allLabel: 'Situação: Todas',
          options: [
            { value: 'abaixo', label: 'Abaixo do Estoque Mínimo' },
            { value: 'normal', label: 'Normal' },
          ],
        },
      ]}
      filterValues={filters}
      onFilterChange={(k, v) => {
        setFilters((p) => ({ ...p, [k]: v }));
        pagination.setCurrentPage(1);
      }}
      onFilterReset={() => {
        setFilters({ situacao: 'all' });
        pagination.setCurrentPage(1);
      }}
      columns={columns}
      rows={pagination.paginatedRows}
      rowKey="id_estoque"
      getRowClassName={(r) => (isBelowMin(r) ? 'row-highlight-danger' : '')}
      extraActions={(r) => (
        <button
          type="button"
          className="btn-icon"
          title="Registrar Entrada/Saída para este material"
          onClick={() => openMovementModal(r)}
        >
          <ArrowLeftRight size={15} color="var(--primary)" />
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
      {/* Modal Vincular Material / Aviso de Edição Restrita */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={
          editingRow
            ? `Estoque #${editingRow.id_estoque} (Edição Restrita)`
            : 'Associar Estoque a Material'
        }
        subtitle="Tabela 04 — estoques"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setCreateOpen(false)}>
              Fechar
            </button>
            {editingRow ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  const target = editingRow;
                  setCreateOpen(false);
                  openMovementModal(target);
                }}
              >
                <ArrowLeftRight size={15} /> Registrar Movimentação
              </button>
            ) : (
              <button type="submit" form="estoque-form" className="btn btn-primary" disabled={saving}>
                {saving ? 'Salvando...' : 'Criar Vínculo'}
              </button>
            )}
          </>
        }
      >
        <form id="estoque-form" onSubmit={handleCreateOrEdit} className="form-grid">
          <div className="form-field full-width">
            <div className="alert-banner warning" style={{ marginBottom: 0 }}>
              <Lock size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                <strong>Regra de Integridade:</strong> Não é permitido alterar manualmente a{' '}
                <code>quantidade_disponivel</code>. Toda alteração de saldo deve ser registrada
                como <strong>ENTRADA</strong> ou <strong>SAÍDA</strong> em{' '}
                <code>movimentacoes_estoque</code>.
              </span>
            </div>
          </div>

          <div className="form-field full-width">
            <label className="form-label" htmlFor="est-material">
              Material <span className="required-mark">*</span>
            </label>
            <select
              id="est-material"
              className="form-select"
              disabled={Boolean(editingRow)}
              value={formData.id_material}
              onChange={(e) => setFormData((p) => ({ ...p, id_material: e.target.value }))}
            >
              <option value="">Selecione um material sem estoque vinculado...</option>
              {(editingRow ? materiais : availableMaterialsForCreate).map((m) => (
                <option key={m.id_material} value={m.id_material}>
                  {m.nome} ({m.unidade_medida})
                </option>
              ))}
            </select>
            {formErrors.id_material && (
              <span className="form-error">{formErrors.id_material}</span>
            )}
          </div>

          <div className="form-field full-width">
            <label className="form-label" htmlFor="est-qtd">
              Quantidade Disponível (Somente Leitura)
            </label>
            <input
              id="est-qtd"
              type="number"
              className="form-input"
              disabled
              value={formData.quantidade_disponivel}
            />
            {formErrors.quantidade_disponivel && (
              <span className="form-error">{formErrors.quantidade_disponivel}</span>
            )}
          </div>
        </form>
      </Modal>

      {/* Modal Rápido de Movimentação */}
      <Modal
        open={movOpen}
        onClose={() => setMovOpen(false)}
        title="Registrar Movimentação de Estoque"
        subtitle="Atualização auditada via movimentacoes_estoque"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setMovOpen(false)}>
              Cancelar
            </button>
            <button type="submit" form="quick-mov-form" className="btn btn-primary" disabled={savingMov}>
              {savingMov ? 'Registrando...' : 'Confirmar Movimentação'}
            </button>
          </>
        }
      >
        <form id="quick-mov-form" onSubmit={handleSaveMovement} className="form-grid">
          <div className="form-field full-width">
            <label className="form-label">Material</label>
            <input
              type="text"
              className="form-input"
              disabled
              value={materialMap.get(Number(movData.id_material))?.nome || `#${movData.id_material}`}
            />
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="qmov-tipo">
              Tipo <span className="required-mark">*</span>
            </label>
            <select
              id="qmov-tipo"
              className="form-select"
              value={movData.tipo}
              onChange={(e) => setMovData((p) => ({ ...p, tipo: e.target.value }))}
            >
              <option value="ENTRADA">ENTRADA</option>
              <option value="SAIDA">SAIDA</option>
            </select>
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="qmov-qtd">
              Quantidade <span className="required-mark">*</span>
            </label>
            <input
              id="qmov-qtd"
              type="number"
              step="0.01"
              min="0.01"
              className="form-input"
              value={movData.quantidade}
              onChange={(e) => setMovData((p) => ({ ...p, quantidade: e.target.value }))}
            />
            {movErrors.quantidade && <span className="form-error">{movErrors.quantidade}</span>}
          </div>

          <div className="form-field full-width">
            <label className="form-label" htmlFor="qmov-user">
              Usuário Responsável
            </label>
            <select
              id="qmov-user"
              className="form-select"
              value={movData.id_usuario}
              onChange={(e) => setMovData((p) => ({ ...p, id_usuario: e.target.value }))}
            >
              <option value="">Selecione um usuário...</option>
              {usuarios.map((u) => (
                <option key={u.id_usuario} value={u.id_usuario}>
                  {u.nome}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field full-width">
            <label className="form-label" htmlFor="qmov-obs">
              Observação
            </label>
            <textarea
              id="qmov-obs"
              className="form-textarea"
              value={movData.observacao}
              onChange={(e) => setMovData((p) => ({ ...p, observacao: e.target.value }))}
            />
          </div>
        </form>
      </Modal>

      {/* Modal Detalhes + Histórico de Movimentações */}
      <Modal
        open={Boolean(detailRow)}
        onClose={() => setDetailRow(null)}
        size="lg"
        title={
          detailRow
            ? `Estoque: ${detailMaterial?.nome || `Material #${detailRow.id_material}`}`
            : ''
        }
        subtitle="Saldo, estoque mínimo e histórico completo de movimentações"
        footer={
          <>
            {detailRow && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  const target = detailRow;
                  setDetailRow(null);
                  openMovementModal(target);
                }}
              >
                <ArrowLeftRight size={15} /> Nova Movimentação
              </button>
            )}
            <button type="button" className="btn btn-secondary" onClick={() => setDetailRow(null)}>
              Fechar
            </button>
          </>
        }
      >
        {detailRow && (
          <>
            {isBelowMin(detailRow) && (
              <div className="alert-banner error">
                <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>
                  Material abaixo do estoque mínimo! Disponível:{' '}
                  <strong>{formatDecimal(detailRow.quantidade_disponivel)}</strong> · Mínimo:{' '}
                  <strong>{formatDecimal(detailMaterial?.estoque_minimo)}</strong>.
                </span>
              </div>
            )}

            <div className="detail-grid">
              <div className="detail-item">
                <span className="detail-label">ID Estoque</span>
                <span className="detail-value mono">#{detailRow.id_estoque}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Material</span>
                <span className="detail-value">
                  {detailMaterial?.nome || `#${detailRow.id_material}`}
                </span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Quantidade Disponível</span>
                <span className="detail-value mono">
                  {formatDecimal(detailRow.quantidade_disponivel)} {detailMaterial?.unidade_medida || ''}
                </span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Última Atualização</span>
                <span className="detail-value mono">
                  {formatDateTime(detailRow.ultima_atualizacao)}
                </span>
              </div>
            </div>

            <div className="detail-relations-section">
              <h3 className="detail-relations-title">
                <ArrowLeftRight size={16} /> Histórico de Movimentações ({detailMovs.length})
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
                        <th>Usuário</th>
                        <th>Data</th>
                        <th>Observação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailMovs.map((m) => (
                        <tr key={m.id_movimentacao}>
                          <td className="mono">#{m.id_movimentacao}</td>
                          <td><StatusBadge value={m.tipo} /></td>
                          <td className="mono">{formatDecimal(m.quantidade)}</td>
                          <td>{userMap.get(Number(m.id_usuario))?.nome || '—'}</td>
                          <td className="mono">{formatDateTime(m.data_movimentacao)}</td>
                          <td>{m.observacao || '—'}</td>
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
        entityLabel="registro de estoque"
        recordName={
          deleteTarget
            ? `#${deleteTarget.id_estoque} (${materialMap.get(Number(deleteTarget.id_material))?.nome || ''})`
            : ''
        }
        dependencies={deleteDependencies}
      />
    </ModuleLayout>
  );
}
