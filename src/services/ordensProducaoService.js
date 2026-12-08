import { createSupabaseCrudService } from './api';

/**
 * Tabela 11 — ORDENS_PRODUCAO (Supabase)
 */
const ordensProducaoService = createSupabaseCrudService(
  'ordens_producao',
  'id_ordem',
  { orderBy: 'id_ordem', ascending: false }
);

export default ordensProducaoService;
