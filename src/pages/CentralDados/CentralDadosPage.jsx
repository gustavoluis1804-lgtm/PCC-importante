import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Database, ExternalLink, RefreshCw, Search } from 'lucide-react';
import { TABLE_MODULES } from '../../config/modulesConfig';
import { ALL_TABLE_KEYS, useControlTower } from '../../context/ControlTowerContext';
import StatusBadge from '../../components/StatusBadge/StatusBadge';
import { normalizeText } from '../../utils/formatters';

import DepartamentosPage from '../Departamentos/DepartamentosPage';
import UsuariosPage from '../Usuarios/UsuariosPage';
import MateriaisPage from '../Materiais/MateriaisPage';
import EstoquesPage from '../Estoques/EstoquesPage';
import MovimentacoesPage from '../Movimentacoes/MovimentacoesPage';
import ClientesPage from '../Clientes/ClientesPage';
import ProdutosPage from '../Produtos/ProdutosPage';
import PedidosPage from '../Pedidos/PedidosPage';
import ItensPedidoPage from '../ItensPedido/ItensPedidoPage';
import LinhasProducaoPage from '../LinhasProducao/LinhasProducaoPage';
import OrdensProducaoPage from '../OrdensProducao/OrdensProducaoPage';
import RegistrosProducaoPage from '../RegistrosProducao/RegistrosProducaoPage';
import EntregasPage from '../Entregas/EntregasPage';
import AlertasPage from '../Alertas/AlertasPage';
import './CentralDados.css';

const MODULE_COMPONENT_MAP = {
  departamentos: DepartamentosPage,
  usuarios: UsuariosPage,
  materiais: MateriaisPage,
  estoques: EstoquesPage,
  movimentacoes_estoque: MovimentacoesPage,
  clientes: ClientesPage,
  produtos: ProdutosPage,
  pedidos: PedidosPage,
  itens_pedido: ItensPedidoPage,
  linhas_producao: LinhasProducaoPage,
  ordens_producao: OrdensProducaoPage,
  registros_producao: RegistrosProducaoPage,
  entregas: EntregasPage,
  alertas: AlertasPage,
};

export default function CentralDadosPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialModule = searchParams.get('tabela') || 'departamentos';
  const initialQuery = searchParams.get('q') || '';

  const [selectedKey, setSelectedKey] = useState(
    MODULE_COMPONENT_MAP[initialModule] ? initialModule : 'departamentos'
  );
  const [globalFilter, setGlobalFilter] = useState(initialQuery);

  const { tables, loadingByTable, errorsByTable, loadTables, refreshTables } =
    useControlTower();

  useEffect(() => {
    loadTables(ALL_TABLE_KEYS);
  }, [loadTables]);

  useEffect(() => {
    const qParam = searchParams.get('q');
    if (qParam !== null) {
      setGlobalFilter(qParam);
    }
    const tParam = searchParams.get('tabela');
    if (tParam && MODULE_COMPONENT_MAP[tParam]) {
      setSelectedKey(tParam);
    }
  }, [searchParams]);

  const handleSelectModule = (key) => {
    setSelectedKey(key);
    const next = new URLSearchParams(searchParams);
    next.set('tabela', key);
    setSearchParams(next, { replace: true });
  };

  const crossTableMatches = useMemo(() => {
    const q = normalizeText(globalFilter);
    if (!q) return [];
    const matches = [];
    TABLE_MODULES.forEach((mod) => {
      const rows = tables[mod.tableName] || [];
      const found = rows.filter((row) => normalizeText(JSON.stringify(row)).includes(q));
      if (found.length > 0) {
        matches.push({
          module: mod,
          count: found.length,
          sample: found.slice(0, 3),
        });
      }
    });
    return matches;
  }, [globalFilter, tables]);

  const ActiveModuleComponent = MODULE_COMPONENT_MAP[selectedKey] || DepartamentosPage;
  const activeConfig = TABLE_MODULES.find((m) => m.tableName === selectedKey);

  return (
    <section>
      <div className="page-header">
        <div className="page-title-group">
          <div className="page-breadcrumb">
            <Database size={13} />
            <span>Administração Unificada</span>
            <span>/</span>
            <span>14 Tabelas PostgreSQL</span>
          </div>
          <h1 className="page-title">Central de Dados</h1>
          <p className="page-description">
            Acesso centralizado a todos os 14 módulos do banco de dados PostgreSQL (Supabase),
            com visualização, CRUD completo, filtros e consulta de relacionamentos.
          </p>
        </div>

        <div className="page-actions">
          {activeConfig && (
            <Link to={activeConfig.route} className="btn btn-secondary">
              <ExternalLink size={15} /> Abrir Página Isolada
            </Link>
          )}
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => refreshTables(ALL_TABLE_KEYS)}
          >
            <RefreshCw size={15} /> Sincronizar Todas as 14 Tabelas
          </button>
        </div>
      </div>

      {/* Pesquisa Global entre as 14 Tabelas */}
      <div className="card" style={{ marginBottom: 18 }}>
        <div className="card-body" style={{ padding: '14px 18px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, position: 'relative' }}>
            <Search size={16} color="var(--text-muted)" />
            <input
              type="search"
              className="form-input"
              style={{
                borderColor: 'var(--border-color)',
                background: 'var(--bg-surface-alt)',
              }}
              placeholder="Pesquisar em todas as 14 tabelas simultaneamente (nome, ID, status, observação...)..."
              value={globalFilter}
              onChange={(e) => setGlobalFilter(e.target.value)}
            />
          </div>

          {globalFilter.trim() && (
            <div style={{ marginTop: 12 }}>
              {crossTableMatches.length === 0 ? (
                <p className="text-muted" style={{ margin: 0, fontSize: 13 }}>
                  Nenhum registro correspondente a "{globalFilter}" nas tabelas carregadas.
                </p>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {crossTableMatches.map((m) => (
                    <button
                      key={m.module.key}
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleSelectModule(m.module.tableName)}
                    >
                      <span>{m.module.label}:</span>
                      <strong className="mono">{m.count}</strong>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Grid das 14 Tabelas do Banco */}
      <div className="central-modules-grid">
        {TABLE_MODULES.map((mod, idx) => {
          const rows = tables[mod.tableName] || [];
          const hasError = Boolean(errorsByTable[mod.tableName]);
          const isLoading = Boolean(loadingByTable[mod.tableName]);
          const isActive = selectedKey === mod.tableName;

          return (
            <button
              key={mod.tableName}
              type="button"
              className={`central-module-card ${isActive ? 'active' : ''}`}
              onClick={() => handleSelectModule(mod.tableName)}
            >
              <div className="central-module-card-top">
                <span className="central-module-domain">{mod.group}</span>
                {hasError ? (
                  <StatusBadge value="Offline" variant="danger" showDot={false} />
                ) : isLoading ? (
                  <StatusBadge value="..." variant="neutral" showDot={false} />
                ) : (
                  <StatusBadge value="OK" variant="success" showDot={false} />
                )}
              </div>

              <div className="central-module-card-top">
                <div>
                  <div className="central-module-title">{mod.label}</div>
                  <div className="central-module-table">
                    {String(idx + 1).padStart(2, '0')} · {mod.tableName}
                  </div>
                </div>
                <span className="central-module-count">
                  {hasError ? '—' : rows.length}
                </span>
              </div>

              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                Relações: <span className="mono">{(mod.relations || []).join(', ')}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Módulo Ativo Embutido */}
      <div className="central-workspace-panel">
        <ActiveModuleComponent />
      </div>
    </section>
  );
}
