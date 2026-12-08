import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronDown,
  LogIn,
  LogOut,
  Menu,
  Search,
  Server,
  Moon,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useControlTower } from '../../context/ControlTowerContext';
import { MODULES_CONFIG } from '../../config/modulesConfig';
import { API_BASE_URL } from '../../services/api';
import { formatDateTime, normalizeText } from '../../utils/formatters';
import StatusBadge from '../StatusBadge/StatusBadge';
import './Header.css';

export default function Header({ onOpenSidebar, sidebarOpen }) {
  const navigate = useNavigate();
  const { user, isAuthenticated, openLoginModal, logout } = useAuth();
  const { tables, errorsByTable, loadedTables } = useControlTower();

  const [globalQuery, setGlobalQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [theme, setTheme] = useState(
    () => document.documentElement.dataset.theme || 'light'
  );

  const searchRef = useRef(null);
  const searchInputRef = useRef(null);
  const notifRef = useRef(null);
  const profileRef = useRef(null);

  useEffect(() => {
    const syncTheme = () => {
      setTheme(document.documentElement.dataset.theme || 'light');
    };
    window.addEventListener('storage', syncTheme);
    window.addEventListener('prysmian-theme-change', syncTheme);
    return () => {
      window.removeEventListener('storage', syncTheme);
      window.removeEventListener('prysmian-theme-change', syncTheme);
    };
  }, []);

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = nextTheme;
    document.documentElement.style.colorScheme = nextTheme;
    localStorage.setItem('prysmian-theme', nextTheme);
    window.dispatchEvent(new CustomEvent('prysmian-theme-change'));
    setTheme(nextTheme);
  };

  useEffect(() => {
    const handleKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchInputRef.current?.focus();
        setSearchFocused(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const hasLoadedAny = Object.values(loadedTables || {}).some(Boolean);
  const hasAnyError = Object.values(errorsByTable || {}).some(Boolean);
  const apiStatusClass = hasLoadedAny ? 'online' : hasAnyError ? 'offline' : '';
  const apiStatusLabel = hasLoadedAny
    ? 'Supabase Conectado'
    : hasAnyError
    ? 'Supabase Desconectado'
    : 'Sincronizando...';

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setSearchFocused(false);
      }
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const userDepartmentName = useMemo(() => {
    if (!user) return 'Não autenticado';
    if (user.departamento_nome) return user.departamento_nome;
    if (user.departamento?.nome) return user.departamento.nome;
    const found = (tables.departamentos || []).find(
      (d) => Number(d.id_departamento) === Number(user.id_departamento)
    );
    return found?.nome || (user.id_departamento ? `Depto #${user.id_departamento}` : 'Sem departamento');
  }, [user, tables.departamentos]);

  const activeAlerts = useMemo(() => {
    return (tables.alertas || []).filter((a) => {
      const s = normalizeText(a.status);
      return !s.includes('resolvid') && !s.includes('fechad') && !s.includes('conclu');
    });
  }, [tables.alertas]);

  const searchResults = useMemo(() => {
    const q = normalizeText(globalQuery);
    if (!q) return { modules: [], records: [] };

    const modules = MODULES_CONFIG.filter(
      (m) =>
        normalizeText(m.label).includes(q) ||
        normalizeText(m.description).includes(q) ||
        normalizeText(m.tableName || '').includes(q)
    ).slice(0, 5);

    const searchableTables = [
      { key: 'materiais', route: '/materiais', label: 'Material', title: (r) => r.nome, id: (r) => r.id_material },
      { key: 'produtos', route: '/produtos', label: 'Produto', title: (r) => r.nome, id: (r) => r.id_produto },
      { key: 'clientes', route: '/clientes', label: 'Cliente', title: (r) => r.nome, id: (r) => r.id_cliente },
      { key: 'pedidos', route: '/pedidos', label: 'Pedido', title: (r) => `Pedido #${r.id_pedido} (${r.status || ''})`, id: (r) => r.id_pedido },
      { key: 'linhas_producao', route: '/linhas-producao', label: 'Linha', title: (r) => r.nome, id: (r) => r.id_linha },
      { key: 'alertas', route: '/alertas', label: 'Alerta', title: (r) => r.descricao || r.tipo, id: (r) => r.id_alerta },
    ];

    const records = [];
    for (const cfg of searchableTables) {
      const rows = tables[cfg.key] || [];
      for (const row of rows) {
        const text = normalizeText(JSON.stringify(row));
        if (text.includes(q)) {
          records.push({
            key: `${cfg.key}-${cfg.id(row)}`,
            moduleLabel: cfg.label,
            title: cfg.title(row),
            route: cfg.route,
          });
          if (records.length >= 6) break;
        }
      }
      if (records.length >= 6) break;
    }

    return { modules, records };
  }, [globalQuery, tables]);

  const handleGlobalSearchSubmit = (e) => {
    e.preventDefault();
    if (!globalQuery.trim()) return;
    setSearchFocused(false);
    navigate(`/central-dados?q=${encodeURIComponent(globalQuery.trim())}`);
  };

  const initials = user?.nome
    ? user.nome
        .split(' ')
        .slice(0, 2)
        .map((p) => p[0])
        .join('')
        .toUpperCase()
    : 'IC';

  return (
    <header className="app-header">
      <div className="header-left">
        <button
          type="button"
          className="header-menu-btn"
          onClick={onOpenSidebar}
          aria-label="Abrir menu lateral"
          aria-expanded={sidebarOpen}
          aria-controls="sidebar-nav"
        >
          <Menu size={20} />
        </button>
        <div className="header-brand">
          <img className="header-brand-logo" src="/prysmian-logo.png" alt="Prysmian" />
          <div className="header-title-wrap">
            <span className="header-app-name">Prysmian Control Tower</span>
            <span className="header-app-subtitle">Gestão Operacional Integrada</span>
          </div>
        </div>
      </div>

      <div className="header-search-wrap" ref={searchRef}>
        <form onSubmit={handleGlobalSearchSubmit} className="header-search-input-box">
          <Search size={15} className="header-search-icon" />
          <input
            ref={searchInputRef}
            type="search"
            className="header-search-input"
            placeholder="Pesquisa global em módulos e registros..."
            value={globalQuery}
            onChange={(e) => {
              setGlobalQuery(e.target.value);
              setSearchFocused(true);
            }}
            onFocus={() => setSearchFocused(true)}
            aria-label="Pesquisa global"
          />
          {!globalQuery && <span className="header-search-kbd">Ctrl K</span>}
        </form>

        {searchFocused && globalQuery.trim() && (
          <div className="header-dropdown header-search-dropdown">
            {searchResults.modules.length === 0 && searchResults.records.length === 0 ? (
              <div style={{ padding: '12px 14px', fontSize: 12.5, color: 'var(--text-muted)' }}>
                Nenhum módulo ou registro em cache correspondente a "{globalQuery}". Pressione Enter para buscar na Central de Dados.
              </div>
            ) : (
              <>
                {searchResults.modules.length > 0 && (
                  <>
                    <div className="header-dropdown-section">Módulos do Sistema</div>
                    {searchResults.modules.map((m) => (
                      <button
                        key={m.key}
                        type="button"
                        className="header-dropdown-item"
                        onClick={() => {
                          setSearchFocused(false);
                          navigate(m.route);
                        }}
                      >
                        <span style={{ fontWeight: 600 }}>{m.label}</span>
                        <span className="mono text-muted" style={{ fontSize: 11 }}>
                          {m.tableName || 'Painel'}
                        </span>
                      </button>
                    ))}
                  </>
                )}

                {searchResults.records.length > 0 && (
                  <>
                    <div className="header-dropdown-section">Registros Encontrados</div>
                    {searchResults.records.map((rec) => (
                      <button
                        key={rec.key}
                        type="button"
                        className="header-dropdown-item"
                        onClick={() => {
                          setSearchFocused(false);
                          navigate(rec.route);
                        }}
                      >
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {rec.title}
                        </span>
                        <StatusBadge value={rec.moduleLabel} variant="info" />
                      </button>
                    ))}
                  </>
                )}
              </>
            )}
          </div>
        )}
      </div>

      <div className="header-right">
        <button
          type="button"
          className="header-theme-toggle"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro'}
          title={theme === 'dark' ? 'Modo claro' : 'Modo escuro'}
        >
          {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
        </button>
        <div
          className={`header-api-pill ${apiStatusClass}`}
          title={`Backend REST: ${API_BASE_URL}`}
        >
          <span className="header-api-dot" />
          <span>{apiStatusLabel}</span>
        </div>

        <div className="header-action-menu" ref={notifRef}>
          <button
            type="button"
            className="header-icon-btn"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label="Notificações de alertas"
            title="Notificações"
          >
            <Bell size={18} />
            {activeAlerts.length > 0 && (
              <span className="header-notif-dot">
                {activeAlerts.length > 99 ? '99+' : activeAlerts.length}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="header-dropdown header-notif-dropdown">
              <div className="header-dropdown-section" style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Alertas Operacionais</span>
                <span className="mono">{activeAlerts.length} abertos</span>
              </div>
              {errorsByTable.alertas ? (
                <div style={{ padding: 12, fontSize: 12.5, color: 'var(--danger)' }}>
                  Não foi possível consultar alertas no backend ({errorsByTable.alertas}).
                </div>
              ) : activeAlerts.length === 0 ? (
                <div style={{ padding: 14, fontSize: 12.5, color: 'var(--text-muted)' }}>
                  Nenhum alerta pendente no banco de dados.
                </div>
              ) : (
                <div style={{ maxHeight: 280, overflowY: 'auto' }}>
                  {activeAlerts.slice(0, 6).map((alerta) => (
                    <button
                      key={alerta.id_alerta}
                      type="button"
                      className="header-dropdown-item"
                      style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}
                      onClick={() => {
                        setNotifOpen(false);
                        navigate('/alertas');
                      }}
                    >
                      <div style={{ display: 'flex', width: '100%', justifyContent: 'space-between', gap: 6 }}>
                        <strong style={{ fontSize: 12.5 }}>{alerta.tipo}</strong>
                        <StatusBadge value={alerta.nivel_criticidade} />
                      </div>
                      <span style={{ fontSize: 12, color: 'var(--text-secondary)', textAlign: 'left' }}>
                        {alerta.descricao}
                      </span>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {formatDateTime(alerta.data_criacao)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
              <button
                type="button"
                className="header-dropdown-item"
                style={{ justifyContent: 'center', fontWeight: 600, color: 'var(--primary)' }}
                onClick={() => {
                  setNotifOpen(false);
                  navigate('/alertas');
                }}
              >
                Abrir Central de Alertas
              </button>
            </div>
          )}
        </div>

        <div className="header-action-menu" ref={profileRef}>
          <button
            type="button"
            className="header-profile-btn"
            onClick={() => setProfileOpen((prev) => !prev)}
            aria-label="Menu de perfil"
          >
            <div className="header-avatar">{initials}</div>
            <div className="header-user-meta">
              <span className="header-user-name">
                {user?.nome || 'Visitante (Não autenticado)'}
              </span>
              <span className="header-user-dept">
                {user?.cargo ? `${user.cargo} · ` : ''}
                {userDepartmentName}
              </span>
            </div>
            <ChevronDown size={15} color="var(--text-muted)" />
          </button>

          {profileOpen && (
            <div className="header-dropdown header-profile-dropdown">
              <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border-color)' }}>
                <div style={{ fontWeight: 600, fontSize: 13 }}>
                  {user?.nome || 'Sessão não autenticada'}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {user?.email || 'Faça login via Supabase RPC'}
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 4 }}>
                  Departamento: <strong>{userDepartmentName}</strong>
                </div>
              </div>

              <div
                style={{
                  padding: '8px 14px',
                  borderBottom: '1px solid var(--border-color)',
                  fontSize: 11.5,
                  color: 'var(--text-muted)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Server size={13} />
                <span className="mono" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {API_BASE_URL}
                </span>
              </div>

              {isAuthenticated ? (
                <>
                  <button
                    type="button"
                    className="header-dropdown-item"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate('/usuarios');
                    }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <UserIcon size={15} /> Gerenciar Usuários
                    </span>
                  </button>
                  <button
                    type="button"
                    className="header-dropdown-item"
                    style={{ color: 'var(--danger)' }}
                    onClick={async () => {
                      setProfileOpen(false);
                      await logout();
                      navigate('/login');
                    }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <LogOut size={15} /> Encerrar Sessão
                    </span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="header-dropdown-item"
                  style={{ color: 'var(--primary)', fontWeight: 600 }}
                  onClick={() => {
                    setProfileOpen(false);
                    navigate('/login');
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <LogIn size={15} /> Autenticar Usuário
                  </span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
