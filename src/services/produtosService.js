import {
  createSupabaseCrudService,
  requireSupabase,
  translateSupabaseError,
} from './api';

/**
 * Tabela 07 — PRODUTOS (Supabase)
 */
const baseService = createSupabaseCrudService('produtos', 'id_produto');

const produtosService = {
  ...baseService,

  async alterarStatus(id, ativo) {
    const client = requireSupabase('alterar status do produto');
    const { data, error } = await client
      .from('produtos')
      .update({ ativo: Boolean(ativo) })
      .eq('id_produto', id)
      .select('*')
      .single();

    if (error) throw translateSupabaseError(error, 'produtos');
    return data;
  },
};

export default produtosService;
