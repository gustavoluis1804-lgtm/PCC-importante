import {
  ApiError,
  AUTH_USER_KEY,
  requireSupabase,
  setAuthToken,
  translateSupabaseError,
} from './api';
import usuariosService from './usuariosService';

/**
 * Serviço de autenticação 100% via Supabase RPC (`rpc_autenticar_usuario`),
 * validando a senha diretamente contra `usuarios.senha_hash` no PostgreSQL sem expor o hash.
 */
const authService = {
  async login({ email, senha }) {
    const client = requireSupabase('autenticar usuário');
    const { data, error } = await client.rpc('rpc_autenticar_usuario', {
      p_email: email,
      p_senha: senha,
    });

    if (error) {
      throw translateSupabaseError(error, 'usuarios');
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row || !row.id_usuario) {
      throw new ApiError('E-mail ou senha inválidos.', { status: 401 });
    }

    const { senha_hash: _omitted, ...safeUser } = row;
    const token = `supabase-uid-${safeUser.id_usuario}`;
    setAuthToken(token);
    return { token, usuario: safeUser };
  },

  async me() {
    try {
      const raw =
        localStorage.getItem(AUTH_USER_KEY) || sessionStorage.getItem(AUTH_USER_KEY);
      if (!raw) return null;
      const stored = JSON.parse(raw);
      if (!stored?.id_usuario) return null;
      return await usuariosService.buscarPorId(stored.id_usuario);
    } catch {
      return null;
    }
  },

  async logout() {
    setAuthToken('');
  },
};

export default authService;
