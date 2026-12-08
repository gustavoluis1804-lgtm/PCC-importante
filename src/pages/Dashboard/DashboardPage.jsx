import { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  Building2,
  ClipboardList,
  Database,
  Factory,
  RefreshCw,
  Truck,
} from 'lucide-react';
import { ALL_TABLE_KEYS, useControlTower } from '../../context/ControlTowerContext';
import StatusBadge from '../../components/StatusBadge/StatusBadge';
import Loading from '../../components/Loading/Loading';
import {
  daysUntilDate,
  formatDate,
  formatDecimal,
  isDatePast,
  isStatusFinalized,
  normalizeText,
} from '../../utils/formatters';
import './Dashboard.css';

const CHART_COLORS = ['#2563eb', '#059669', '#d97706', '#0284c7', '#dc2626', '#64748b'];

function OrdersDonutChart({ data, total }) {
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let accumulated = 0;

  return (
    <div className="donut-layout">
      <div className="donut-svg-wrap">
        <svg viewBox="0 0 148 148" width="156" height="156" role="img" aria-label="Pedidos por Status">
          <circle
            cx="74"
            cy="74"
            r={radius}
            fill="none"
            stroke="#e2e8f0"
            strokeWidth="16"
          />
          {data.map(([status, count], idx) => {
            const fraction = total > 0 ? count / total : 0;
            const dashLength = fraction * circumference;
            const dashOffset = -accumulated;
            accumulated += dashLength;
            return (
              <circle
                key={status}
                cx="74"
                cy="74"
                r={radius}
                fill="none"
                stroke={CHART_COLORS[idx % CHART_COLORS.length]}
                strokeWidth="16"
                strokeDasharray={`${dashLength} ${circumference}`}
                strokeDashoffset={dashOffset}
                transform="rotate(-90 74 74)"
              />
            );
          })}
        </svg>
        <div className="donut-center-label">
          <span className="donut-center-num">{total}</span>
          <span className="donut-center-sub">Pedidos</span>
        </div>
      </div>

      <div className="donut-legend">
        {data.map(([status, count], idx) => {
          const pct = total > 0 ? Math.round((count / total) * 100) : 0;
          return (
            <div key={status} className="donut-legend-row">
              <span className="donut-legend-left">
                <span
                  className="donut-swatch"
                  style={{ background: CHART_COLORS[idx % CHART_COLORS.length] }}
                />
                <span>{status}</span>
              </span>
              <span className="mono" style={{ fontWeight: 600 }}>
                {count} ({pct}%)
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const {
    tables,
    loadingByTable,
    errorsByTable,
    loadedTables,
    loadTables,
    refreshTables,
  } = useControlTower();

  useEffect(() => {
    loadTables(ALL_TABLE_KEYS);
  }, [loadTables]);

  const isAnyLoading = ALL_TABLE_KEYS.some((k) => loadingByTable[k]);
  const failedTables = ALL_TABLE_KEYS.filter((k) => Boolean(errorsByTable[k]));

  const valOrDash = (tableKey, compute) => {
    if (errorsByTable[tableKey] && !loadedTables[tableKey]) return '—';
    return compute();
  };

  const departamentos = tables.departamentos || [];
  const usuarios = tables.usuarios || [];
  const clientes = tables.clientes || [];
  const materiais = tables.materiais || [];
  const estoques = tables.estoques || [];
  const movimentacoes = tables.movimentacoes_estoque || [];
  const produtos = tables.produtos || [];
  const pedidos = tables.pedidos || [];
  const linhas = tables.linhas_producao || [];
  const ordens = tables.ordens_producao || [];
  const registros = tables.registros_producao || [];
  const entregas = tables.entregas || [];
  const alertas = tables.alertas || [];

  const materialMap = useMemo(() => {
    const map = new Map();
    materiais.forEach((m) => map.set(Number(m.id_material), m));
    return map;
  }, [materiais]);

  const clienteMap = useMemo(() => {
    const map = new Map();
    clientes.forEach((c) => map.set(Number(c.id_cliente), c));
    return map;
  }, [clientes]);

  const materiaisAbaixoMinimo = useMemo(() => {
    return estoques.filter((e) => {
      const mat = materialMap.get(Number(e.id_material));
      if (!mat || mat.estoque_minimo === null || mat.estoque_minimo === undefined) {
        return false;
      }
      return Number(e.quantidade_disponivel) < Number(mat.estoque_minimo);
    });
  }, [estoques, materialMap]);

  const pedidosPorStatus = useMemo(() => {
    const counts = new Map();
    pedidos.forEach((p) => {
      const key = p.status || 'Sem status';
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return Array.from(counts.entries());
  }, [pedidos]);

  const pedidosAtrasados = useMemo(
    () =>
      pedidos.filter(
        (p) => p.prazo_entrega && isDatePast(p.prazo_entrega) && !isStatusFinalized(p.status)
      ),
    [pedidos]
  );

  const pedidosProximosPrazo = useMemo(
    () =>
      pedidos.filter((p) => {
        if (!p.prazo_entrega || isStatusFinalized(p.status)) return false;
        const diff = daysUntilDate(p.prazo_entrega);
        return diff !== null && diff >= 0 && diff <= 3;
      }),
    [pedidos]
  );

  const ordensEmAndamento = useMemo(
    () =>
      ordens.filter((o) => {
        const s = normalizeText(o.status);
        return s.includes('andamento') || s.includes('produc');
      }),
    [ordens]
  );

  const quantidadeProduzidaTotal = useMemo(
    () => registros.reduce((sum, r) => sum + Number(r.quantidade_produzida || 0), 0),
    [registros]
  );

  const entregasRealizadas = useMemo(
    () =>
      entregas.filter(
        (e) => Boolean(e.data_realizada) || isStatusFinalized(e.status)
      ),
    [entregas]
  );

  const entregasAtrasadas = useMemo(
    () =>
      entregas.filter((e) => {
        if (!e.data_prevista) return false;
        if (e.data_realizada) {
          return String(e.data_realizada).slice(0, 10) > String(e.data_prevista).slice(0, 10);
        }
        return isDatePast(e.data_prevista) && !isStatusFinalized(e.status);
      }),
    [entregas]
  );

  const entregasPendentes = useMemo(
    () =>
      entregas.filter((e) => !e.data_realizada && !isStatusFinalized(e.status)),
    [entregas]
  );

  const alertasCriticos = useMemo(
    () => alertas.filter((a) => normalizeText(a.nivel_criticidade).includes('crit')),
    [alertas]
  );

  const alertasResolvidos = useMemo(
    () => alertas.filter((a) => normalizeText(a.status).includes('resolvid')),
    [alertas]
  );

  const alertasPendentes = useMemo(
    () =>
      alertas.filter((a) => {
        const s = normalizeText(a.status);
        return !s.includes('resolvid') && !s.includes('conclu');
      }),
    [alertas]
  );

  const alertasPorCriticidade = useMemo(() => {
    const counts = new Map();
    alertas.forEach((a) => {
      const k = a.nivel_criticidade || 'Não definido';
      counts.set(k, (counts.get(k) || 0) + 1);
    });
    return Array.from(counts.entries());
  }, [alertas]);

  const movimentacoesEntradas = movimentacoes.filter((m) => m.tipo === 'ENTRADA').length;
  const movimentacoesSaidas = movimentacoes.filter((m) => m.tipo === 'SAIDA').length;

  return (
    <section>
      <div className="page-header">
        <div className="page-title-group">
          <div className="page-breadcrumb">
            <span>Prysmian Control Tower</span>
            <span>/</span>
            <span>Visão Geral</span>
          </div>
          <h1 className="page-title">Torre de Controle Operacional</h1>
          <p className="page-description">
            Monitoramento integrado e indicadores reais calculados diretamente do PostgreSQL (Supabase).
          </p>
        </div>

        <div className="page-actions">
          <Link to="/central-dados" className="btn btn-secondary">
            <Database size={15} /> Central de Dados
          </Link>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => refreshTables(ALL_TABLE_KEYS)}
            disabled={isAnyLoading}
          >
            <RefreshCw size={15} className={isAnyLoading ? 'spin-icon' : ''} />
            {isAnyLoading ? 'Sincronizando...' : 'Atualizar Indicadores'}
          </button>
        </div>
      </div>

      {failedTables.length > 0 && (
        <div className="alert-banner warning" role="alert">
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>Atenção na integração com o backend:</strong> Não foi possível obter dados
            de <span className="mono">{failedTables.length}</span> tabela(s):{' '}
            <span className="mono">{failedTables.join(', ')}</span>. Nenhum dado fictício está
            sendo exibido no lugar dos registros reais.
          </div>
        </div>
      )}

      {isAnyLoading && Object.keys(loadedTables).length === 0 ? (
        <div className="card">
          <Loading message="Consultando as 14 tabelas no PostgreSQL (Supabase)..." />
        </div>
      ) : (
        <>
          {/* Faixa Executiva Superior */}
          <div className="dashboard-hero-grid">
            <div className="hero-stat-card">
              <div className="hero-stat-top">
                <span className="hero-stat-label">Pedidos Registrados</span>
                <div className={`hero-stat-icon ${pedidosAtrasados.length > 0 ? 'danger' : 'info'}`}>
                  <ClipboardList size={18} />
                </div>
              </div>
              <div className="hero-stat-value">
                {valOrDash('pedidos', () => pedidos.length)}
              </div>
              <div className="hero-stat-sub">
                <span>
                  {valOrDash('pedidos', () => pedidosAtrasados.length)} atrasado(s) ·{' '}
                  {valOrDash('pedidos', () => pedidosProximosPrazo.length)} próx. prazo
                </span>
                <Link to="/pedidos" style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                  Ver <ArrowRight size={12} />
                </Link>
              </div>
            </div>

            <div className="hero-stat-card">
              <div className="hero-stat-top">
                <span className="hero-stat-label">Saúde do Estoque</span>
                <div
                  className={`hero-stat-icon ${
                    materiaisAbaixoMinimo.length > 0 ? 'warning' : 'success'
                  }`}
                >
                  <Boxes size={18} />
                </div>
              </div>
              <div className="hero-stat-value">
                {valOrDash('estoques', () => materiaisAbaixoMinimo.length)}
              </div>
              <div className="hero-stat-sub">
                <span>
                  abaixo do mínimo ({valOrDash('materiais', () => materiais.length)} materiais)
                </span>
                <Link to="/estoques" style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                  Ver <ArrowRight size={12} />
                </Link>
              </div>
            </div>

            <div className="hero-stat-card">
              <div className="hero-stat-top">
                <span className="hero-stat-label">Produção Realizada</span>
                <div className="hero-stat-icon success">
                  <Factory size={18} />
                </div>
              </div>
              <div className="hero-stat-value">
                {valOrDash('registros_producao', () =>
                  formatDecimal(quantidadeProduzidaTotal, 0)
                )}
              </div>
              <div className="hero-stat-sub">
                <span>
                  {valOrDash('ordens_producao', () => ordensEmAndamento.length)} ordem(ns) em andamento
                </span>
                <Link
                  to="/ordens-producao"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}
                >
                  Ver <ArrowRight size={12} />
                </Link>
              </div>
            </div>

            <div className="hero-stat-card">
              <div className="hero-stat-top">
                <span className="hero-stat-label">Alertas Pendentes</span>
                <div className={`hero-stat-icon ${alertasCriticos.length > 0 ? 'danger' : 'warning'}`}>
                  <AlertTriangle size={18} />
                </div>
              </div>
              <div className="hero-stat-value">
                {valOrDash('alertas', () => alertasPendentes.length)}
              </div>
              <div className="hero-stat-sub">
                <span>
                  {valOrDash('alertas', () => alertasCriticos.length)} crítico(s) ·{' '}
                  {valOrDash('alertas', () => alertasResolvidos.length)} resolvido(s)
                </span>
                <Link to="/alertas" style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                  Ver <ArrowRight size={12} />
                </Link>
              </div>
            </div>
          </div>

          {/* 6 Blocos Completos de Indicadores */}
          <div className="dashboard-section-grid">
            <div className="kpi-domain-card">
              <div className="kpi-domain-header">
                <span className="kpi-domain-title">
                  <span className="kpi-domain-icon-pill">
                    <Building2 size={15} />
                  </span>
                  Indicadores Administrativos
                </span>
                <Link to="/departamentos" style={{ fontSize: 12 }}>
                  Gerenciar
                </Link>
              </div>
              <div className="kpi-metrics-list">
                <div className="kpi-metric-box">
                  <span className="kpi-metric-label">Departamentos</span>
                  <span className="kpi-metric-value">
                    {valOrDash('departamentos', () => departamentos.length)}
                  </span>
                </div>
                <div className="kpi-metric-box">
                  <span className="kpi-metric-label">Usuários</span>
                  <span className="kpi-metric-value">
                    {valOrDash('usuarios', () => usuarios.length)}
                  </span>
                </div>
                <div className="kpi-metric-box" style={{ gridColumn: '1 / -1' }}>
                  <span className="kpi-metric-label">Total de Clientes</span>
                  <span className="kpi-metric-value">
                    {valOrDash('clientes', () => clientes.length)}
                  </span>
                </div>
              </div>
            </div>

            <div className="kpi-domain-card">
              <div className="kpi-domain-header">
                <span className="kpi-domain-title">
                  <span className="kpi-domain-icon-pill">
                    <Boxes size={15} />
                  </span>
                  Indicadores de Estoque
                </span>
                <Link to="/estoques" style={{ fontSize: 12 }}>
                  Gerenciar
                </Link>
              </div>
              <div className="kpi-metrics-list">
                <div className="kpi-metric-box">
                  <span className="kpi-metric-label">Total Materiais</span>
                  <span className="kpi-metric-value">
                    {valOrDash('materiais', () => materiais.length)}
                  </span>
                </div>
                <div className="kpi-metric-box">
                  <span className="kpi-metric-label">Materiais Ativos</span>
                  <span className="kpi-metric-value" style={{ color: 'var(--success)' }}>
                    {valOrDash('materiais', () => materiais.filter((m) => m.ativo).length)}
                  </span>
                </div>
                <div className="kpi-metric-box">
                  <span className="kpi-metric-label">Abaixo do Mínimo</span>
                  <span
                    className="kpi-metric-value"
                    style={{
                      color:
                        materiaisAbaixoMinimo.length > 0 ? 'var(--danger)' : 'var(--success)',
                    }}
                  >
                    {valOrDash('estoques', () => materiaisAbaixoMinimo.length)}
                  </span>
                </div>
                <div className="kpi-metric-box">
                  <span className="kpi-metric-label">Movimentações</span>
                  <span className="kpi-metric-value">
                    {valOrDash('movimentacoes_estoque', () => movimentacoes.length)}
                  </span>
                </div>
              </div>
            </div>

            <div className="kpi-domain-card">
              <div className="kpi-domain-header">
                <span className="kpi-domain-title">
                  <span className="kpi-domain-icon-pill">
                    <ClipboardList size={15} />
                  </span>
                  Indicadores Comerciais
                </span>
                <Link to="/pedidos" style={{ fontSize: 12 }}>
                  Gerenciar
                </Link>
              </div>
              <div className="kpi-metrics-list">
                <div className="kpi-metric-box">
                  <span className="kpi-metric-label">Total de Pedidos</span>
                  <span className="kpi-metric-value">
                    {valOrDash('pedidos', () => pedidos.length)}
                  </span>
                </div>
                <div className="kpi-metric-box">
                  <span className="kpi-metric-label">Próx. do Prazo (≤3d)</span>
                  <span className="kpi-metric-value" style={{ color: 'var(--warning)' }}>
                    {valOrDash('pedidos', () => pedidosProximosPrazo.length)}
                  </span>
                </div>
                <div className="kpi-metric-box">
                  <span className="kpi-metric-label">Pedidos Atrasados</span>
                  <span
                    className="kpi-metric-value"
                    style={{
                      color: pedidosAtrasados.length > 0 ? 'var(--danger)' : 'var(--success)',
                    }}
                  >
                    {valOrDash('pedidos', () => pedidosAtrasados.length)}
                  </span>
                </div>
                <div className="kpi-metric-box">
                  <span className="kpi-metric-label">Status Distintos</span>
                  <span className="kpi-metric-value">
                    {valOrDash('pedidos', () => pedidosPorStatus.length)}
                  </span>
                </div>
              </div>
            </div>

            <div className="kpi-domain-card">
              <div className="kpi-domain-header">
                <span className="kpi-domain-title">
                  <span className="kpi-domain-icon-pill">
                    <Factory size={15} />
                  </span>
                  Indicadores de Produção
                </span>
                <Link to="/ordens-producao" style={{ fontSize: 12 }}>
                  Gerenciar
                </Link>
              </div>
              <div className="kpi-metrics-list">
                <div className="kpi-metric-box">
                  <span className="kpi-metric-label">Total de Produtos</span>
                  <span className="kpi-metric-value">
                    {valOrDash('produtos', () => produtos.length)}
                  </span>
                </div>
                <div className="kpi-metric-box">
                  <span className="kpi-metric-label">Linhas de Produção</span>
                  <span className="kpi-metric-value">
                    {valOrDash('linhas_producao', () => linhas.length)}
                  </span>
                </div>
                <div className="kpi-metric-box">
                  <span className="kpi-metric-label">Ordens em Andamento</span>
                  <span className="kpi-metric-value" style={{ color: 'var(--info)' }}>
                    {valOrDash('ordens_producao', () => ordensEmAndamento.length)}
                  </span>
                </div>
                <div className="kpi-metric-box">
                  <span className="kpi-metric-label">Qtd. Produzida</span>
                  <span className="kpi-metric-value">
                    {valOrDash('registros_producao', () =>
                      formatDecimal(quantidadeProduzidaTotal, 0)
                    )}
                  </span>
                </div>
              </div>
            </div>

            <div className="kpi-domain-card">
              <div className="kpi-domain-header">
                <span className="kpi-domain-title">
                  <span className="kpi-domain-icon-pill">
                    <Truck size={15} />
                  </span>
                  Indicadores de Entrega
                </span>
                <Link to="/entregas" style={{ fontSize: 12 }}>
                  Gerenciar
                </Link>
              </div>
              <div className="kpi-metrics-list">
                <div className="kpi-metric-box">
                  <span className="kpi-metric-label">Total de Entregas</span>
                  <span className="kpi-metric-value">
                    {valOrDash('entregas', () => entregas.length)}
                  </span>
                </div>
                <div className="kpi-metric-box">
                  <span className="kpi-metric-label">Realizadas</span>
                  <span className="kpi-metric-value" style={{ color: 'var(--success)' }}>
                    {valOrDash('entregas', () => entregasRealizadas.length)}
                  </span>
                </div>
                <div className="kpi-metric-box">
                  <span className="kpi-metric-label">Pendentes</span>
                  <span className="kpi-metric-value" style={{ color: 'var(--warning)' }}>
                    {valOrDash('entregas', () => entregasPendentes.length)}
                  </span>
                </div>
                <div className="kpi-metric-box">
                  <span className="kpi-metric-label">Atrasadas</span>
                  <span
                    className="kpi-metric-value"
                    style={{
                      color:
                        entregasAtrasadas.length > 0 ? 'var(--danger)' : 'var(--success)',
                    }}
                  >
                    {valOrDash('entregas', () => entregasAtrasadas.length)}
                  </span>
                </div>
              </div>
            </div>

            <div className="kpi-domain-card">
              <div className="kpi-domain-header">
                <span className="kpi-domain-title">
                  <span className="kpi-domain-icon-pill">
                    <AlertTriangle size={15} />
                  </span>
                  Indicadores de Monitoramento
                </span>
                <Link to="/alertas" style={{ fontSize: 12 }}>
                  Gerenciar
                </Link>
              </div>
              <div className="kpi-metrics-list">
                <div className="kpi-metric-box">
                  <span className="kpi-metric-label">Total de Alertas</span>
                  <span className="kpi-metric-value">
                    {valOrDash('alertas', () => alertas.length)}
                  </span>
                </div>
                <div className="kpi-metric-box">
                  <span className="kpi-metric-label">Alertas Críticos</span>
                  <span
                    className="kpi-metric-value"
                    style={{
                      color: alertasCriticos.length > 0 ? 'var(--danger)' : undefined,
                    }}
                  >
                    {valOrDash('alertas', () => alertasCriticos.length)}
                  </span>
                </div>
                <div className="kpi-metric-box">
                  <span className="kpi-metric-label">Alertas Pendentes</span>
                  <span className="kpi-metric-value" style={{ color: 'var(--warning)' }}>
                    {valOrDash('alertas', () => alertasPendentes.length)}
                  </span>
                </div>
                <div className="kpi-metric-box">
                  <span className="kpi-metric-label">Alertas Resolvidos</span>
                  <span className="kpi-metric-value" style={{ color: 'var(--success)' }}>
                    {valOrDash('alertas', () => alertasResolvidos.length)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Gráficos Operacionais */}
          <div className="dashboard-charts-grid">
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Distribuição de Pedidos por Status</h2>
                <span className="mono text-muted" style={{ fontSize: 12 }}>
                  {pedidos.length} total
                </span>
              </div>
              <div className="card-body">
                {pedidosPorStatus.length === 0 ? (
                  <p className="text-muted" style={{ margin: 0 }}>
                    Nenhum pedido registrado no banco para compor o gráfico.
                  </p>
                ) : (
                  <OrdersDonutChart data={pedidosPorStatus} total={pedidos.length} />
                )}
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Alertas por Criticidade & Fluxo de Estoque</h2>
                <span className="mono text-muted" style={{ fontSize: 12 }}>
                  {alertas.length} alertas
                </span>
              </div>
              <div className="card-body">
                {alertasPorCriticidade.length === 0 && movimentacoes.length === 0 ? (
                  <p className="text-muted" style={{ margin: 0 }}>
                    Sem alertas ou movimentações registradas no banco.
                  </p>
                ) : (
                  <div className="bar-chart-list">
                    {alertasPorCriticidade.map(([crit, count]) => {
                      const pct = Math.round((count / Math.max(1, alertas.length)) * 100);
                      const isCrit = normalizeText(crit).includes('crit');
                      const isMed = normalizeText(crit).includes('medi');
                      return (
                        <div key={crit} className="bar-chart-row">
                          <div className="bar-chart-row-head">
                            <span>Criticidade: {crit}</span>
                            <span className="mono">
                              {count} ({pct}%)
                            </span>
                          </div>
                          <div className="bar-chart-track">
                            <div
                              className="bar-chart-fill"
                              style={{
                                width: `${pct}%`,
                                background: isCrit
                                  ? 'var(--danger)'
                                  : isMed
                                  ? 'var(--warning)'
                                  : 'var(--success)',
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}

                    <div
                      style={{
                        borderTop: '1px solid var(--border-color)',
                        paddingTop: 14,
                        marginTop: 4,
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        gap: 10,
                      }}
                    >
                      <div className="kpi-metric-box">
                        <span className="kpi-metric-label">Entradas de Estoque</span>
                        <span className="kpi-metric-value" style={{ color: 'var(--success)' }}>
                          {movimentacoesEntradas}
                        </span>
                      </div>
                      <div className="kpi-metric-box">
                        <span className="kpi-metric-label">Saídas de Estoque</span>
                        <span className="kpi-metric-value" style={{ color: 'var(--danger)' }}>
                          {movimentacoesSaidas}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Tabelas Críticas Operacionais */}
          <div className="dashboard-tables-grid">
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Materiais Abaixo do Estoque Mínimo</h2>
                <Link to="/estoques" style={{ fontSize: 12.5 }}>
                  Ver estoques
                </Link>
              </div>
              <div className="card-body" style={{ padding: 0 }}>
                {materiaisAbaixoMinimo.length === 0 ? (
                  <div style={{ padding: 20, color: 'var(--text-muted)', fontSize: 13 }}>
                    Nenhum material abaixo do estoque mínimo.
                  </div>
                ) : (
                  <div className="mini-table-wrap" style={{ border: 'none' }}>
                    <table className="mini-table">
                      <thead>
                        <tr>
                          <th>Material</th>
                          <th>Disponível</th>
                          <th>Mínimo</th>
                        </tr>
                      </thead>
                      <tbody>
                        {materiaisAbaixoMinimo.slice(0, 6).map((e) => {
                          const mat = materialMap.get(Number(e.id_material));
                          return (
                            <tr key={e.id_estoque}>
                              <td>{mat?.nome || `#${e.id_material}`}</td>
                              <td className="mono" style={{ color: 'var(--danger)', fontWeight: 700 }}>
                                {formatDecimal(e.quantidade_disponivel)} {mat?.unidade_medida || ''}
                              </td>
                              <td className="mono">
                                {formatDecimal(mat?.estoque_minimo)} {mat?.unidade_medida || ''}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Pedidos Atrasados ou Próximos do Prazo</h2>
                <Link to="/pedidos" style={{ fontSize: 12.5 }}>
                  Ver pedidos
                </Link>
              </div>
              <div className="card-body" style={{ padding: 0 }}>
                {pedidosAtrasados.length === 0 && pedidosProximosPrazo.length === 0 ? (
                  <div style={{ padding: 20, color: 'var(--text-muted)', fontSize: 13 }}>
                    Nenhum pedido atrasado ou vencendo nos próximos 3 dias.
                  </div>
                ) : (
                  <div className="mini-table-wrap" style={{ border: 'none' }}>
                    <table className="mini-table">
                      <thead>
                        <tr>
                          <th>Pedido</th>
                          <th>Cliente</th>
                          <th>Prazo</th>
                          <th>Situação</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...pedidosAtrasados, ...pedidosProximosPrazo]
                          .slice(0, 6)
                          .map((p) => {
                            const atrasado = isDatePast(p.prazo_entrega);
                            return (
                              <tr key={p.id_pedido}>
                                <td className="mono">#{p.id_pedido}</td>
                                <td>
                                  {clienteMap.get(Number(p.id_cliente))?.nome ||
                                    `Cliente #${p.id_cliente}`}
                                </td>
                                <td className="mono">{formatDate(p.prazo_entrega)}</td>
                                <td>
                                  <StatusBadge
                                    value={atrasado ? 'Atrasado' : 'Próximo do Prazo'}
                                    variant={atrasado ? 'danger' : 'warning'}
                                  />
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
