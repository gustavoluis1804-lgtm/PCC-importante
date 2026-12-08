# Configuração 100% Supabase — Industrial Control Tower (Squad FNCS)

Este projeto usa **exclusivamente o Supabase** como backend (PostgreSQL + Data API + Funções RPC + Triggers), sem necessidade de servidor Node.js/Express separado.

## Passo 1 — Criar o Projeto no Supabase

1. Acesse [https://supabase.com/dashboard](https://supabase.com/dashboard) e clique em **New project**.
2. Defina o nome (ex.: `industrial-control-tower`), crie a senha do banco e selecione a região (`South America - São Paulo`).

## Passo 2 — Executar o Script SQL Único

1. No painel do Supabase, acesse **SQL Editor → New query**.
2. Copie todo o conteúdo do arquivo `supabase/schema.sql` e clique em **Run**.
3. O script cria automaticamente:
   - Todas as **14 tabelas oficiais** (`departamentos`, `usuarios`, `materiais`, `estoques`, `movimentacoes_estoque`, `clientes`, `produtos`, `pedidos`, `itens_pedido`, `linhas_producao`, `ordens_producao`, `registros_producao`, `entregas`, `alertas`) com chaves primárias, estrangeiras e restrições.
   - O trigger `trg_movimentacao_atualiza_estoque`, que atualiza `estoques` automaticamente e impede saídas acima do saldo disponível.
   - As funções RPC seguras `rpc_criar_usuario`, `rpc_atualizar_usuario` e `rpc_autenticar_usuario` usando `pgcrypto` (hash `bcrypt`), impedindo que `usuarios.senha_hash` seja exposto ao frontend.
   - Permissões e RLS configuradas para acesso direto seguro via `@supabase/supabase-js`.

## Passo 3 — Popular com Dados de Simulação (Mínimo 10 por Tabela)

1. No **SQL Editor → New query**, execute o conteúdo de `supabase/seed.sql`.
2. Ele insere pelo menos 10 registros coerentes com indústria de fabricação de cabos em cada uma das 14 tabelas (`departamentos`, `usuarios`, `materiais`, `estoques`, `movimentacoes_estoque`, `clientes`, `produtos`, `pedidos`, `itens_pedido`, `linhas_producao`, `ordens_producao`, `registros_producao`, `entregas` e `alertas`), incluindo cenários de estoque abaixo do mínimo, pedidos atrasados, sobrecarga em linhas e alertas críticos.
3. Para testar o login no site, utilize qualquer e-mail cadastrado em `usuarios` (ex.: `carlos.silva@controltower.com`) com a senha padrão **`Senha@123`**.

*(Se alguma tabela retornar erro de permissão `42501`, execute também `supabase/fix_permissoes.sql` no SQL Editor.)*

## Passo 4 — Configurar as Variáveis no Frontend React

1. No Supabase, vá em **Project Settings → API** e copie:
   - **Project URL** (`https://xxxx.supabase.co`)
   - **anon public key**
2. Preencha o arquivo `.env` na raiz do projeto (`f:\PCC-V3\.env`):

```env
VITE_SUPABASE_URL=https://SEU-PROJECT-REF.supabase.co
VITE_SUPABASE_ANON_KEY=sua-anon-public-key-aqui
```

3. Reinicie o servidor de desenvolvimento (`npm run dev`).
