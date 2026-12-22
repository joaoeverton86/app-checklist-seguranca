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

-- 7. Claim idempotente da baixa de estoque no app de campo.
--    Sem este registro, uma interrupção depois da escrita e antes da confirmação
--    local não consegue distinguir reenvio de alteração concorrente.
CREATE TABLE IF NOT EXISTS public.epi_estoque_claims (
    claim_id TEXT PRIMARY KEY,
    epi_catalogo_id TEXT NOT NULL REFERENCES public.epi_catalogo(id) ON DELETE CASCADE,
    delta NUMERIC NOT NULL,
    saldo_resultante NUMERIC,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.epi_estoque_claims ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Acesso total aos claims de estoque de EPI" ON public.epi_estoque_claims;
CREATE POLICY "Acesso total aos claims de estoque de EPI"
    ON public.epi_estoque_claims FOR ALL USING (true) WITH CHECK (true);
GRANT ALL ON public.epi_estoque_claims TO anon;

CREATE OR REPLACE FUNCTION public.aplicar_delta_estoque_epi(
    p_epi_catalogo_id TEXT,
    p_delta NUMERIC,
    p_claim_id TEXT,
    p_quantidade_minima NUMERIC DEFAULT 0
) RETURNS TABLE (quantidade_atual NUMERIC, aplicado BOOLEAN)
LANGUAGE plpgsql
AS $$
DECLARE
    v_atual NUMERIC;
    v_novo NUMERIC;
BEGIN
    IF p_claim_id IS NULL OR btrim(p_claim_id) = '' THEN
        RAISE EXCEPTION 'claim_id obrigatorio';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.epi_estoque_claims c WHERE c.claim_id = p_claim_id
    ) THEN
        SELECT e.quantidade_atual INTO v_atual
        FROM public.epi_estoque e
        WHERE e.epi_catalogo_id = p_epi_catalogo_id;
        quantidade_atual := COALESCE(v_atual, 0);
        aplicado := FALSE;
        RETURN NEXT;
        RETURN;
    END IF;

    INSERT INTO public.epi_estoque (epi_catalogo_id, quantidade_atual, quantidade_minima)
    VALUES (p_epi_catalogo_id, 0, COALESCE(p_quantidade_minima, 0))
    ON CONFLICT (epi_catalogo_id) DO NOTHING;

    SELECT e.quantidade_atual INTO v_atual
    FROM public.epi_estoque e
    WHERE e.epi_catalogo_id = p_epi_catalogo_id
    FOR UPDATE;

    v_novo := COALESCE(v_atual, 0) + COALESCE(p_delta, 0);
    IF v_novo < 0 THEN
        RAISE EXCEPTION 'O saldo de estoque não pode ficar negativo.';
    END IF;

    UPDATE public.epi_estoque
    SET quantidade_atual = v_novo,
        quantidade_minima = COALESCE(p_quantidade_minima, quantidade_minima),
        updated_at = NOW()
    WHERE epi_catalogo_id = p_epi_catalogo_id;

    INSERT INTO public.epi_estoque_claims (claim_id, epi_catalogo_id, delta, saldo_resultante)
    VALUES (p_claim_id, p_epi_catalogo_id, COALESCE(p_delta, 0), v_novo);

    quantidade_atual := v_novo;
    aplicado := TRUE;
    RETURN NEXT;
END;
$$;

GRANT EXECUTE ON FUNCTION public.aplicar_delta_estoque_epi(TEXT, NUMERIC, TEXT, NUMERIC) TO anon;
