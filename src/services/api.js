import { createClient } from '@supabase/supabase-js';

/**
 * Cliente Supabase centralizado para o Industrial Control Tower (Squad FNCS).
 * Todo o backend (banco PostgreSQL, Data API, RPCs e triggers) roda diretamente no Supabase.
 */
export const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').trim();
export const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
export const API_BASE_URL = SUPABASE_URL || 'Supabase não configurado (.env)';

export const AUTH_TOKEN_KEY = 'ict_supabase_session';
export const AUTH_USER_KEY = 'ict_auth_user';

export const supabase = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;

export class ApiError extends Error {
  constructor(message, { status = 0, code = null, details = null, table = '' } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.table = table;
  }
}

export function getAuthToken() {
  try {
    return (
      localStorage.getItem(AUTH_TOKEN_KEY) ||
      sessionStorage.getItem(AUTH_TOKEN_KEY) ||
      ''
    );
  } catch {
    return '';
  }
}

export function setAuthToken(token, { persist = true } = {}) {
  try {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    sessionStorage.removeItem(AUTH_TOKEN_KEY);
    if (token) {
      if (persist) {
        localStorage.setItem(AUTH_TOKEN_KEY, token);
      } else {
        sessionStorage.setItem(AUTH_TOKEN_KEY, token);
      }
    }
  } catch {
    // Ignora falhas de armazenamento local
  }
}

export function requireSupabase(context = 'operação') {
  if (!supabase) {
    throw new ApiError(
      `Supabase não configurado para ${context}. Preencha VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no arquivo .env e reinicie o servidor.`,
      { code: 'SUPABASE_NOT_CONFIGURED' }
    );
  }
  return supabase;
}

export function translateSupabaseError(error, tableName = '') {
  if (!error) return null;
  if (error instanceof ApiError) return error;

  const code = error.code || '';
  const msg = String(error.message || '');

  if (code === '23503') {
    return new ApiError(
      'Operação bloqueada por integridade referencial no PostgreSQL: existem registros vinculados em outra tabela.',
      { status: 409, code, details: error.details, table: tableName }
    );
  }

  if (code === '23505') {
    return new ApiError(
      'Registro duplicado: já existe um cadastro utilizando este valor único.',
      { status: 409, code, details: error.details, table: tableName }
    );
  }

  if (code === '23514' || code === 'P0001') {
    return new ApiError(msg || 'Regra de validação do PostgreSQL não atendida.', {
      status: 400,
      code,
      details: error.details,
      table: tableName,
    });
  }

  if (code === '42P01' || msg.includes('Could not find the table')) {
    return new ApiError(
      `Tabela "${tableName}" não encontrada no Supabase. Execute o script supabase/schema.sql no SQL Editor.`,
      { status: 404, code, details: error.details, table: tableName }
    );
  }

  if (code === 'PGRST202' || code === '42883') {
    return new ApiError(
      'Função RPC não encontrada no Supabase. Execute o script supabase/schema.sql completo no SQL Editor.',
      { status: 404, code, details: error.details, table: tableName }
    );
  }

  if (code === '42501') {
    return new ApiError(
      `Permissão negada (GRANT/RLS) ao acessar "${tableName}" (${msg}). Execute o script supabase/fix_permissoes.sql no SQL Editor do Supabase.`,
      { status: 403, code, details: error.details, table: tableName }
    );
  }

  if (msg.toLowerCase().includes('failed to fetch')) {
    return new ApiError(
      'Não foi possível conectar ao Supabase. Verifique sua conexão com a internet e a URL em VITE_SUPABASE_URL.',
      { status: 0, code: 'NETWORK_ERROR', table: tableName }
    );
  }

  return new ApiError(msg || `Erro ao acessar a tabela "${tableName}" no Supabase.`, {
    status: error.status || 400,
    code,
    details: error.details,
    table: tableName,
  });
}

/**
 * Fábrica padrão de operações CRUD diretas no Supabase para as 14 tabelas.
 */
export function createSupabaseCrudService(
  tableName,
  primaryKey,
  { selectColumns = '*', orderBy = primaryKey, ascending = true, transformItem } = {}
) {
  const applyTransform = (item) => (transformItem ? transformItem(item) : item);

  return {
    tableName,
    primaryKey,

    async listar() {
      const client = requireSupabase(`listar ${tableName}`);
      const { data, error } = await client
        .from(tableName)
        .select(selectColumns)
        .order(orderBy, { ascending });

      if (error) throw translateSupabaseError(error, tableName);
      return (data || []).map(applyTransform);
    },

    async buscarPorId(id) {
      const client = requireSupabase(`consultar ${tableName}`);
      const { data, error } = await client
        .from(tableName)
        .select(selectColumns)
        .eq(primaryKey, id)
        .single();

      if (error) throw translateSupabaseError(error, tableName);
      return applyTransform(data);
    },

    async criar(dados) {
      const client = requireSupabase(`cadastrar em ${tableName}`);
      const { data, error } = await client
        .from(tableName)
        .insert(dados)
        .select(selectColumns)
        .single();

      if (error) throw translateSupabaseError(error, tableName);
      return applyTransform(data);
    },

    async atualizar(id, dados) {
      const client = requireSupabase(`atualizar ${tableName}`);
      const { data, error } = await client
        .from(tableName)
        .update(dados)
        .eq(primaryKey, id)
        .select(selectColumns)
        .single();

      if (error) throw translateSupabaseError(error, tableName);
      return applyTransform(data);
    },

    async remover(id) {
      const client = requireSupabase(`excluir de ${tableName}`);
      const { error } = await client.from(tableName).delete().eq(primaryKey, id);
      if (error) throw translateSupabaseError(error, tableName);
      return { deleted: true, id };
    },
  };
}
