import { createSupabaseCrudService } from './api';

/**
 * Tabela 09 — ITENS_PEDIDO (Supabase)
 */
const itensPedidoService = createSupabaseCrudService('itens_pedido', 'id_item');

export default itensPedidoService;
