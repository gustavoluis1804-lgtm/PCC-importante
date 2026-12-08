import { createSupabaseCrudService } from './api';

/**
 * Tabela 08 — PEDIDOS (Supabase)
 */
const pedidosService = createSupabaseCrudService('pedidos', 'id_pedido', {
  orderBy: 'id_pedido',
  ascending: false,
});

export default pedidosService;
