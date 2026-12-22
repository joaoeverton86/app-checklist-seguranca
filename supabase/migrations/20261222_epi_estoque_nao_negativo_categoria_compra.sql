-- ============================================================
-- MIGRAÇÃO (somente repositório — NÃO aplicar em produção sem revisão)
-- Data: 2026-12-22
-- Objetivo:
--   1) Garantir linha em epi_estoque para todo item do catálogo
--   2) Zerar eventual saldo negativo
--   3) Impedir quantidade_atual < 0
--   4) Classificar compra EPI × FARDAMENTO no catálogo
--   5) Identificar o tipo do pedido em compras_requisicoes
-- Idempotente: pode ser reexecutada com segurança.
-- ============================================================

-- 1. Linha de estoque zerada para item de catálogo ainda sem registro
INSERT INTO public.epi_estoque (epi_catalogo_id, quantidade_atual, quantidade_minima)
SELECT c.id, 0, 0
FROM public.epi_catalogo c
ON CONFLICT (epi_catalogo_id) DO NOTHING;

-- 2. Segurança: nenhum saldo permanece negativo
UPDATE public.epi_estoque
SET quantidade_atual = 0,
    updated_at = NOW()
WHERE quantidade_atual < 0;

-- 3. Trava de banco contra saldo negativo
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'epi_estoque_quantidade_atual_nao_negativa'
          AND conrelid = 'public.epi_estoque'::regclass
    ) THEN
        ALTER TABLE public.epi_estoque
            ADD CONSTRAINT epi_estoque_quantidade_atual_nao_negativa
            CHECK (quantidade_atual >= 0);
    END IF;
END $$;

-- 4. Classificação de compra no catálogo
ALTER TABLE public.epi_catalogo
    ADD COLUMN IF NOT EXISTS categoria_compra TEXT;

-- Fardamento de eletricista / RF / NR-10 e vestimentas técnicas = EPI
UPDATE public.epi_catalogo
SET categoria_compra = 'EPI'
WHERE categoria_compra IS NULL
  AND (
        COALESCE(marca, '') ~* '(SUPER FARDAS|MUNDI WORK|SUPER MALHAS)'
     OR COALESCE(descricao, '') ~* '(^|[^A-Z])RF([^A-Z]|$)'
     OR COALESCE(descricao, '') ~* 'ANTI-?CHAMAS'
     OR COALESCE(descricao, '') ~* 'NR-?10'
     OR COALESCE(descricao, '') ~* 'ELETRICISTA'
     OR COALESCE(descricao, '') ~* '(AVENTAL|MACAC[AÃ]O|TYVEK|APICULTOR|CAPA DE CHUVA|MOTOSSERR)'
  );

-- Uniformes comuns operacionais e ADM = FARDAMENTO
UPDATE public.epi_catalogo
SET categoria_compra = 'FARDAMENTO'
WHERE categoria_compra IS NULL
  AND (
        COALESCE(marca, '') ~* '(MALHA & CIA|AM FARDAMENTO)'
     OR COALESCE(descricao, '') ~* 'FARDAMENTO OPERACIONAL'
     OR COALESCE(descricao, '') ~* 'CAMISA.*ADM'
     OR COALESCE(descricao, '') ~* '(CAMISA|CAL[CÇ]A).*(OPERACIONAL|ADM)'
  );

-- Demais itens do catálogo de EPI permanecem EPI
UPDATE public.epi_catalogo
SET categoria_compra = 'EPI'
WHERE categoria_compra IS NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'epi_catalogo_categoria_compra_valida'
          AND conrelid = 'public.epi_catalogo'::regclass
    ) THEN
        ALTER TABLE public.epi_catalogo
            ADD CONSTRAINT epi_catalogo_categoria_compra_valida
            CHECK (categoria_compra IS NULL OR categoria_compra IN ('EPI', 'FARDAMENTO'));
    END IF;
END $$;

-- 5. Marca entregas que efetivamente baixaram estoque.
--    Entregas novas passam a gravar estoque_baixado = true e a marca [estoque_baixado].
--    Entregas antigas do painel (id EPI_*) só baixavam saldo quando já existia linha
--    em epi_estoque; não há como reconstruir isso com segurança, então o histórico
--    permanece false para não estornar quantidade que nunca saiu do estoque.
--    Entregas de campo anteriores a esta correção também não baixavam e permanecem false.
ALTER TABLE public.epi_entregas
    ADD COLUMN IF NOT EXISTS estoque_baixado BOOLEAN NOT NULL DEFAULT FALSE;

-- 6. Tipo do pedido nas requisições (as 56 existentes continuam válidas com NULL)
ALTER TABLE public.compras_requisicoes
    ADD COLUMN IF NOT EXISTS tipo_pedido TEXT;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'compras_requisicoes_tipo_pedido_valido'
          AND conrelid = 'public.compras_requisicoes'::regclass
    ) THEN
        ALTER TABLE public.compras_requisicoes
            ADD CONSTRAINT compras_requisicoes_tipo_pedido_valido
            CHECK (tipo_pedido IS NULL OR tipo_pedido IN ('EPI', 'FARDAMENTO', 'GERAL', 'OUTROS'));
    END IF;
END $$;
