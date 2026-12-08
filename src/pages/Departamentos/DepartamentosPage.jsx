import { useEffect, useMemo, useState } from 'react';
import { Users } from 'lucide-react';
import ModuleLayout from '../../components/ModuleLayout/ModuleLayout';
import Modal from '../../components/Modal/Modal';
import ConfirmDeleteModal from '../../components/Modal/ConfirmDeleteModal';
import StatusBadge from '../../components/StatusBadge/StatusBadge';
import { useControlTower } from '../../context/ControlTowerContext';
import { useToast } from '../../context/ToastContext';
import { useModulePagination } from '../../hooks/useModulePagination';
import departamentosService from '../../services/departamentosService';
import { formatDateTime, normalizeText } from '../../utils/formatters';
import { validateMaxLength, validateRequired } from '../../utils/validators';

const INITIAL_FORM = { nome: '', descricao: '' };

export default function DepartamentosPage() {
  const { tables, loadingByTable, errorsByTable, loadTables, refreshTables } =
    useControlTower();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingRow, setEditingRow] = useState(null);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [detailRow, setDetailRow] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    loadTables(['departamentos', 'usuarios']);
  }, [loadTables]);

  const departamentos = tables.departamentos || [];
  const usuarios = tables.usuarios || [];

  const usersByDept = useMemo(() => {
    const map = new Map();
    usuarios.forEach((u) => {
      const key = Number(u.id_departamento);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(u);
    });
    return map;
  }, [usuarios]);

  const filtered = useMemo(() => {
    const q = normalizeText(search);
    if (!q) return departamentos;
    return departamentos.filter(
      (d) =>
        normalizeText(d.nome).includes(q) ||
        normalizeText(d.descricao).includes(q) ||
        String(d.id_departamento).includes(q)
    );
  }, [departamentos, search]);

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
    });
    setFormErrors({});
    setFormOpen(true);
  };

  const validate = () => {
    const errs = {};
    const reqNome = validateRequired(formData.nome, 'Nome');
    const maxNome = validateMaxLength(formData.nome, 100, 'Nome');
    if (reqNome) errs.nome = reqNome;
    else if (maxNome) errs.nome = maxNome;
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
      };
      if (editingRow) {
        await departamentosService.atualizar(editingRow.id_departamento, payload);
        showToast({
          type: 'success',
          title: 'Departamento atualizado',
          message: `"${payload.nome}" foi atualizado no PostgreSQL.`,
        });
      } else {
        await departamentosService.criar(payload);
        showToast({
          type: 'success',
          title: 'Departamento cadastrado',
          message: `"${payload.nome}" foi cadastrado com sucesso.`,
        });
      }
      setFormOpen(false);
      await refreshTables(['departamentos']);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Erro ao salvar departamento',
        message: err.message,
      });
    } finally {
      setSaving(false);
    }
  };

  const deleteDependencies = useMemo(() => {
    if (!deleteTarget) return [];
    const linkedUsers = usersByDept.get(Number(deleteTarget.id_departamento)) || [];
    if (linkedUsers.length === 0) return [];
    return [
      {
        tableLabel: 'Usuários (tabela usuarios)',
        items: linkedUsers.map(
          (u) => `#${u.id_usuario} — ${u.nome} (${u.email})`
        ),
      },
    ];
  }, [deleteTarget, usersByDept]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleteDependencies.length > 0) return;
    setDeleting(true);
    try {
      await departamentosService.remover(deleteTarget.id_departamento);
      showToast({
        type: 'success',
        title: 'Departamento excluído',
        message: `Departamento "${deleteTarget.nome}" removido.`,
      });
      setDeleteTarget(null);
      await refreshTables(['departamentos']);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Erro ao excluir departamento',
        message: err.message,
      });
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: 'id_departamento',
      label: 'ID',
      width: '80px',
      render: (r) => <span className="mono text-muted">#{r.id_departamento}</span>,
    },
    {
      key: 'nome',
      label: 'Nome do Departamento',
      render: (r) => <strong>{r.nome}</strong>,
    },
    {
      key: 'descricao',
      label: 'Descrição',
      render: (r) => r.descricao || <span className="text-muted">Sem descrição</span>,
    },
    {
      key: 'usuarios_count',
      label: 'Usuários Vinculados',
      align: 'center',
      render: (r) => {
        const count = (usersByDept.get(Number(r.id_departamento)) || []).length;
        return (
          <StatusBadge
            value={`${count} usuário${count === 1 ? '' : 's'}`}
            variant={count > 0 ? 'info' : 'neutral'}
            showDot={false}
          />
        );
      },
    },
  ];

  const detailUsers = detailRow
    ? usersByDept.get(Number(detailRow.id_departamento)) || []
    : [];

  return (
    <ModuleLayout
      breadcrumb="Administração"
      tableName="departamentos"
      title="Departamentos"
      description="Cadastro, consulta e gestão de departamentos organizacionais vinculados aos usuários."
      addLabel="Novo Departamento"
      onAdd={openCreate}
      onRefresh={() => refreshTables(['departamentos', 'usuarios'])}
      loading={Boolean(loadingByTable.departamentos)}
      apiError={errorsByTable.departamentos}
      summaryCards={[
        { label: 'Total de Departamentos', value: departamentos.length },
        { label: 'Usuários Alocados', value: usuarios.length },
      ]}
      searchValue={search}
      onSearchChange={(val) => {
        setSearch(val);
        pagination.setCurrentPage(1);
      }}
      searchPlaceholder="Pesquisar por ID, nome ou descrição..."
      columns={columns}
      rows={pagination.paginatedRows}
      rowKey="id_departamento"
      onView={setDetailRow}
      onEdit={openEdit}
      onDelete={setDeleteTarget}
      currentPage={pagination.currentPage}
      totalItems={pagination.totalItems}
      pageSize={pagination.pageSize}
      onPageChange={pagination.setCurrentPage}
      onPageSizeChange={pagination.setPageSize}
    >
      {/* Modal Cadastro / Edição */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingRow ? `Editar Departamento #${editingRow.id_departamento}` : 'Cadastrar Departamento'}
        subtitle="Tabela 01 — departamentos"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setFormOpen(false)}>
              Cancelar
            </button>
            <button type="submit" form="dept-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Salvando...' : editingRow ? 'Salvar Alterações' : 'Cadastrar'}
            </button>
          </>
        }
      >
        <form id="dept-form" onSubmit={handleSubmit} className="form-grid">
          <div className="form-field full-width">
            <label className="form-label" htmlFor="dept-nome">
              Nome <span className="required-mark">*</span>
            </label>
            <input
              id="dept-nome"
              type="text"
              className="form-input"
              maxLength={100}
              value={formData.nome}
              onChange={(e) => setFormData((p) => ({ ...p, nome: e.target.value }))}
              placeholder="Ex.: Planejamento e Controle da Produção"
            />
            {formErrors.nome && <span className="form-error">{formErrors.nome}</span>}
          </div>

          <div className="form-field full-width">
            <label className="form-label" htmlFor="dept-desc">
              Descrição
            </label>
            <textarea
              id="dept-desc"
              className="form-textarea"
              value={formData.descricao}
              onChange={(e) => setFormData((p) => ({ ...p, descricao: e.target.value }))}
              placeholder="Atribuições e escopo do departamento..."
            />
          </div>
        </form>
      </Modal>

      {/* Modal Detalhes + Relacionamentos */}
      <Modal
        open={Boolean(detailRow)}
        onClose={() => setDetailRow(null)}
        size="lg"
        title={detailRow ? `Departamento: ${detailRow.nome}` : ''}
        subtitle="Detalhes completos e usuários associados"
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
                <span className="detail-label">ID Departamento</span>
                <span className="detail-value mono">#{detailRow.id_departamento}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Nome</span>
                <span className="detail-value">{detailRow.nome}</span>
              </div>
              <div className="detail-item full-width">
                <span className="detail-label">Descrição</span>
                <span className="detail-value">{detailRow.descricao || '—'}</span>
              </div>
            </div>

            <div className="detail-relations-section">
              <h3 className="detail-relations-title">
                <Users size={16} />
                Usuários Vinculados ({detailUsers.length})
              </h3>
              {detailUsers.length === 0 ? (
                <p className="text-muted" style={{ fontSize: 13 }}>
                  Nenhum usuário associado a este departamento.
                </p>
              ) : (
                <div className="mini-table-wrap">
                  <table className="mini-table">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Nome</th>
                        <th>E-mail</th>
                        <th>Cargo</th>
                        <th>Criação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailUsers.map((u) => (
                        <tr key={u.id_usuario}>
                          <td className="mono">#{u.id_usuario}</td>
                          <td>{u.nome}</td>
                          <td>{u.email}</td>
                          <td>{u.cargo || '—'}</td>
                          <td className="mono">{formatDateTime(u.data_criacao)}</td>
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

      {/* Modal Exclusão com verificação de FK */}
      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        entityLabel="departamento"
        recordName={deleteTarget ? `#${deleteTarget.id_departamento} — ${deleteTarget.nome}` : ''}
        dependencies={deleteDependencies}
      />
    </ModuleLayout>
  );
}
