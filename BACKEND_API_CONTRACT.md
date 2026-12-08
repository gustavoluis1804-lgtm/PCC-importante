# Integração 100% Supabase — Industrial Control Tower (Squad FNCS)

Todo o backend da aplicação é provido exclusivamente pelo **Supabase** (PostgreSQL + Data API via `@supabase/supabase-js` + Funções RPC + Triggers), sem servidor Node.js/Express intermediário.

## Variáveis de Ambiente (`.env`)

- `VITE_SUPABASE_URL`: URL do projeto no Supabase (`https://SEU-PROJECT-REF.supabase.co`)
- `VITE_SUPABASE_ANON_KEY`: Chave pública `anon` do projeto no Supabase

## Mapeamento dos Serviços (`src/services/`) para o Supabase

| # | Tabela PostgreSQL | Serviço Frontend | Operação no Supabase |
|---|---|---|---|
| 01 | `departamentos` | `departamentosService.js` | `supabase.from('departamentos')` |
| 02 | `usuarios` | `usuariosService.js` | `SELECT` sem `senha_hash` + RPCs `rpc_criar_usuario` e `rpc_atualizar_usuario` |
| 03 | `materiais` | `materiaisService.js` | `supabase.from('materiais')` |
| 04 | `estoques` | `estoquesService.js` | `supabase.from('estoques')` |
| 05 | `movimentacoes_estoque` | `movimentacoesService.js` | `supabase.from('movimentacoes_estoque')` + Trigger automático em `estoques` |
| 06 | `clientes` | `clientesService.js` | `supabase.from('clientes')` |
| 07 | `produtos` | `produtosService.js` | `supabase.from('produtos')` |
| 08 | `pedidos` | `pedidosService.js` | `supabase.from('pedidos')` |
| 09 | `itens_pedido` | `itensPedidoService.js` | `supabase.from('itens_pedido')` |
| 10 | `linhas_producao` | `linhasProducaoService.js` | `supabase.from('linhas_producao')` |
| 11 | `ordens_producao` | `ordensProducaoService.js` | `supabase.from('ordens_producao')` |
| 12 | `registros_producao` | `registrosProducaoService.js` | `supabase.from('registros_producao')` |
| 13 | `entregas` | `entregasService.js` | `supabase.from('entregas')` |
| 14 | `alertas` | `alertasService.js` | `supabase.from('alertas')` |
| — | Autenticação | `authService.js` | RPC `rpc_autenticar_usuario` |

Consulte `supabase/schema.sql` e `supabase/README_SUPABASE.md` para execução do script único no SQL Editor do Supabase.
