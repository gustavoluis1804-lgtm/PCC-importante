-- =============================================================================
-- INDUSTRIAL CONTROL TOWER — SQUAD FNCS
-- Script de População Inicial (Seed): mínimo 10 registros por tabela (14 tabelas)
-- Cenário simulado de indústria de fabricação de cabos (referência Prysmian).
--
-- Pré-requisito: ter executado `supabase/schema.sql` (e `fix_permissoes.sql` se aplicável).
-- Senha padrão dos 10 usuários criados: Senha@123
-- =============================================================================

BEGIN;

SET LOCAL search_path TO public, extensions;

-- Limpa dados anteriores e reinicia as sequências de IDs para evitar conflitos
TRUNCATE TABLE
  alertas,
  entregas,
  registros_producao,
  ordens_producao,
  linhas_producao,
  itens_pedido,
  pedidos,
  produtos,
  clientes,
  movimentacoes_estoque,
  estoques,
  materiais,
  usuarios,
  departamentos
RESTART IDENTITY CASCADE;

-- -----------------------------------------------------------------------------
-- 01. DEPARTAMENTOS (10 registros)
-- -----------------------------------------------------------------------------
INSERT INTO departamentos (id_departamento, nome, descricao) VALUES
  (1,  'Diretoria Industrial', 'Gestão executiva e tomada de decisão estratégica da planta'),
  (2,  'PCP - Planejamento e Controle', 'Programação de ordens de produção e balanceamento de linhas'),
  (3,  'Almoxarifado e Estoque', 'Recebimento, armazenagem e controle de matérias-primas'),
  (4,  'Produção — Trefilação', 'Redução de diâmetro de vergalhões de cobre e alumínio'),
  (5,  'Produção — Extrusão e Isolação', 'Aplicação de isolamento PVC e XLPE em condutores'),
  (6,  'Comercial e Vendas', 'Atendimento a clientes, carteira de pedidos e prazos'),
  (7,  'Logística e Expedição', 'Programação de transportes, bobinas e entregas'),
  (8,  'Controle de Qualidade', 'Ensaios elétricos, dimensionais e inspeção de lotes'),
  (9,  'Manutenção Industrial', 'Manutenção preventiva e corretiva das linhas fabris'),
  (10, 'Tecnologia da Informação', 'Administração de sistemas industriais e governança de dados');

-- -----------------------------------------------------------------------------
-- 02. USUARIOS (10 registros — senha padrão: Senha@123)
-- -----------------------------------------------------------------------------
INSERT INTO usuarios (id_usuario, nome, email, senha_hash, cargo, id_departamento, data_criacao) VALUES
  (1,  'Carlos Eduardo Silva',   'carlos.silva@controltower.com',   crypt('Senha@123', gen_salt('bf')), 'Diretor Industrial',        1,  NOW() - INTERVAL '90 days'),
  (2,  'Ana Paula Oliveira',     'ana.oliveira@controltower.com',   crypt('Senha@123', gen_salt('bf')), 'Coordenadora de PCP',       2,  NOW() - INTERVAL '85 days'),
  (3,  'Marcos Vinícius Souza',  'marcos.souza@controltower.com',   crypt('Senha@123', gen_salt('bf')), 'Supervisor de Estoque',     3,  NOW() - INTERVAL '80 days'),
  (4,  'Juliana Ferreira Costa', 'juliana.costa@controltower.com',  crypt('Senha@123', gen_salt('bf')), 'Líder de Trefilação',       4,  NOW() - INTERVAL '75 days'),
  (5,  'Rafael Mendes Almeida',  'rafael.almeida@controltower.com', crypt('Senha@123', gen_salt('bf')), 'Engenheiro de Extrusão',    5,  NOW() - INTERVAL '70 days'),
  (6,  'Fernanda Lima Rocha',    'fernanda.rocha@controltower.com', crypt('Senha@123', gen_salt('bf')), 'Gerente Comercial',         6,  NOW() - INTERVAL '65 days'),
  (7,  'Bruno Henrique Martins', 'bruno.martins@controltower.com',  crypt('Senha@123', gen_salt('bf')), 'Analista de Logística',     7,  NOW() - INTERVAL '60 days'),
  (8,  'Patrícia Gomes Ribeiro', 'patricia.ribeiro@controltower.com', crypt('Senha@123', gen_salt('bf')), 'Inspetora de Qualidade',  8,  NOW() - INTERVAL '50 days'),
  (9,  'Lucas Pereira Barbosa',  'lucas.barbosa@controltower.com',  crypt('Senha@123', gen_salt('bf')), 'Técnico de Manutenção',     9,  NOW() - INTERVAL '40 days'),
  (10, 'Mariana Santos Duarte',  'mariana.duarte@controltower.com', crypt('Senha@123', gen_salt('bf')), 'Administradora de Sistemas',10, NOW() - INTERVAL '30 days');

-- -----------------------------------------------------------------------------
-- 03. MATERIAIS (10 registros)
-- -----------------------------------------------------------------------------
INSERT INTO materiais (id_material, nome, descricao, unidade_medida, estoque_minimo, ativo) VALUES
  (1,  'Vergalhão de Cobre Eletrolítico 8mm', 'Matéria-prima base para trefilação de condutores',      'kg', 5000.00, TRUE),
  (2,  'Vergalhão de Alumínio 1350',           'Condutor leve para cabos multiplexados de rede aérea', 'kg', 3000.00, TRUE),
  (3,  'Composto PVC Flexível Preto 70°C',     'Polímero termoplástico para isolação e capa externa',  'kg', 2000.00, TRUE),
  (4,  'Polietileno Reticulado (XLPE)',        'Isolante de alta rigidez dielétrica para média tensão', 'kg', 1500.00, TRUE),
  (5,  'Fita de Aço Galvanizado 0.5mm',        'Armação mecânica para cabos subterrâneos',           'kg', 1200.00, TRUE),
  (6,  'Fita de Poliéster Isolante',           'Separador térmico interno entre veias e capa',        'm', 10000.00, TRUE),
  (7,  'Masterbatch Pigmento Azul',            'Concentrado de cor para identificação de neutro',     'kg',  300.00, TRUE),
  (8,  'Óleo Lubrificante de Trefila',         'Fluido refrigerante para matrizes de trefilação',     'L',   400.00, TRUE),
  (9,  'Bobina de Madeira 800mm',              'Carretel padronizado para expedição de cabos',        'un',   80.00, TRUE),
  (10, 'Resina PVC Chumbo Antigo',             'Composto descontinuado por atualização normativa',    'kg',  500.00, FALSE);

-- -----------------------------------------------------------------------------
-- 04 e 05. MOVIMENTACOES_ESTOQUE (14 registros) -> popula ESTOQUES (10 registros)
-- O trigger `trg_movimentacao_atualiza_estoque` cria/atualiza `estoques`
-- automaticamente para os 10 materiais, deixando 3 abaixo do estoque mínimo.
-- -----------------------------------------------------------------------------
INSERT INTO movimentacoes_estoque (id_material, id_usuario, tipo, quantidade, data_movimentacao, observacao) VALUES
  (1,  3, 'ENTRADA', 8000.00,  NOW() - INTERVAL '14 days', 'Recebimento NF 45810 - Fornecedor Caraíba Metais'),
  (2,  3, 'ENTRADA', 5000.00,  NOW() - INTERVAL '13 days', 'Recebimento NF 45822 - Lote Alumínio Primário'),
  (3,  3, 'ENTRADA', 3000.00,  NOW() - INTERVAL '12 days', 'Recebimento NF 45835 - Composto PVC Preto'),
  (4,  3, 'ENTRADA', 2500.00,  NOW() - INTERVAL '11 days', 'Recebimento NF 45849 - XLPE Grau Média Tensão'),
  (5,  3, 'ENTRADA', 1800.00,  NOW() - INTERVAL '10 days', 'Recebimento NF 45861 - Bobinas de Fita de Aço'),
  (6,  3, 'ENTRADA', 15000.00, NOW() - INTERVAL '9 days',  'Recebimento NF 45877 - Rolos de Fita Poliéster'),
  (7,  3, 'ENTRADA', 600.00,   NOW() - INTERVAL '8 days',  'Recebimento NF 45890 - Pigmento Azul'),
  (8,  3, 'ENTRADA', 900.00,   NOW() - INTERVAL '7 days',  'Recebimento NF 45904 - Tambores Óleo Trefila'),
  (9,  3, 'ENTRADA', 140.00,   NOW() - INTERVAL '6 days',  'Recebimento NF 45918 - Lote Bobinas 800mm'),
  (10, 3, 'ENTRADA', 350.00,   NOW() - INTERVAL '5 days',  'Saldo remanescente de inventário físico'),
  -- Saídas operacionais (deixando Materiais 1, 3 e 7 abaixo do estoque mínimo)
  (1,  4, 'SAIDA',   4200.00,  NOW() - INTERVAL '3 days',  'Consumo na Trefila Principal 01 - OP #1 e #2'),
  (2,  4, 'SAIDA',   1200.00,  NOW() - INTERVAL '2 days',  'Consumo para Cabo Multiplexado - OP #5'),
  (3,  5, 'SAIDA',   1500.00,  NOW() - INTERVAL '2 days',  'Consumo Extrusora Alta Velocidade - OP #3'),
  (7,  5, 'SAIDA',   380.00,   NOW() - INTERVAL '1 day',   'Consumo de pigmentação azul - Lote Cabo 2.5mm');

-- -----------------------------------------------------------------------------
-- 06. CLIENTES (10 registros)
-- -----------------------------------------------------------------------------
INSERT INTO clientes (id_cliente, nome, documento, email, telefone) VALUES
  (1,  'Enel Distribuição São Paulo',  '61.695.227/0001-93', 'compras.materiais@enelsp.com.br',   '(11) 3345-8800'),
  (2,  'Neoenergia Coelba',            '15.139.629/0001-94', 'suprimentos@neoenergia.com.br',     '(71) 3370-5510'),
  (3,  'Cemig Distribuição S.A.',      '06.981.180/0001-16', 'licitacoes@cemig.com.br',           '(31) 3506-4400'),
  (4,  'Construtora Andrade Energia',  '17.262.213/0001-94', 'engenharia@andradeenergia.com.br',  '(11) 4004-9120'),
  (5,  'WEG Equipamentos Elétricos',   '07.175.725/0001-60', 'fornecedores@weg.net',              '(47) 3276-4000'),
  (6,  'Eletrobras Furnas',            '23.274.194/0001-19', 'suprimentos.sub@furnas.com.br',     '(21) 2528-3112'),
  (7,  'Sabesp Saneamento Básico',     '43.776.517/0001-80', 'materiais.eletricos@sabesp.com.br', '(11) 3388-8000'),
  (8,  'Grupo Votorantim Energia',     '03.407.284/0001-01', 'compras@votorantimenergia.com.br',  '(11) 3169-9500'),
  (9,  'Metrô São Paulo Obras',        '62.070.362/0001-06', 'infraestrutura@metrosp.com.br',     '(11) 3291-7800'),
  (10, 'SolarTech Usinas Fotovoltaicas','29.884.112/0001-45','projetos@solartech.com.br',         '(19) 3754-2200');

-- -----------------------------------------------------------------------------
-- 07. PRODUTOS (10 registros)
-- -----------------------------------------------------------------------------
INSERT INTO produtos (id_produto, nome, descricao, unidade_medida, ativo) VALUES
  (1,  'Cabo Flexível 750V 2.5mm² Preto',       'Condutor flexível classe 5 isolado em PVC 70°C',         'm', TRUE),
  (2,  'Cabo Flexível 750V 4.0mm² Azul',        'Condutor flexível para circuitos de força e neutro',     'm', TRUE),
  (3,  'Cabo PP Circular 3x2.5mm² 1kV',         'Cabo multipolar flexível com dupla isolação PVC',        'm', TRUE),
  (4,  'Cabo Média Tensão 15kV XLPE 95mm²',     'Cabo blindado com isolação XLPE para subestações',       'm', TRUE),
  (5,  'Cabo Multiplexado Alumínio 3x35mm²',    'Rede aérea secundária autossustentada de alumínio',      'm', TRUE),
  (6,  'Cabo Subterrâneo Armado 1kV 4x16mm²',   'Cabo de potência com armação em fita de aço galvanizado','m', TRUE),
  (7,  'Cabo de Controle Blindado 4x1.5mm²',    'Cabo para automação industrial com fita de poliéster',   'm', TRUE),
  (8,  'Cabo Solar Fotovoltaico 6.0mm² 1.5kV',  'Condutor resistente a UV para usinas solares',           'm', TRUE),
  (9,  'Cabo Rígido 1kV 50mm² Cobre',           'Condutor de potência encordoado classe 2',               'm', TRUE),
  (10, 'Cordão Paralelo 2x1.5mm² (Descontinuado)','Linha antiga fora de produção comercial',              'm', FALSE);

-- -----------------------------------------------------------------------------
-- 08. PEDIDOS (10 registros com prazos variados: atrasados, próximos, futuros e entregues)
-- -----------------------------------------------------------------------------
INSERT INTO pedidos (id_pedido, id_cliente, data_pedido, prazo_entrega, status, observacao) VALUES
  (1,  1,  CURRENT_DATE - 18, CURRENT_DATE - 4,  'Em Produção',  'Prioridade crítica — subestação zona sul'),
  (2,  2,  CURRENT_DATE - 15, CURRENT_DATE - 2,  'Pendente',     'Aguardando confirmação de disponibilidade de cobre'),
  (3,  3,  CURRENT_DATE - 10, CURRENT_DATE + 2,  'Em Produção',  'Entrega fracionada autorizada pelo cliente'),
  (4,  4,  CURRENT_DATE - 8,  CURRENT_DATE + 3,  'Em Separação', 'Obra linha de transmissão lote 04'),
  (5,  5,  CURRENT_DATE - 7,  CURRENT_DATE + 8,  'Em Produção',  'Fornecimento mensal contratado'),
  (6,  6,  CURRENT_DATE - 6,  CURRENT_DATE + 12, 'Pendente',     'Cabo média tensão 15kV com ensaio de rotina'),
  (7,  7,  CURRENT_DATE - 12, CURRENT_DATE + 5,  'Em Trânsito',  'Transporte dedicado agendado'),
  (8,  8,  CURRENT_DATE - 25, CURRENT_DATE - 5,  'Entregue',     'Recebido integralmente com canhoto assinado'),
  (9,  9,  CURRENT_DATE - 22, CURRENT_DATE - 3,  'Entregue',     'Inspeção de qualidade aprovada no destino'),
  (10, 10, CURRENT_DATE - 14, CURRENT_DATE + 15, 'Cancelado',    'Projeto solar reprogramado pelo cliente');

-- -----------------------------------------------------------------------------
-- 09. ITENS_PEDIDO (12 registros cobrindo todos os 10 pedidos)
-- -----------------------------------------------------------------------------
INSERT INTO itens_pedido (id_item, id_pedido, id_produto, quantidade, valor_unitario) VALUES
  (1,  1,  1, 15000.00, 3.85),
  (2,  1,  3,  4500.00, 11.40),
  (3,  2,  2, 12000.00, 5.90),
  (4,  3,  5,  8000.00, 16.50),
  (5,  4,  6,  3500.00, 28.00),
  (6,  5,  7,  6000.00, 9.75),
  (7,  6,  4,  4200.00, 64.00),
  (8,  7,  9,  2800.00, 42.50),
  (9,  8,  1, 10000.00, 3.80),
  (10, 9,  6,  2000.00, 27.50),
  (11, 9,  7,  3000.00, 9.60),
  (12, 10, 8,  9000.00, 8.90);

-- -----------------------------------------------------------------------------
-- 10. LINHAS_PRODUCAO (10 registros)
-- -----------------------------------------------------------------------------
INSERT INTO linhas_producao (id_linha, nome, capacidade_diaria, unidade_medida, status) VALUES
  (1,  'Trefila Principal 01',       12000.00, 'm/dia', 'Operando'),
  (2,  'Trefila Média 02',            8500.00, 'm/dia', 'Operando'),
  (3,  'Extrusora Alta Velocidade 01',10000.00,'m/dia', 'Operando'),
  (4,  'Extrusora Média Tensão XLPE', 3500.00, 'm/dia', 'Operando'),
  (5,  'Cordoadora Duplex/Triplex',   7000.00, 'm/dia', 'Operando'),
  (6,  'Blindadora de Fita de Aço',   3200.00, 'm/dia', 'Manutenção'),
  (7,  'Linha Cabo Solar UV',         6000.00, 'm/dia', 'Operando'),
  (8,  'Linha Cabo Controle 01',      5500.00, 'm/dia', 'Operando'),
  (9,  'Embaladora Automática 01',   15000.00, 'm/dia', 'Disponível'),
  (10, 'Linha de Retrabalho',         2000.00, 'm/dia', 'Parada');

-- -----------------------------------------------------------------------------
-- 11. ORDENS_PRODUCAO (10 registros — gera sobrecarga proposital nas linhas 3 e 4)
-- -----------------------------------------------------------------------------
INSERT INTO ordens_producao (id_ordem, id_pedido, id_produto, id_linha, quantidade_planejada, data_inicio, data_previsao, status) VALUES
  (1,  1, 1, 3, 15000.00, CURRENT_DATE - 3,  CURRENT_DATE - 1,  'Em Andamento'),
  (2,  1, 3, 3, 18000.00, CURRENT_DATE - 1,  CURRENT_DATE + 1,  'Em Andamento'),
  (3,  2, 2, 1, 12000.00, CURRENT_DATE,      CURRENT_DATE + 4,  'Planejada'),
  (4,  3, 5, 5,  8000.00, CURRENT_DATE - 4,  CURRENT_DATE + 1,  'Em Andamento'),
  (5,  4, 6, 6,  3500.00, CURRENT_DATE - 5,  CURRENT_DATE + 2,  'Pausada'),
  (6,  5, 7, 8,  6000.00, CURRENT_DATE - 2,  CURRENT_DATE + 5,  'Em Andamento'),
  (7,  6, 4, 4, 12000.00, CURRENT_DATE,      CURRENT_DATE + 2,  'Em Andamento'),
  (8,  7, 9, 2,  2800.00, CURRENT_DATE - 9,  CURRENT_DATE - 4,  'Concluída'),
  (9,  8, 1, 3, 10000.00, CURRENT_DATE - 20, CURRENT_DATE - 10, 'Concluída'),
  (10, 9, 6, 6,  2000.00, CURRENT_DATE - 18, CURRENT_DATE - 9,  'Concluída');

-- -----------------------------------------------------------------------------
-- 12. REGISTROS_PRODUCAO (10 registros)
-- -----------------------------------------------------------------------------
INSERT INTO registros_producao (id_registro, id_ordem, quantidade_produzida, data_producao, observacao) VALUES
  (1,  1,  6500.00, NOW() - INTERVAL '2 days',  'Turno A — velocidade nominal atingida'),
  (2,  1,  4800.00, NOW() - INTERVAL '1 day',   'Turno B — pequena parada para troca de bobina'),
  (3,  2,  5200.00, NOW() - INTERVAL '12 hours', 'Início da extrusão de capa externa PP'),
  (4,  4,  5400.00, NOW() - INTERVAL '1 day',   'Cordoamento alumínio 3x35mm² dentro da tolerância'),
  (5,  5,  1400.00, NOW() - INTERVAL '3 days',  'Interrompida para manutenção preventiva na blindadora'),
  (6,  6,  3100.00, NOW() - INTERVAL '1 day',   'Produção parcial com fita de poliéster aplicada'),
  (7,  7,  2900.00, NOW() - INTERVAL '6 hours', 'Processo contínuo de vulcanização XLPE'),
  (8,  8,  2800.00, NOW() - INTERVAL '5 days',  'Lote concluído e liberado para expedição'),
  (9,  9, 10000.00, NOW() - INTERVAL '11 days', 'Ordem finalizada 100% sem não-conformidades'),
  (10, 10, 2000.00, NOW() - INTERVAL '10 days', 'Lote concluído e ensaiado pelo controle de qualidade');

-- -----------------------------------------------------------------------------
-- 13. ENTREGAS (10 registros)
-- -----------------------------------------------------------------------------
INSERT INTO entregas (id_entrega, id_pedido, data_prevista, data_realizada, status, observacao) VALUES
  (1,  1,  CURRENT_DATE - 3,  NULL,              'Atrasada',     'Aguardando término da OP #1 e #2'),
  (2,  2,  CURRENT_DATE - 1,  NULL,              'Atrasada',     'Retida por falta de matéria-prima cobre'),
  (3,  3,  CURRENT_DATE + 2,  NULL,              'Pendente',     'Coleta agendada com transportadora TransCabos'),
  (4,  4,  CURRENT_DATE + 3,  NULL,              'Programada',   'Aguardando retomada da Linha Blindadora'),
  (5,  5,  CURRENT_DATE + 8,  NULL,              'Programada',   'Janela de descarga confirmada na WEG'),
  (6,  6,  CURRENT_DATE + 12, NULL,              'Pendente',     'Dependente de ensaio dielétrico 15kV'),
  (7,  7,  CURRENT_DATE + 5,  NULL,              'Em Trânsito',  'Veículo placa FNC-4022 em rota para São Paulo'),
  (8,  8,  CURRENT_DATE - 5,  CURRENT_DATE - 6,  'Entregue',     'Entregue com 1 dia de antecedência'),
  (9,  9,  CURRENT_DATE - 3,  CURRENT_DATE - 2,  'Realizada',    'Entregue com 1 dia de atraso devido a tráfego'),
  (10, 10, CURRENT_DATE + 15, NULL,              'Cancelada',    'Cancelada juntamente com o Pedido #10');

-- -----------------------------------------------------------------------------
-- 14. ALERTAS (10 registros — todos associados a material, pedido ou linha)
-- -----------------------------------------------------------------------------
INSERT INTO alertas (id_alerta, id_material, id_pedido, id_linha, tipo, nivel_criticidade, descricao, status, data_criacao) VALUES
  (1,  1,    NULL, NULL, 'Estoque Crítico',     'Crítico', 'Vergalhão de Cobre (3.800 kg) abaixo do estoque mínimo de 5.000 kg.',         'Aberto',     NOW() - INTERVAL '1 day'),
  (2,  3,    NULL, NULL, 'Estoque Crítico',     'Crítico', 'Composto PVC Flexível Preto (1.500 kg) abaixo do mínimo de 2.000 kg.',          'Aberto',     NOW() - INTERVAL '18 hours'),
  (3,  7,    NULL, NULL, 'Abastecimento',       'Médio',   'Masterbatch Pigmento Azul (220 kg) abaixo do mínimo de 300 kg.',                  'Em Análise', NOW() - INTERVAL '12 hours'),
  (4,  NULL, 1,    NULL, 'Risco de Atraso',     'Crítico', 'Pedido #1 (Enel SP) com prazo vencido e ordens ainda em andamento.',            'Aberto',     NOW() - INTERVAL '2 days'),
  (5,  NULL, 2,    NULL, 'Pedido Atrasado',     'Crítico', 'Pedido #2 (Neoenergia Coelba) atrasado por dependência de cobre.',              'Aberto',     NOW() - INTERVAL '1 day'),
  (6,  NULL, 3,    NULL, 'Prazo Próximo',       'Médio',   'Pedido #3 (Cemig) vence em 2 dias com produção parcial concluída.',             'Em Análise', NOW() - INTERVAL '8 hours'),
  (7,  NULL, NULL, 3,    'Sobrecarga de Linha', 'Crítico', 'Extrusora Alta Velocidade 01 com demanda diária acima da capacidade (10.000 m).','Aberto',     NOW() - INTERVAL '6 hours'),
  (8,  NULL, NULL, 4,    'Sobrecarga de Linha', 'Médio',   'Extrusora Média Tensão XLPE acima de 100% da capacidade diária programada.',    'Em Análise', NOW() - INTERVAL '5 hours'),
  (9,  NULL, NULL, 6,    'Manutenção Parada',   'Médio',   'Blindadora de Fita de Aço em manutenção impactando o Pedido #4.',               'Aberto',     NOW() - INTERVAL '2 days'),
  (10, NULL, 8,    NULL, 'Entrega Concluída',   'Baixo',   'Pedido #8 (Grupo Votorantim) entregue dentro do prazo operacional.',            'Resolvido',  NOW() - INTERVAL '5 days');

-- Atualiza todas as sequências IDENTITY para que novos cadastros continuem sem conflito
SELECT setval(pg_get_serial_sequence('departamentos',         'id_departamento'), (SELECT COALESCE(MAX(id_departamento), 1) FROM departamentos));
SELECT setval(pg_get_serial_sequence('usuarios',              'id_usuario'),      (SELECT COALESCE(MAX(id_usuario), 1)      FROM usuarios));
SELECT setval(pg_get_serial_sequence('materiais',             'id_material'),     (SELECT COALESCE(MAX(id_material), 1)     FROM materiais));
SELECT setval(pg_get_serial_sequence('estoques',              'id_estoque'),      (SELECT COALESCE(MAX(id_estoque), 1)      FROM estoques));
SELECT setval(pg_get_serial_sequence('movimentacoes_estoque', 'id_movimentacao'), (SELECT COALESCE(MAX(id_movimentacao), 1) FROM movimentacoes_estoque));
SELECT setval(pg_get_serial_sequence('clientes',              'id_cliente'),      (SELECT COALESCE(MAX(id_cliente), 1)      FROM clientes));
SELECT setval(pg_get_serial_sequence('produtos',              'id_produto'),      (SELECT COALESCE(MAX(id_produto), 1)      FROM produtos));
SELECT setval(pg_get_serial_sequence('pedidos',               'id_pedido'),       (SELECT COALESCE(MAX(id_pedido), 1)       FROM pedidos));
SELECT setval(pg_get_serial_sequence('itens_pedido',          'id_item'),         (SELECT COALESCE(MAX(id_item), 1)         FROM itens_pedido));
SELECT setval(pg_get_serial_sequence('linhas_producao',       'id_linha'),        (SELECT COALESCE(MAX(id_linha), 1)        FROM linhas_producao));
SELECT setval(pg_get_serial_sequence('ordens_producao',       'id_ordem'),        (SELECT COALESCE(MAX(id_ordem), 1)        FROM ordens_producao));
SELECT setval(pg_get_serial_sequence('registros_producao',    'id_registro'),     (SELECT COALESCE(MAX(id_registro), 1)     FROM registros_producao));
SELECT setval(pg_get_serial_sequence('entregas',              'id_entrega'),      (SELECT COALESCE(MAX(id_entrega), 1)      FROM entregas));
SELECT setval(pg_get_serial_sequence('alertas',               'id_alerta'),       (SELECT COALESCE(MAX(id_alerta), 1)       FROM alertas));

COMMIT;
