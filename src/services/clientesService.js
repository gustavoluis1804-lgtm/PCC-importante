import { createSupabaseCrudService } from './api';

/**
 * Tabela 06 — CLIENTES (Supabase)
 */
const clientesService = createSupabaseCrudService('clientes', 'id_cliente');

export default clientesService;
