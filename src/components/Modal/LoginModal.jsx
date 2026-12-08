import { useState } from 'react';
import { Lock, AlertCircle } from 'lucide-react';
import Modal from './Modal';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { API_BASE_URL, isSupabaseConfigured } from '../../services/api';

export default function LoginModal() {
  const { loginModalOpen, closeLoginModal, login, authLoading } = useAuth();
  const { showToast } = useToast();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !senha) {
      setError('Informe e-mail e senha para autenticar.');
      return;
    }

    try {
      await login({ email: email.trim(), senha });
      setSenha('');
      showToast({
        type: 'success',
        title: 'Sessão iniciada',
        message: 'Usuário autenticado com sucesso no Prysmian Control Tower.',
      });
    } catch (err) {
      setError(err.message || 'Falha ao autenticar usuário.');
    }
  };

  return (
    <Modal
      open={loginModalOpen}
      onClose={closeLoginModal}
      size="sm"
      title="Autenticação do Sistema"
      subtitle={
        isSupabaseConfigured
          ? `Supabase: ${API_BASE_URL}`
          : 'Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no .env'
      }
      footer={
        <>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={closeLoginModal}
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="ict-login-form"
            className="btn btn-primary"
            disabled={authLoading}
          >
            <Lock size={14} />
            {authLoading ? 'Autenticando...' : 'Entrar'}
          </button>
        </>
      }
    >
      <form id="ict-login-form" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {error && (
          <div className="alert-banner error" style={{ marginBottom: 0 }}>
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{error}</span>
          </div>
        )}

        <div className="form-field">
          <label className="form-label" htmlFor="login-email">
            E-mail Corporativo <span className="required-mark">*</span>
          </label>
          <input
            id="login-email"
            type="email"
            className="form-input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="usuario@empresa.com.br"
            autoComplete="email"
            required
          />
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="login-password">
            Senha <span className="required-mark">*</span>
          </label>
          <input
            id="login-password"
            type="password"
            className="form-input"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            placeholder="Digite sua senha"
            autoComplete="current-password"
            required
          />
          <span className="form-help">
            A validação é executada no PostgreSQL (Supabase) via função RPC segura contra{' '}
            <code>senha_hash</code>.
          </span>
        </div>
      </form>
    </Modal>
  );
}
