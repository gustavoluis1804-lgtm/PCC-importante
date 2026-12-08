import { normalizeText } from '../../utils/formatters';
import './StatusBadge.css';

function resolveVariant(value) {
  const text = normalizeText(value);
  if (!text) return 'neutral';

  if (
    text === 'true' ||
    text === 'ativo' ||
    text === 'ativa' ||
    text === 'entrada' ||
    text.includes('conclu') ||
    text.includes('entreg') ||
    text.includes('resolvid') ||
    text.includes('realizad') ||
    text.includes('operando') ||
    text.includes('normal') ||
    text === 'baixo' ||
    text === 'baixa'
  ) {
    return 'success';
  }

  if (
    text.includes('crit') ||
    text.includes('alta') ||
    text.includes('alto') ||
    text.includes('atras') ||
    text.includes('sobrecarg') ||
    text.includes('abaixo') ||
    text === 'saida' ||
    text === 'false' ||
    text === 'inativo' ||
    text === 'inativa' ||
    text.includes('cancel') ||
    text.includes('parada') ||
    text.includes('bloque')
  ) {
    return 'danger';
  }

  if (
    text.includes('medi') ||
    text.includes('pendent') ||
    text.includes('aguard') ||
    text.includes('manutenc') ||
    text.includes('risco') ||
    text.includes('aberto') ||
    text.includes('aberta')
  ) {
    return 'warning';
  }

  if (
    text.includes('andamento') ||
    text.includes('produc') ||
    text.includes('transito') ||
    text.includes('rota') ||
    text.includes('planej')
  ) {
    return 'info';
  }

  return 'neutral';
}

export default function StatusBadge({ value, variant, showDot = true }) {
  if (value === null || value === undefined || value === '') {
    return <span className="text-muted">—</span>;
  }

  const label =
    typeof value === 'boolean' ? (value ? 'Ativo' : 'Inativo') : String(value);
  const resolvedVariant = variant || resolveVariant(label);

  return (
    <span className={`status-badge ${resolvedVariant}`}>
      {showDot && <span className="status-dot" />}
      {label}
    </span>
  );
}
