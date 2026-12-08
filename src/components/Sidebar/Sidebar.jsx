import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Building2,
  Users,
  Boxes,
  Warehouse,
  ArrowLeftRight,
  Briefcase,
  Package,
  ClipboardList,
  ListChecks,
  Factory,
  Cog,
  CheckSquare,
  Truck,
  AlertTriangle,
  Database,
  X,
} from 'lucide-react';
import { MODULES_CONFIG } from '../../config/modulesConfig';
import { useControlTower } from '../../context/ControlTowerContext';
import { normalizeText } from '../../utils/formatters';
import './Sidebar.css';

const ICON_MAP = {
  dashboard: LayoutDashboard,
  central_dados: Database,
  departamentos: Building2,
  usuarios: Users,
  materiais: Boxes,
  estoques: Warehouse,
  movimentacoes_estoque: ArrowLeftRight,
  clientes: Briefcase,
  produtos: Package,
  pedidos: ClipboardList,
  itens_pedido: ListChecks,
  linhas_producao: Factory,
  ordens_producao: Cog,
  registros_producao: CheckSquare,
  entregas: Truck,
  alertas: AlertTriangle,
};

const GROUPS_ORDER = [
  'Principal',
  'Administração',
  'Estoque',
  'Comercial',
  'Produção',
  'Logística & Monitoramento',
];

export default function Sidebar({ open, onClose }) {
  const { tables } = useControlTower();

  const openAlertsCount = (tables.alertas || []).filter((a) => {
    const status = normalizeText(a.status);
    return !status.includes('resolvid') && !status.includes('fechad') && !status.includes('conclu');
  }).length;

  return (
    <>
      <div
        className={`sidebar-overlay ${open ? 'open' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside id="sidebar-nav" className={`sidebar ${open ? 'open' : ''}`} aria-label="Menu lateral">
        <div className="sidebar-brand">
          <div className="sidebar-brand-left">
            <div className="sidebar-logo-box">
              <img src="/prysmian-logo.png" alt="Prysmian" />
            </div>
            <div>
              <div className="sidebar-brand-title">Prysmian</div>
              <div className="sidebar-brand-sub">Control Tower</div>
            </div>
          </div>
          <button
            type="button"
            className="sidebar-close-btn"
            onClick={onClose}
            aria-label="Fechar menu"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {GROUPS_ORDER.map((group) => {
            const items = MODULES_CONFIG.filter((m) => m.group === group);
            if (items.length === 0) return null;

            return (
              <div key={group} className="sidebar-group">
                <div className="sidebar-group-label">{group}</div>
                {items.map((item) => {
                  const Icon = ICON_MAP[item.key] || Database;
                  return (
                    <NavLink
                      key={item.key}
                      to={item.route}
                      end={item.route === '/'}
                      className={({ isActive }) =>
                        `sidebar-link ${isActive ? 'active' : ''}`
                      }
                      title={item.label}
                      onClick={onClose}
                    >
                      <Icon size={16} />
                      <span>{item.label}</span>
                      {item.key === 'alertas' && openAlertsCount > 0 && (
                        <span className="sidebar-link-badge">{openAlertsCount}</span>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            );
          })}
        </nav>

        <div className="sidebar-footer" title="PostgreSQL · Supabase · 14 tabelas">
          <span style={{ display: 'inline-flex', alignItems: 'center' }}>
            <span className="sidebar-footer-dot" />
            PostgreSQL · Supabase
          </span>
          <span className="mono">14 tabelas</span>
        </div>
      </aside>
    </>
  );
}
