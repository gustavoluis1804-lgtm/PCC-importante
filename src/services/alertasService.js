import { createSupabaseCrudService } from './api';

/**
 * Tabela 14 — ALERTAS (Supabase)
 */
const alertasService = createSupabaseCrudService('alertas', 'id_alerta', {
  orderBy: 'id_alerta',
  ascending: false,
});

export default alertasService;
