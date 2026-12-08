import { AlertTriangle, ShieldAlert } from 'lucide-react';
import Modal from './Modal';

/**
 * Modal de confirmação de exclusão com verificação explícita de integridade referencial.
 * Quando existem registros dependentes, bloqueia a exclusão e lista exatamente quais vínculos impedem a remoção.
 */
export default function ConfirmDeleteModal({
  open,
  onClose,
  onConfirm,
  loading = false,
  entityLabel = 'registro',
  recordName = '',
  dependencies = [],
}) {
  const hasDependencies = dependencies.length > 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title={
        hasDependencies
          ? `Exclusão bloqueada por integridade referencial`
          : `Confirmar exclusão de ${entityLabel}`
      }
      subtitle={recordName ? `Registro selecionado: ${recordName}` : undefined}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            {hasDependencies ? 'Entendido' : 'Cancelar'}
          </button>
          {!hasDependencies && (
            <button
              type="button"
              className="btn btn-danger"
              disabled={loading}
              onClick={onConfirm}
            >
              {loading ? 'Excluindo...' : 'Confirmar Exclusão'}
            </button>
          )}
        </>
      }
    >
      {hasDependencies ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="alert-banner error" style={{ marginBottom: 0 }}>
            <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>Não é possível excluir este {entityLabel}.</strong> Existem registros
              relacionados no PostgreSQL que dependem desta chave estrangeira. Resolva ou
              remova os vínculos abaixo antes de tentar novamente:
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {dependencies.map((dep, idx) => (
              <div
                key={idx}
                style={{
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--radius-sm)',
                  padding: '10px 12px',
                  background: 'var(--bg-surface-alt)',
                }}
              >
                <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 4 }}>
                  {dep.tableLabel} ({dep.items.length} registro{dep.items.length === 1 ? '' : 's'})
                </div>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  {dep.items.slice(0, 6).map((itemLabel, i) => (
                    <li key={i}>{itemLabel}</li>
                  ))}
                  {dep.items.length > 6 && (
                    <li>... e mais {dep.items.length - 6} registro(s) vinculado(s).</li>
                  )}
                </ul>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="alert-banner warning" style={{ marginBottom: 0 }}>
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            Tem certeza que deseja excluir{' '}
            <strong>{recordName || `este ${entityLabel}`}</strong>? Esta ação removerá o
            registro permanentemente do banco de dados PostgreSQL.
          </div>
        </div>
      )}
    </Modal>
  );
}
