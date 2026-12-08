import { createSupabaseCrudService } from './api';

/**
 * Tabela 05 — MOVIMENTACOES_ESTOQUE (Supabase)
 * O trigger `trg_movimentacao_atualiza_estoque` no PostgreSQL atualiza automaticamente `estoques`.
 */
const movimentacoesService = createSupabaseCrudService(
  'movimentacoes_estoque',
  'id_movimentacao',
  { orderBy: 'id_movimentacao', ascending: false }
);

export default movimentacoesService;
