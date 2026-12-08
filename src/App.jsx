import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ControlTowerProvider } from './context/ControlTowerContext';
import { ToastProvider } from './context/ToastContext';
import Sidebar from './components/Sidebar/Sidebar';
import Header from './components/Header/Header';
import LoginModal from './components/Modal/LoginModal';

import LoginPage from './pages/Login/LoginPage';
import CadastroPage from './pages/Cadastro/CadastroPage';
import TermsPage from './pages/Terms/TermsPage';
import DashboardPage from './pages/Dashboard/DashboardPage';
import CentralDadosPage from './pages/CentralDados/CentralDadosPage';
import DepartamentosPage from './pages/Departamentos/DepartamentosPage';
import UsuariosPage from './pages/Usuarios/UsuariosPage';
import MateriaisPage from './pages/Materiais/MateriaisPage';
import EstoquesPage from './pages/Estoques/EstoquesPage';
import MovimentacoesPage from './pages/Movimentacoes/MovimentacoesPage';
import ClientesPage from './pages/Clientes/ClientesPage';
import ProdutosPage from './pages/Produtos/ProdutosPage';
import PedidosPage from './pages/Pedidos/PedidosPage';
import ItensPedidoPage from './pages/ItensPedido/ItensPedidoPage';
import LinhasProducaoPage from './pages/LinhasProducao/LinhasProducaoPage';
import OrdensProducaoPage from './pages/OrdensProducao/OrdensProducaoPage';
import RegistrosProducaoPage from './pages/RegistrosProducao/RegistrosProducaoPage';
import EntregasPage from './pages/Entregas/EntregasPage';
import AlertasPage from './pages/Alertas/AlertasPage';

function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { isAuthenticated, hasAcceptedTerms } = useAuth();

  useEffect(() => {
    if (!sidebarOpen) return;
    const desktop = window.matchMedia('(min-width: 1025px)');
    const close = () => setSidebarOpen(false);
    const onKey = (event) => { if (event.key === 'Escape') close(); };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.querySelector('.sidebar-close-btn')?.focus();
    desktop.addEventListener('change', close);
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      desktop.removeEventListener('change', close);
      window.removeEventListener('keydown', onKey);
      document.querySelector('.header-menu-btn')?.focus({ preventScroll: true });
    };
  }, [sidebarOpen]);

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  if (!hasAcceptedTerms()) {
    return <Navigate to="/termos" replace />;
  }

  return (
    <div className="app-shell">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="app-main-wrapper" inert={sidebarOpen}>
        <Header sidebarOpen={sidebarOpen} onOpenSidebar={() => setSidebarOpen(true)} />
        <main className="app-content">
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/central-dados" element={<CentralDadosPage />} />
            <Route path="/departamentos" element={<DepartamentosPage />} />
            <Route path="/usuarios" element={<UsuariosPage />} />
            <Route path="/materiais" element={<MateriaisPage />} />
            <Route path="/estoques" element={<EstoquesPage />} />
            <Route path="/movimentacoes-estoque" element={<MovimentacoesPage />} />
            <Route path="/clientes" element={<ClientesPage />} />
            <Route path="/produtos" element={<ProdutosPage />} />
            <Route path="/pedidos" element={<PedidosPage />} />
            <Route path="/itens-pedido" element={<ItensPedidoPage />} />
            <Route path="/linhas-producao" element={<LinhasProducaoPage />} />
            <Route path="/ordens-producao" element={<OrdensProducaoPage />} />
            <Route path="/registros-producao" element={<RegistrosProducaoPage />} />
            <Route path="/entregas" element={<EntregasPage />} />
            <Route path="/alertas" element={<AlertasPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>

      <LoginModal />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <ControlTowerProvider>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/cadastro" element={<CadastroPage />} />
              <Route path="/termos" element={<TermsRoute />} />
              <Route path="/*" element={<AppLayout />} />
            </Routes>
          </ControlTowerProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

function TermsRoute() {
  const { isAuthenticated, hasAcceptedTerms } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (hasAcceptedTerms()) return <Navigate to="/" replace />;
  return <TermsPage />;
}
