import { useEffect, useMemo, useState } from 'react';
import { ClipboardList } from 'lucide-react';
import ModuleLayout from '../../components/ModuleLayout/ModuleLayout';
import Modal from '../../components/Modal/Modal';
import ConfirmDeleteModal from '../../components/Modal/ConfirmDeleteModal';
import StatusBadge from '../../components/StatusBadge/StatusBadge';
import { useControlTower } from '../../context/ControlTowerContext';
import { useToast } from '../../context/ToastContext';
import { useModulePagination } from '../../hooks/useModulePagination';
import clientesService from '../../services/clientesService';
import { formatDate, normalizeText } from '../../utils/formatters';
import { validateEmail, validateMaxLength, validateRequired } from '../../utils/validators';

const INITIAL_FORM = {
  nome: '',
  documento: '',
  email: '',
  telefone: '',
};

export default function ClientesPage() {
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
    loadTables(['clientes', 'pedidos']);
  }, [loadTables]);

  const clientes = tables.clientes || [];
  const pedidos = tables.pedidos || [];

  const ordersByClient = useMemo(() => {
    const map = new Map();
    pedidos.forEach((p) => {
      const key = Number(p.id_cliente);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(p);
    });
    return map;
  }, [pedidos]);

  const filtered = useMemo(() => {
    const q = normalizeText(search);
    if (!q) return clientes;
    return clientes.filter(
      (c) =>
        normalizeText(c.nome).includes(q) ||
        normalizeText(c.documento).includes(q) ||
        normalizeText(c.email).includes(q) ||
        normalizeText(c.telefone).includes(q) ||
        String(c.id_cliente).includes(q)
    );
  }, [clientes, search]);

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
      documento: row.documento || '',
      email: row.email || '',
      telefone: row.telefone || '',
    });
    setFormErrors({});
    setFormOpen(true);
  };

  const validate = () => {
    const errs = {};
    errs.nome =
      validateRequired(formData.nome, 'Nome') ||
      validateMaxLength(formData.nome, 150, 'Nome');
    errs.documento = validateMaxLength(formData.documento, 20, 'Documento');
    errs.email =
      validateMaxLength(formData.email, 150, 'E-mail') ||
      validateEmail(formData.email);
    errs.telefone = validateMaxLength(formData.telefone, 30, 'Telefone');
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
        documento: formData.documento.trim() || null,
        email: formData.email.trim() || null,
        telefone: formData.telefone.trim() || null,
      };
      if (editingRow) {
        await clientesService.atualizar(editingRow.id_cliente, payload);
        showToast({
          type: 'success',
          title: 'Cliente atualizado',
          message: `"${payload.nome}" atualizado com sucesso.`,
        });
      } else {
        await clientesService.criar(payload);
        showToast({
          type: 'success',
          title: 'Cliente cadastrado',
          message: `"${payload.nome}" cadastrado com sucesso.`,
        });
      }
      setFormOpen(false);
      await refreshTables(['clientes']);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Erro ao salvar cliente',
        message: err.message,
      });
    } finally {
      setSaving(false);
    }
  };

  const deleteDependencies = useMemo(() => {
    if (!deleteTarget) return [];
    const linkedOrders = ordersByClient.get(Number(deleteTarget.id_cliente)) || [];
    if (linkedOrders.length === 0) return [];
    return [
      {
        tableLabel: 'Pedidos (tabela pedidos)',
        items: linkedOrders.map(
          (p) => `Pedido #${p.id_pedido} — ${p.status} (Data: ${formatDate(p.data_pedido)})`
        ),
      },
    ];
  }, [deleteTarget, ordersByClient]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleteDependencies.length > 0) return;
    setDeleting(true);
    try {
      await clientesService.remover(deleteTarget.id_cliente);
      showToast({
        type: 'success',
        title: 'Cliente excluído',
        message: `Cliente "${deleteTarget.nome}" removido.`,
      });
      setDeleteTarget(null);
      await refreshTables(['clientes']);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Erro ao excluir cliente',
        message: err.message,
      });
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: 'id_cliente',
      label: 'ID',
      width: '72px',
      render: (r) => <span className="mono text-muted">#{r.id_cliente}</span>,
    },
    {
      key: 'nome',
      label: 'Cliente',
      render: (r) => <strong>{r.nome}</strong>,
    },
    {
      key: 'documento',
      label: 'Documento (CPF/CNPJ)',
      render: (r) => <span className="mono">{r.documento || '—'}</span>,
    },
    {
      key: 'email',
      label: 'E-mail',
      render: (r) => r.email || <span className="text-muted">—</span>,
    },
    {
      key: 'telefone',
      label: 'Telefone',
      render: (r) => <span className="mono">{r.telefone || '—'}</span>,
    },
    {
      key: 'pedidos_count',
      label: 'Pedidos',
      align: 'center',
      render: (r) => {
        const count = (ordersByClient.get(Number(r.id_cliente)) || []).length;
        return (
          <StatusBadge
            value={`${count} pedido${count === 1 ? '' : 's'}`}
            variant={count > 0 ? 'info' : 'neutral'}
            showDot={false}
          />
        );
      },
    },
  ];

  const detailOrders = detailRow
    ? ordersByClient.get(Number(detailRow.id_cliente)) || []
    : [];

  return (
    <ModuleLayout
      breadcrumb="Comercial"
      tableName="clientes"
      title="Clientes"
      description="Gestão da carteira de clientes e consulta rápida ao histórico de pedidos vinculados."
      addLabel="Novo Cliente"
      onAdd={openCreate}
      onRefresh={() => refreshTables(['clientes', 'pedidos'])}
      loading={Boolean(loadingByTable.clientes)}
      apiError={errorsByTable.clientes}
      summaryCards={[
        { label: 'Total de Clientes', value: clientes.length },
        {
          label: 'Com Pedidos Ativos/Registrados',
          value: clientes.filter(
            (c) => (ordersByClient.get(Number(c.id_cliente)) || []).length > 0
          ).length,
        },
      ]}
      searchValue={search}
      onSearchChange={(val) => {
        setSearch(val);
        pagination.setCurrentPage(1);
      }}
      searchPlaceholder="Pesquisar por nome, documento, e-mail ou telefone..."
      columns={columns}
      rows={pagination.paginatedRows}
      rowKey="id_cliente"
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
        title={editingRow ? `Editar Cliente #${editingRow.id_cliente}` : 'Cadastrar Cliente'}
        subtitle="Tabela 06 — clientes"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setFormOpen(false)}>
              Cancelar
            </button>
            <button type="submit" form="cliente-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Salvando...' : editingRow ? 'Salvar Alterações' : 'Cadastrar'}
            </button>
          </>
        }
      >
        <form id="cliente-form" onSubmit={handleSubmit} className="form-grid">
          <div className="form-field full-width">
            <label className="form-label" htmlFor="cli-nome">
              Nome / Razão Social <span className="required-mark">*</span>
            </label>
            <input
              id="cli-nome"
              type="text"
              className="form-input"
              maxLength={150}
              value={formData.nome}
              onChange={(e) => setFormData((p) => ({ ...p, nome: e.target.value }))}
            />
            {formErrors.nome && <span className="form-error">{formErrors.nome}</span>}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="cli-doc">
              Documento (CPF/CNPJ)
            </label>
            <input
              id="cli-doc"
              type="text"
              className="form-input"
              maxLength={20}
              value={formData.documento}
              onChange={(e) => setFormData((p) => ({ ...p, documento: e.target.value }))}
            />
            {formErrors.documento && (
              <span className="form-error">{formErrors.documento}</span>
            )}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="cli-tel">
              Telefone
            </label>
            <input
              id="cli-tel"
              type="text"
              className="form-input"
              maxLength={30}
              value={formData.telefone}
              onChange={(e) => setFormData((p) => ({ ...p, telefone: e.target.value }))}
            />
            {formErrors.telefone && <span className="form-error">{formErrors.telefone}</span>}
          </div>

          <div className="form-field full-width">
            <label className="form-label" htmlFor="cli-email">
              E-mail
            </label>
            <input
              id="cli-email"
              type="email"
              className="form-input"
              maxLength={150}
              value={formData.email}
              onChange={(e) => setFormData((p) => ({ ...p, email: e.target.value }))}
            />
            {formErrors.email && <span className="form-error">{formErrors.email}</span>}
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(detailRow)}
        onClose={() => setDetailRow(null)}
        size="lg"
        title={detailRow ? `Cliente: ${detailRow.nome}` : ''}
        subtitle="Dados cadastrais e histórico de pedidos"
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
                <span className="detail-label">ID Cliente</span>
                <span className="detail-value mono">#{detailRow.id_cliente}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Documento</span>
                <span className="detail-value mono">{detailRow.documento || '—'}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">E-mail</span>
                <span className="detail-value">{detailRow.email || '—'}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Telefone</span>
                <span className="detail-value mono">{detailRow.telefone || '—'}</span>
              </div>
            </div>

            <div className="detail-relations-section">
              <h3 className="detail-relations-title">
                <ClipboardList size={16} /> Histórico de Pedidos ({detailOrders.length})
              </h3>
              {detailOrders.length === 0 ? (
                <p className="text-muted" style={{ fontSize: 13 }}>
                  Nenhum pedido registrado para este cliente.
                </p>
              ) : (
                <div className="mini-table-wrap">
                  <table className="mini-table">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Data do Pedido</th>
                        <th>Prazo Entrega</th>
                        <th>Status</th>
                        <th>Observação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailOrders.map((p) => (
                        <tr key={p.id_pedido}>
                          <td className="mono">#{p.id_pedido}</td>
                          <td className="mono">{formatDate(p.data_pedido)}</td>
                          <td className="mono">{formatDate(p.prazo_entrega)}</td>
                          <td><StatusBadge value={p.status} /></td>
                          <td>{p.observacao || '—'}</td>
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
        entityLabel="cliente"
        recordName={deleteTarget ? `#${deleteTarget.id_cliente} — ${deleteTarget.nome}` : ''}
        dependencies={deleteDependencies}
      />
    </ModuleLayout>
  );
}
