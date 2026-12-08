import { requireSupabase, translateSupabaseError } from './api';

const SAFE_USER_COLUMNS =
  'id_usuario, nome, email, cargo, id_departamento, data_criacao';

function sanitizeUsuario(usuario) {
  if (!usuario || typeof usuario !== 'object') return usuario;
  if ('senha_hash' in usuario) {
    const { senha_hash: _omitted, ...safeUsuario } = usuario;
    return safeUsuario;
  }
  return usuario;
}

/**
 * Tabela 02 — USUARIOS (Supabase)
 * Leitura sempre restrita às colunas seguras; criação e atualização utilizam
 * funções RPC com `pgcrypto` no PostgreSQL para gerar `senha_hash` sem expor o hash.
 */
const usuariosService = {
  tableName: 'usuarios',
  primaryKey: 'id_usuario',

  async listar() {
    const client = requireSupabase('listar usuários');
    const { data, error } = await client
      .from('usuarios')
      .select(SAFE_USER_COLUMNS)
      .order('id_usuario', { ascending: true });

    if (error) throw translateSupabaseError(error, 'usuarios');
    return (data || []).map(sanitizeUsuario);
  },

  async buscarPorId(id) {
    const client = requireSupabase('consultar usuário');
    const { data, error } = await client
      .from('usuarios')
      .select(SAFE_USER_COLUMNS)
      .eq('id_usuario', id)
      .single();

    if (error) throw translateSupabaseError(error, 'usuarios');
    return sanitizeUsuario(data);
  },

  async criar(dados) {
    const client = requireSupabase('cadastrar usuário');
    const { data, error } = await client.rpc('rpc_criar_usuario', {
      p_nome: dados.nome,
      p_email: dados.email,
      p_senha: dados.senha,
      p_cargo: dados.cargo ?? null,
      p_id_departamento: Number(dados.id_departamento),
    });

    if (error) throw translateSupabaseError(error, 'usuarios');
    const row = Array.isArray(data) ? data[0] : data;
    return sanitizeUsuario(row);
  },

  async atualizar(id, dados) {
    const client = requireSupabase('atualizar usuário');
    const { data, error } = await client.rpc('rpc_atualizar_usuario', {
      p_id_usuario: Number(id),
      p_nome: dados.nome,
      p_email: dados.email,
      p_senha: dados.senha || null,
      p_cargo: dados.cargo ?? null,
      p_id_departamento: Number(dados.id_departamento),
    });

    if (error) throw translateSupabaseError(error, 'usuarios');
    const row = Array.isArray(data) ? data[0] : data;
    return sanitizeUsuario(row);
  },

  async remover(id) {
    const client = requireSupabase('excluir usuário');
    const { error } = await client.from('usuarios').delete().eq('id_usuario', id);
    if (error) throw translateSupabaseError(error, 'usuarios');
    return { deleted: true, id };
  },
};

export default usuariosService;
