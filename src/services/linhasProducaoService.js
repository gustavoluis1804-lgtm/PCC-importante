import { createSupabaseCrudService } from './api';

/**
 * Tabela 10 — LINHAS_PRODUCAO (Supabase)
 */
const linhasProducaoService = createSupabaseCrudService(
  'linhas_producao',
  'id_linha'
);

export default linhasProducaoService;
