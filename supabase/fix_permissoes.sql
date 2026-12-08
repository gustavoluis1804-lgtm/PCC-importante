-- =============================================================================
-- CORREÇÃO RÁPIDA DE PERMISSÕES (GRANT + RLS) PARA AS 14 TABELAS NO SUPABASE
-- Cole e execute no SQL Editor do Supabase.
-- =============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;

REVOKE ALL ON usuarios FROM anon, authenticated;
GRANT SELECT (id_usuario, nome, email, cargo, id_departamento, data_criacao) ON usuarios TO anon, authenticated;
GRANT DELETE ON usuarios TO anon, authenticated;

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'departamentos',
    'materiais',
    'estoques',
    'movimentacoes_estoque',
    'clientes',
    'produtos',
    'pedidos',
    'itens_pedido',
    'linhas_producao',
    'ordens_producao',
    'registros_producao',
    'entregas',
    'alertas'
  ]
  LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE %I TO anon, authenticated;', t);
  END LOOP;

  FOREACH t IN ARRAY ARRAY[
    'departamentos',
    'usuarios',
    'materiais',
    'estoques',
    'movimentacoes_estoque',
    'clientes',
    'produtos',
    'pedidos',
    'itens_pedido',
    'linhas_producao',
    'ordens_producao',
    'registros_producao',
    'entregas',
    'alertas'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', t);
    EXECUTE format('DROP POLICY IF EXISTS p_all_%I ON %I;', t, t);
    EXECUTE format('CREATE POLICY p_all_%I ON %I FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);', t, t);
  END LOOP;
END $$;
