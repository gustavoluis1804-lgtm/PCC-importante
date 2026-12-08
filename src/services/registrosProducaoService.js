import { createSupabaseCrudService } from './api';

/**
 * Tabela 12 — REGISTROS_PRODUCAO (Supabase)
 */
const registrosProducaoService = createSupabaseCrudService(
  'registros_producao',
  'id_registro',
  { orderBy: 'id_registro', ascending: false }
);

export default registrosProducaoService;
