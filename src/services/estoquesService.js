import { createSupabaseCrudService } from './api';

/**
 * Tabela 04 — ESTOQUES (Supabase)
 */
const estoquesService = createSupabaseCrudService('estoques', 'id_estoque');

export default estoquesService;
