import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Moon,
  Sun,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { isSupabaseConfigured } from '../../services/api';
import './LoginPage.css';

export default function LoginPage() {
  const navigate = useNavigate();
  const { login, authLoading } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [showForgotHint, setShowForgotHint] = useState(false);
  const [showHelpBox, setShowHelpBox] = useState(false);
  const [showIntro, setShowIntro] = useState(true);
  const [theme, setTheme] = useState(
    () => document.documentElement.dataset.theme || 'light'
  );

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
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const introTimer = window.setTimeout(
      () => setShowIntro(false),
      prefersReducedMotion ? 100 : 3600
    );

    return () => window.clearTimeout(introTimer);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !senha) {
      setError('Informe seu e-mail corporativo e senha para entrar.');
      return;
    }

    try {
      const res = await login({
        email: email.trim(),
        senha,
        remember: rememberMe,
      });
      setSenha('');
      showToast({
        type: 'success',
        title: 'Acesso liberado',
        message: `Bem-vindo(a), ${res?.usuario?.nome || 'Operador'}.`,
      });
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message || 'Não foi possível autenticar. Verifique seus dados.');
    }
  };

  return (
    <div className="login-page login-page--auth">
      {showIntro && (
        <div className="login-intro" aria-label="Prysmian Control Tower">
          <div className="login-intro-mark">
            <img src="/prysmian-logo.png" alt="" />
          </div>
          <div className="login-intro-name">
            <strong>Prysmian</strong>
            <span>Control Tower</span>
          </div>
        </div>
      )}
      <div className="login-ambient-orb-1" aria-hidden="true" />
      <div className="login-ambient-orb-2" aria-hidden="true" />

      {/* Centered Card */}
      <main className="login-center-stage">
        <div className="login-card">
          <aside className="login-card-visual" aria-label="Prysmian Control Tower">
            <video
              className="login-background-video"
              src="/prysmian-login-background.mp4"
              autoPlay
              muted
              loop
              playsInline
              aria-hidden="true"
            />
            <div className="login-visual-brand">
              <span>PRYSMIAN</span>
              <span className="login-visual-brand-divider" />
              <span>CONTROL TOWER</span>
            </div>
          </aside>

          <section className="login-card-form">
            <header className="login-topbar">
              <div className="login-brand">
                <div className="login-brand-icon">
                  <img src="/prysmian-logo.png" alt="" />
                </div>
                <div className="login-brand-text">
                  <strong>Prysmian</strong>
                  <span>Control Tower</span>
                </div>
              </div>
              <button
                type="button"
                className="login-theme-toggle"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro'}
                title={theme === 'dark' ? 'Modo claro' : 'Modo escuro'}
              >
                {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
              </button>
            </header>

            <div className="login-form-main">
              <div className="login-eyebrow">
                <span className="login-eyebrow-dot" />
                <span>Acesso corporativo</span>
              </div>

              <h1 className="login-heading">
                Bem-vindo<span className="login-heading-dot">.</span>
              </h1>

              <p className="login-subtitle">
                Acesse o Control Tower para acompanhar sua operação.
              </p>

            <form className="login-form" onSubmit={handleSubmit}>
            {!isSupabaseConfigured && (
              <div className="alert-banner warning" style={{ marginBottom: 0 }}>
                <AlertCircle size={16} style={{ flexShrink: 0 }} />
                <span>
                  Configure <code>VITE_SUPABASE_URL</code> e{' '}
                  <code>VITE_SUPABASE_ANON_KEY</code> no arquivo <code>.env</code>.
                </span>
              </div>
            )}

            {error && (
              <div className="alert-banner error" style={{ marginBottom: 0 }}>
                <AlertCircle size={16} style={{ flexShrink: 0 }} />
                <span>{error}</span>
              </div>
            )}

            <div className="login-field">
              <label className="login-label" htmlFor="page-login-email">
                E-mail corporativo
              </label>
              <div className="login-input-wrap">
                <Mail size={15} className="login-input-icon" />
                <input
                  id="page-login-email"
                  type="email"
                  className="login-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="voce@empresa.com"
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div className="login-field">
              <div className="login-field-header">
                <label className="login-label" htmlFor="page-login-senha">
                  Senha
                </label>
                <button
                  type="button"
                  className="login-forgot-btn"
                  onClick={() => setShowForgotHint((prev) => !prev)}
                >
                  Esqueceu?
                </button>
              </div>
              <div className="login-input-wrap">
                <Lock size={15} className="login-input-icon" />
                <input
                  id="page-login-senha"
                  type={showPassword ? 'text' : 'password'}
                  className="login-input"
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  placeholder="Digite sua senha"
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="login-eye-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ocultar senha' : 'Visualizar senha'}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            {showForgotHint && (
              <div className="login-helper-box">
                Solicite a redefinição de senha ao administrador do sistema no módulo{' '}
                <strong>Usuários</strong>. Para contas criadas pelo script inicial{' '}
                <code>seed.sql</code>, a senha padrão é <strong>Senha@123</strong>.
              </div>
            )}

            <label className="login-remember-row">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
              />
              <span>Manter conectado</span>
            </label>

            <button
              type="submit"
              className="login-submit-btn"
              disabled={authLoading}
            >
              <span>{authLoading ? 'Autenticando...' : 'Entrar na plataforma'}</span>
              <span className="login-submit-arrow">
                <ArrowRight size={12} />
              </span>
            </button>
            </form>

            <p className="cadastro-login-link">
              Não tem acesso? <Link to="/cadastro">Solicite seu cadastro</Link>
            </p>
            </div>

            <p className="login-form-security-note">
              Acesso restrito a profissionais autorizados.
            </p>
          </section>

        </div>
      </main>

      {/* Footer */}
      <footer className="login-footer">
        <span>© 2026 Prysmian</span>
        <span className="login-footer-status">
          <span className="login-eyebrow-dot" />
          <span>Operação em sintonia</span>
        </span>
        <button
          type="button"
          className="login-footer-help-btn"
          onClick={() => setShowHelpBox((prev) => !prev)}
        >
          Precisa de ajuda?
        </button>
      </footer>
    </div>
  );
}
