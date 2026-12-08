import { createSupabaseCrudService } from './api';

/**
 * Tabela 13 — ENTREGAS (Supabase)
 */
const entregasService = createSupabaseCrudService('entregas', 'id_entrega', {
  orderBy: 'id_entrega',
  ascending: false,
});

export default entregasService;
