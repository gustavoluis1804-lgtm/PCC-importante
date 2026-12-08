import {
  createSupabaseCrudService,
  requireSupabase,
  translateSupabaseError,
} from './api';

/**
 * Tabela 03 — MATERIAIS (Supabase)
 */
const baseService = createSupabaseCrudService('materiais', 'id_material');

const materiaisService = {
  ...baseService,

  async alterarStatus(id, ativo) {
    const client = requireSupabase('alterar status do material');
    const { data, error } = await client
      .from('materiais')
      .update({ ativo: Boolean(ativo) })
      .eq('id_material', id)
      .select('*')
      .single();

    if (error) throw translateSupabaseError(error, 'materiais');
    return data;
  },
};

export default materiaisService;
