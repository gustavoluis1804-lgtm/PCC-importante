import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import './TermsPage.css';

export default function TermsPage() {
  const navigate = useNavigate();
  const { user, acceptTerms, logout } = useAuth();
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState('');

  const handleAccept = () => {
    setError('');
    try {
      acceptTerms();
      navigate('/', { replace: true });
    } catch (acceptanceError) {
      setError(acceptanceError.message || 'Não foi possível registrar o aceite.');
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <main className="terms-page">
      <section className="terms-card" aria-labelledby="terms-title">
        <div className="terms-brand">
          <img className="terms-brand-logo" src="/prysmian-logo.png" alt="Prysmian" />
          <span><strong>Prysmian</strong> Control Tower</span>
        </div>

        <div className="terms-heading-icon"><FileText size={22} /></div>
        <p className="terms-eyebrow">Antes de continuar</p>
        <h1 id="terms-title">Termos de uso</h1>
        <p className="terms-intro">
          Olá, {user?.nome || 'usuário'}. Leia as orientações para usar o Prysmian Control Tower.
        </p>

        <div className="terms-content">
          <section>
            <h2>Uso autorizado</h2>
            <p>
              Utilize esta plataforma somente para atividades relacionadas às suas
              responsabilidades e de acordo com as permissões da sua conta.
            </p>
          </section>
          <section>
            <h2>Dados e confidencialidade</h2>
            <p>
              As informações operacionais exibidas podem ser internas. Proteja suas
              credenciais e não compartilhe dados com pessoas não autorizadas.
            </p>
          </section>
          <section>
            <h2>Responsabilidade</h2>
            <p>
              Mantenha os registros corretos e comunique ao administrador qualquer
              problema de acesso, segurança ou informação incorreta.
            </p>
          </section>
        </div>

        <label className="terms-accept">
          <input
            type="checkbox"
            checked={checked}
            onChange={(event) => setChecked(event.target.checked)}
          />
          <span>Li e aceito os termos de uso para acessar a plataforma.</span>
        </label>

        {error && <p className="terms-error" role="alert">{error}</p>}

        <div className="terms-actions">
          <button type="button" className="terms-logout" onClick={handleLogout}>
            <LogOut size={15} />
            Sair
          </button>
          <button
            type="button"
            className="terms-submit"
            disabled={!checked}
            onClick={handleAccept}
          >
            Aceitar e continuar
          </button>
        </div>
      </section>
    </main>
  );
}
