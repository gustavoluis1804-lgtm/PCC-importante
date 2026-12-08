import { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Shield } from 'lucide-react';
import ModuleLayout from '../../components/ModuleLayout/ModuleLayout';
import Modal from '../../components/Modal/Modal';
import ConfirmDeleteModal from '../../components/Modal/ConfirmDeleteModal';
import StatusBadge from '../../components/StatusBadge/StatusBadge';
import { useControlTower } from '../../context/ControlTowerContext';
import { useToast } from '../../context/ToastContext';
import { useModulePagination } from '../../hooks/useModulePagination';
import usuariosService from '../../services/usuariosService';
import { formatDateTime, formatDecimal, normalizeText } from '../../utils/formatters';
import { validateEmail, validateMaxLength, validateRequired } from '../../utils/validators';

const INITIAL_FORM = {
  nome: '',
  email: '',
  senha: '',
  cargo: '',
  id_departamento: '',
};

export default function UsuariosPage() {
  const { tables, loadingByTable, errorsByTable, loadTables, refreshTables } =
    useControlTower();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ id_departamento: 'all' });

  const [formOpen, setFormOpen] = useState(false);
  const [editingRow, setEditingRow] = useState(null);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [detailRow, setDetailRow] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    loadTables(['usuarios', 'departamentos', 'movimentacoes_estoque', 'materiais']);
  }, [loadTables]);

  const usuarios = tables.usuarios || [];
  const departamentos = tables.departamentos || [];
  const movimentacoes = tables.movimentacoes_estoque || [];
  const materiais = tables.materiais || [];

  const deptMap = useMemo(() => {
    const map = new Map();
    departamentos.forEach((d) => map.set(Number(d.id_departamento), d));
    return map;
  }, [departamentos]);

  const materialMap = useMemo(() => {
    const map = new Map();
    materiais.forEach((m) => map.set(Number(m.id_material), m));
    return map;
  }, [materiais]);

  const filtered = useMemo(() => {
    const q = normalizeText(search);
    return usuarios.filter((u) => {
      if (
        filters.id_departamento !== 'all' &&
        Number(u.id_departamento) !== Number(filters.id_departamento)
      ) {
        return false;
      }
      if (!q) return true;
      const deptName = deptMap.get(Number(u.id_departamento))?.nome || '';
      return (
        normalizeText(u.nome).includes(q) ||
        normalizeText(u.email).includes(q) ||
        normalizeText(u.cargo).includes(q) ||
        normalizeText(deptName).includes(q) ||
        String(u.id_usuario).includes(q)
      );
    });
  }, [usuarios, filters, search, deptMap]);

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
      email: row.email || '',
      senha: '',
      cargo: row.cargo || '',
      id_departamento: row.id_departamento ? String(row.id_departamento) : '',
    });
    setFormErrors({});
    setFormOpen(true);
  };

  const validate = () => {
    const errs = {};
    errs.nome =
      validateRequired(formData.nome, 'Nome') ||
      validateMaxLength(formData.nome, 150, 'Nome');
    errs.email =
      validateRequired(formData.email, 'E-mail') ||
      validateMaxLength(formData.email, 150, 'E-mail') ||
      validateEmail(formData.email);
    errs.id_departamento = validateRequired(formData.id_departamento, 'Departamento');
    errs.cargo = validateMaxLength(formData.cargo, 100, 'Cargo');

    if (!editingRow) {
      errs.senha = validateRequired(formData.senha, 'Senha');
    }

    const emailLower = formData.email.trim().toLowerCase();
    const duplicate = usuarios.find(
      (u) =>
        String(u.email || '').toLowerCase() === emailLower &&
        (!editingRow || Number(u.id_usuario) !== Number(editingRow.id_usuario))
    );
    if (!errs.email && duplicate) {
      errs.email = 'Já existe um usuário cadastrado com este e-mail.';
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
        nome: formData.nome.trim(),
        email: formData.email.trim(),
        cargo: formData.cargo.trim() || null,
        id_departamento: Number(formData.id_departamento),
      };
      if (formData.senha) {
        payload.senha = formData.senha;
      }

      if (editingRow) {
        await usuariosService.atualizar(editingRow.id_usuario, payload);
        showToast({
          type: 'success',
          title: 'Usuário atualizado',
          message: `Dados de "${payload.nome}" atualizados.`,
        });
      } else {
        await usuariosService.criar(payload);
        showToast({
          type: 'success',
          title: 'Usuário cadastrado',
          message: `"${payload.nome}" cadastrado com sucesso.`,
        });
      }
      setFormData((p) => ({ ...p, senha: '' }));
      setFormOpen(false);
      await refreshTables(['usuarios']);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Erro ao salvar usuário',
        message: err.message,
      });
    } finally {
      setSaving(false);
    }
  };

  const deleteDependencies = useMemo(() => {
    if (!deleteTarget) return [];
    const linkedMovs = movimentacoes.filter(
      (m) => Number(m.id_usuario) === Number(deleteTarget.id_usuario)
    );
    if (linkedMovs.length === 0) return [];
    return [
      {
        tableLabel: 'Movimentações de Estoque (tabela movimentacoes_estoque)',
        items: linkedMovs.map(
          (m) =>
            `Mov. #${m.id_movimentacao} (${m.tipo} · Qtd: ${formatDecimal(m.quantidade)})`
        ),
      },
    ];
  }, [deleteTarget, movimentacoes]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleteDependencies.length > 0) return;
    setDeleting(true);
    try {
      await usuariosService.remover(deleteTarget.id_usuario);
      showToast({
        type: 'success',
        title: 'Usuário excluído',
        message: `Usuário "${deleteTarget.nome}" removido.`,
      });
      setDeleteTarget(null);
      await refreshTables(['usuarios']);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Erro ao excluir usuário',
        message: err.message,
      });
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: 'id_usuario',
      label: 'ID',
      width: '72px',
      render: (r) => <span className="mono text-muted">#{r.id_usuario}</span>,
    },
    {
      key: 'nome',
      label: 'Nome',
      render: (r) => <strong>{r.nome}</strong>,
    },
    {
      key: 'email',
      label: 'E-mail',
      render: (r) => r.email,
    },
    {
      key: 'cargo',
      label: 'Cargo',
      render: (r) => r.cargo || <span className="text-muted">—</span>,
    },
    {
      key: 'id_departamento',
      label: 'Departamento',
      render: (r) => {
        const dept = deptMap.get(Number(r.id_departamento));
        return (
          <StatusBadge
            value={dept ? dept.nome : `Depto #${r.id_departamento}`}
            variant="info"
            showDot={false}
          />
        );
      },
    },
    {
      key: 'data_criacao',
      label: 'Criação',
      render: (r) => <span className="mono">{formatDateTime(r.data_criacao)}</span>,
    },
  ];

  const detailMovs = detailRow
    ? movimentacoes.filter((m) => Number(m.id_usuario) === Number(detailRow.id_usuario))
    : [];

  return (
    <ModuleLayout
      breadcrumb="Administração"
      tableName="usuarios"
      title="Usuários"
      description="Gerenciamento de contas corporativas e vínculo com departamentos. O campo senha_hash nunca é exposto."
      addLabel="Novo Usuário"
      onAdd={openCreate}
      onRefresh={() => refreshTables(['usuarios', 'departamentos', 'movimentacoes_estoque'])}
      loading={Boolean(loadingByTable.usuarios)}
      apiError={errorsByTable.usuarios}
      summaryCards={[
        { label: 'Total de Usuários', value: usuarios.length },
        { label: 'Departamentos Atendidos', value: new Set(usuarios.map((u) => u.id_departamento)).size },
      ]}
      searchValue={search}
      onSearchChange={(val) => {
        setSearch(val);
        pagination.setCurrentPage(1);
      }}
      searchPlaceholder="Pesquisar por nome, e-mail, cargo ou departamento..."
      filters={[
        {
          key: 'id_departamento',
          label: 'Departamento',
          allLabel: 'Departamento: Todos',
          options: departamentos.map((d) => ({
            value: String(d.id_departamento),
            label: d.nome,
          })),
        },
      ]}
      filterValues={filters}
      onFilterChange={(k, v) => {
        setFilters((prev) => ({ ...prev, [k]: v }));
        pagination.setCurrentPage(1);
      }}
      onFilterReset={() => {
        setFilters({ id_departamento: 'all' });
        pagination.setCurrentPage(1);
      }}
      columns={columns}
      rows={pagination.paginatedRows}
      rowKey="id_usuario"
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
        title={editingRow ? `Editar Usuário #${editingRow.id_usuario}` : 'Cadastrar Usuário'}
        subtitle="Tabela 02 — usuarios (a senha é convertida em hash no backend)"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setFormOpen(false)}>
              Cancelar
            </button>
            <button type="submit" form="usuario-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Salvando...' : editingRow ? 'Salvar Alterações' : 'Cadastrar'}
            </button>
          </>
        }
      >
        <form id="usuario-form" onSubmit={handleSubmit} className="form-grid">
          <div className="form-field full-width">
            <label className="form-label" htmlFor="user-nome">
              Nome Completo <span className="required-mark">*</span>
            </label>
            <input
              id="user-nome"
              type="text"
              className="form-input"
              maxLength={150}
              value={formData.nome}
              onChange={(e) => setFormData((p) => ({ ...p, nome: e.target.value }))}
            />
            {formErrors.nome && <span className="form-error">{formErrors.nome}</span>}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="user-email">
              E-mail <span className="required-mark">*</span>
            </label>
            <input
              id="user-email"
              type="email"
              className="form-input"
              maxLength={150}
              value={formData.email}
              onChange={(e) => setFormData((p) => ({ ...p, email: e.target.value }))}
            />
            {formErrors.email && <span className="form-error">{formErrors.email}</span>}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="user-dept">
              Departamento <span className="required-mark">*</span>
            </label>
            <select
              id="user-dept"
              className="form-select"
              value={formData.id_departamento}
              onChange={(e) => setFormData((p) => ({ ...p, id_departamento: e.target.value }))}
            >
              <option value="">Selecione um departamento...</option>
              {departamentos.map((d) => (
                <option key={d.id_departamento} value={d.id_departamento}>
                  {d.nome}
                </option>
              ))}
            </select>
            {formErrors.id_departamento && (
              <span className="form-error">{formErrors.id_departamento}</span>
            )}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="user-cargo">
              Cargo
            </label>
            <input
              id="user-cargo"
              type="text"
              className="form-input"
              maxLength={100}
              value={formData.cargo}
              onChange={(e) => setFormData((p) => ({ ...p, cargo: e.target.value }))}
              placeholder="Ex.: Analista de PCP"
            />
            {formErrors.cargo && <span className="form-error">{formErrors.cargo}</span>}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="user-senha">
              {editingRow ? 'Nova Senha (opcional)' : 'Senha de Acesso'}
              {!editingRow && <span className="required-mark">*</span>}
            </label>
            <input
              id="user-senha"
              type="password"
              className="form-input"
              value={formData.senha}
              onChange={(e) => setFormData((p) => ({ ...p, senha: e.target.value }))}
              placeholder={editingRow ? 'Deixe em branco para manter' : 'Mínimo recomendado: 8 caracteres'}
              autoComplete="new-password"
            />
            {formErrors.senha && <span className="form-error">{formErrors.senha}</span>}
          </div>

          <div className="form-field full-width">
            <div className="alert-banner info" style={{ marginBottom: 0 }}>
              <Shield size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                Por segurança, a senha digitada é processada diretamente no PostgreSQL
                (Supabase) via função RPC com <code>pgcrypto</code> para gerar o{' '}
                <code>senha_hash</code>, nunca sendo exibida em listagens ou detalhes.
              </span>
            </div>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(detailRow)}
        onClose={() => setDetailRow(null)}
        size="lg"
        title={detailRow ? `Usuário: ${detailRow.nome}` : ''}
        subtitle="Informações cadastrais (sem exposição de senha_hash) e relacionamentos"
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
                <span className="detail-label">ID Usuário</span>
                <span className="detail-value mono">#{detailRow.id_usuario}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Nome</span>
                <span className="detail-value">{detailRow.nome}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">E-mail</span>
                <span className="detail-value">{detailRow.email}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Cargo</span>
                <span className="detail-value">{detailRow.cargo || '—'}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Departamento Relacionado</span>
                <span className="detail-value">
                  {deptMap.get(Number(detailRow.id_departamento))?.nome ||
                    `Departamento #${detailRow.id_departamento}`}
                </span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Data de Criação</span>
                <span className="detail-value mono">{formatDateTime(detailRow.data_criacao)}</span>
              </div>
            </div>

            <div className="detail-relations-section">
              <h3 className="detail-relations-title">
                <ArrowLeftRight size={16} />
                Movimentações de Estoque Registradas ({detailMovs.length})
              </h3>
              {detailMovs.length === 0 ? (
                <p className="text-muted" style={{ fontSize: 13 }}>
                  Este usuário não possui movimentações de estoque registradas.
                </p>
              ) : (
                <div className="mini-table-wrap">
                  <table className="mini-table">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Material</th>
                        <th>Tipo</th>
                        <th>Quantidade</th>
                        <th>Data</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailMovs.map((m) => (
                        <tr key={m.id_movimentacao}>
                          <td className="mono">#{m.id_movimentacao}</td>
                          <td>{materialMap.get(Number(m.id_material))?.nome || `#${m.id_material}`}</td>
                          <td><StatusBadge value={m.tipo} /></td>
                          <td className="mono">{formatDecimal(m.quantidade)}</td>
                          <td className="mono">{formatDateTime(m.data_movimentacao)}</td>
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
        entityLabel="usuário"
        recordName={deleteTarget ? `#${deleteTarget.id_usuario} — ${deleteTarget.nome}` : ''}
        dependencies={deleteDependencies}
      />
    </ModuleLayout>
  );
}
