import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Building2,
  ChevronDown,
  Lock,
  Mail,
  Moon,
  Sun,
  UserRound,
} from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import departamentosService from '../../services/departamentosService';
import usuariosService from '../../services/usuariosService';
import { isSupabaseConfigured } from '../../services/api';
import './CadastroPage.css';

export default function CadastroPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [departamentos, setDepartamentos] = useState([]);
  const [loadingDepartments, setLoadingDepartments] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [theme, setTheme] = useState(
    () => document.documentElement.dataset.theme || 'light'
  );
  const [form, setForm] = useState({
    nome: '',
    email: '',
    id_departamento: '',
    senha: '',
    confirmarSenha: '',
  });

  useEffect(() => {
    let active = true;
    departamentosService
      .listar()
      .then((rows) => {
        if (active) setDepartamentos(rows);
      })
      .catch((loadError) => {
        if (active) {
          setError(loadError.message || 'Não foi possível carregar os departamentos.');
        }
      })
      .finally(() => {
        if (active) setLoadingDepartments(false);
      });

    return () => {
      active = false;
    };
  }, []);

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

  const updateField = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (form.senha.length < 8) {
      setError('A senha deve ter pelo menos 8 caracteres.');
      return;
    }
    if (form.senha !== form.confirmarSenha) {
      setError('As senhas não coincidem.');
      return;
    }
    if (!form.id_departamento) {
      setError('Selecione seu departamento.');
      return;
    }

    setSubmitting(true);
    try {
      await usuariosService.criar({
        nome: form.nome.trim(),
        email: form.email.trim(),
        senha: form.senha,
        cargo: 'Operador',
        id_departamento: form.id_departamento,
      });
      showToast({
        type: 'success',
        title: 'Cadastro concluído',
        message: 'Agora você pode entrar com seu e-mail e senha.',
      });
      navigate('/login', { replace: true });
    } catch (registrationError) {
      setError(registrationError.message || 'Não foi possível concluir o cadastro.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-page login-page--auth cadastro-page">
      <main className="login-center-stage">
        <div className="login-card cadastro-card">
          <aside className="login-card-visual cadastro-visual" aria-label="Prysmian Control Tower">
            <div className="login-visual-brand">
              <span>PRYSMIAN</span>
              <span className="login-visual-brand-divider" />
              <span>CONTROL TOWER</span>
            </div>
          </aside>

          <section className="login-card-form" aria-labelledby="cadastro-title">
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
                aria-label={theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'}
                title={theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'}
              >
                {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              </button>
            </header>

            <div className="login-form-main">
              <div className="login-eyebrow">
                <span className="login-eyebrow-dot" />
                <span>Solicitação de cadastro</span>
              </div>
              <h1 className="login-heading" id="cadastro-title">
                Solicitar acesso<span className="login-heading-dot">.</span>
              </h1>
              <p className="login-subtitle">
                Preencha seus dados para criar uma conta na plataforma.
              </p>

              <form className="login-form" onSubmit={handleSubmit}>
                {!isSupabaseConfigured && (
                  <div className="alert-banner warning" style={{ marginBottom: 0 }}>
                    <AlertCircle size={16} />
                    <span>Configure as variáveis do Supabase no arquivo .env.</span>
                  </div>
                )}

                {error && (
                  <div className="alert-banner error" role="alert" style={{ marginBottom: 0 }}>
                    <AlertCircle size={16} />
                    <span>{error}</span>
                  </div>
                )}

                <div className="login-field">
                  <label className="login-label" htmlFor="cadastro-nome">Nome completo</label>
                  <div className="login-input-wrap">
                    <UserRound size={15} className="login-input-icon" />
                    <input
                      id="cadastro-nome"
                      className="login-input"
                      type="text"
                      value={form.nome}
                      onChange={updateField('nome')}
                      placeholder="Seu nome"
                      autoComplete="name"
                      maxLength={150}
                      required
                    />
                  </div>
                </div>

                <div className="login-field">
                  <label className="login-label" htmlFor="cadastro-email">E-mail</label>
                  <div className="login-input-wrap">
                    <Mail size={15} className="login-input-icon" />
                    <input
                      id="cadastro-email"
                      className="login-input"
                      type="email"
                      value={form.email}
                      onChange={updateField('email')}
                      placeholder="voce@empresa.com"
                      autoComplete="email"
                      maxLength={150}
                      required
                    />
                  </div>
                </div>

                <div className="login-field">
                  <label className="login-label" htmlFor="cadastro-departamento">
                    Departamento
                  </label>
                  <div className="login-input-wrap">
                    <Building2 size={15} className="login-input-icon" />
                    <select
                      id="cadastro-departamento"
                      className="login-input cadastro-select"
                      value={form.id_departamento}
                      onChange={updateField('id_departamento')}
                      disabled={loadingDepartments || departamentos.length === 0}
                      required
                    >
                      <option value="">
                        {loadingDepartments ? 'Carregando...' : 'Selecione seu departamento'}
                      </option>
                      {departamentos.map((department) => (
                        <option
                          key={department.id_departamento}
                          value={department.id_departamento}
                        >
                          {department.nome}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      size={15}
                      className="cadastro-select-chevron"
                      aria-hidden="true"
                    />
                  </div>
                </div>

                <div className="login-field">
                  <label className="login-label" htmlFor="cadastro-senha">Senha</label>
                  <div className="login-input-wrap">
                    <Lock size={15} className="login-input-icon" />
                    <input
                      id="cadastro-senha"
                      className="login-input"
                      type="password"
                      value={form.senha}
                      onChange={updateField('senha')}
                      placeholder="Mínimo de 8 caracteres"
                      autoComplete="new-password"
                      minLength={8}
                      required
                    />
                  </div>
                </div>

                <div className="login-field">
                  <label className="login-label" htmlFor="cadastro-confirmar-senha">
                    Confirmar senha
                  </label>
                  <div className="login-input-wrap">
                    <Lock size={15} className="login-input-icon" />
                    <input
                      id="cadastro-confirmar-senha"
                      className="login-input"
                      type="password"
                      value={form.confirmarSenha}
                      onChange={updateField('confirmarSenha')}
                      placeholder="Digite a senha novamente"
                      autoComplete="new-password"
                      minLength={8}
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="login-submit-btn"
                  disabled={
                    submitting ||
                    loadingDepartments ||
                    !departamentos.length ||
                    !isSupabaseConfigured
                  }
                >
                  <span>{submitting ? 'Criando conta...' : 'Criar minha conta'}</span>
                </button>
              </form>

              <p className="cadastro-login-link">
                Já tem conta? <Link to="/login">Entrar</Link>
              </p>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
