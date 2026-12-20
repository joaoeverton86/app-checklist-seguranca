-- Fase 2 do LTCAT — campos opcionais, importacao_hash, novos agentes, medições estendidas.
-- MINUTA PARA HOMOLOGAÇÃO. Não aplicada automaticamente por esta entrega.
-- Depende de 20261217_ltcat_etapa1.sql e 20261218_ltcat_etapa2.sql.
-- Acesso permanece fechado. Nenhum dado legado é alterado; colunas novas são NULL.
BEGIN;
SET LOCAL lock_timeout = '5s';

-- ===================================================================
-- Colunas opcionais em public.ltcat_registros (todas default NULL)
-- ===================================================================
ALTER TABLE public.ltcat_registros ADD COLUMN IF NOT EXISTS empresa_razao text;
ALTER TABLE public.ltcat_registros ADD COLUMN IF NOT EXISTS empresa_cnpj text;
ALTER TABLE public.ltcat_registros ADD COLUMN IF NOT EXISTS empresa_cnae text;
ALTER TABLE public.ltcat_registros ADD COLUMN IF NOT EXISTS empresa_grau_risco text;
ALTER TABLE public.ltcat_registros ADD COLUMN IF NOT EXISTS unidade_local text;
ALTER TABLE public.ltcat_registros ADD COLUMN IF NOT EXISTS responsaveis_empresa text;
ALTER TABLE public.ltcat_registros ADD COLUMN IF NOT EXISTS tipo_avaliacao text CHECK (tipo_avaliacao IS NULL OR tipo_avaliacao IN ('qualitativa','quantitativa'));
ALTER TABLE public.ltcat_registros ADD COLUMN IF NOT EXISTS codigo_agente_origem text;
ALTER TABLE public.ltcat_registros ADD COLUMN IF NOT EXISTS ambiente_descricao text;
ALTER TABLE public.ltcat_registros ADD COLUMN IF NOT EXISTS cargos_funcoes_json jsonb;
ALTER TABLE public.ltcat_registros ADD COLUMN IF NOT EXISTS epi_eficaz text CHECK (epi_eficaz IS NULL OR epi_eficaz IN ('sim','nao','na'));
ALTER TABLE public.ltcat_registros ADD COLUMN IF NOT EXISTS epc_eficaz text CHECK (epc_eficaz IS NULL OR epc_eficaz IN ('sim','nao','na'));
ALTER TABLE public.ltcat_registros ADD COLUMN IF NOT EXISTS cas_utilizados text;
ALTER TABLE public.ltcat_registros ADD COLUMN IF NOT EXISTS danos_saude text;
ALTER TABLE public.ltcat_registros ADD COLUMN IF NOT EXISTS conclusao_aposentadoria text;
ALTER TABLE public.ltcat_registros ADD COLUMN IF NOT EXISTS conclusao_gfip text;
ALTER TABLE public.ltcat_registros ADD COLUMN IF NOT EXISTS conclusao_fae text;
ALTER TABLE public.ltcat_registros ADD COLUMN IF NOT EXISTS conclusao_periculosidade text;
ALTER TABLE public.ltcat_registros ADD COLUMN IF NOT EXISTS conclusao_insalubridade text;
ALTER TABLE public.ltcat_registros ADD COLUMN IF NOT EXISTS importacao_hash text;
ALTER TABLE public.ltcat_registros ADD COLUMN IF NOT EXISTS origem_pagina text;
ALTER TABLE public.ltcat_registros ADD COLUMN IF NOT EXISTS origem_item text;

-- Índice único parcial: impede duplicidade de importação pelo hash
CREATE UNIQUE INDEX IF NOT EXISTS ltcat_registros_importacao_hash
  ON public.ltcat_registros(importacao_hash)
  WHERE importacao_hash IS NOT NULL;

-- ===================================================================
-- Colunas opcionais em public.ltcat_medicoes (informadas, sem cálculo)
-- ===================================================================
ALTER TABLE public.ltcat_medicoes ADD COLUMN IF NOT EXISTS nivel_acao text;
ALTER TABLE public.ltcat_medicoes ADD COLUMN IF NOT EXISTS limite_tolerancia text;

-- ===================================================================
-- Novos agentes da lista controlada (ON CONFLICT DO NOTHING preserva existentes)
-- ===================================================================
INSERT INTO public.ltcat_agentes (id, grupo, nome) VALUES
  ('acidente-altura', 'acidente', 'Trabalho em altura (> 2 m)'),
  ('acidente-choque-eletrico', 'acidente', 'Choque elétrico'),
  ('fisico-vibracao-mb', 'fisico', 'Vibração de mãos e braços (VMB)'),
  ('quimico-oleo-diesel', 'quimico', 'Óleo diesel (hidrocarbonetos totais)'),
  ('acidente-imersao', 'acidente', 'Imersão (afogamento)'),
  ('quimico-particulados', 'quimico', 'Particulados (insolúveis ou de baixa solubilidade)'),
  ('psicossocial-fator', 'psicossocial', 'Fator psicossocial')
ON CONFLICT (id) DO NOTHING;

-- ===================================================================
-- Função salvar_ltcat_registro — Fase 2
-- Aceita os novos campos opcionais, mantém compatibilidade com Fase 1/Etapa 2,
-- controle otimista de versão e histórico atômico.
-- ===================================================================
CREATE OR REPLACE FUNCTION public.salvar_ltcat_registro(p_id uuid, p_versao integer, p_registro jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_atual public.ltcat_registros%ROWTYPE;
  v_novo public.ltcat_registros%ROWTYPE;
  v_dados jsonb := p_registro->'dados';
  v_tipo text := p_registro->>'tipo';
  v_ghe text := nullif(btrim(p_registro->>'ghe_id'), '');
  v_doc uuid := nullif(p_registro->>'documento_id', '')::uuid;
  v_subst uuid := nullif(p_registro->>'substitui_id', '')::uuid;
  v_just text := btrim(coalesce(p_registro->>'justificativa', ''));
  v_transicao text;
  v_status_anterior text;
  v_key text;
  v_value jsonb;
  v_text text;
  v_data date;
  v_campos text[];
  v_agente_id text := nullif(btrim(coalesce(p_registro->>'agente_id', '')), '');
  v_nome_agente text;
  v_grupo text;
  v_valor_txt text;
  v_num numeric;
  v_informado boolean;
  v_parametro text;
  v_unidade text;
  v_tecnica text;
  v_instrumento text;
  v_serie text;
  v_certificado text;
  v_validade date;
  v_nivel_acao text;
  v_limite text;
  v_cargos_raw jsonb;
  v_cargos_txt text;
  v_cargos_funcoes jsonb := NULL;
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (SELECT 1 FROM public.ltcat_acessos WHERE usuario_id = v_uid AND pode_editar IS TRUE) THEN
    RAISE EXCEPTION 'ACESSO_NEGADO' USING ERRCODE = '42501';
  END IF;
  IF p_registro IS NULL OR jsonb_typeof(p_registro) <> 'object' OR octet_length(p_registro::text) > 100000
    OR v_tipo IS NULL OR v_tipo NOT IN ('documento','exposicao','pendencia')
    OR coalesce(length(btrim(p_registro->>'titulo')), 0) NOT BETWEEN 1 AND 200
    OR coalesce(p_registro->>'prioridade', '') NOT IN ('Baixa','Média','Alta')
    OR v_dados IS NULL OR jsonb_typeof(v_dados) <> 'object'
    OR length(v_just) > 4000 THEN
    RAISE EXCEPTION 'REGISTRO_INVALIDO' USING ERRCODE = '22023';
  END IF;
  v_campos := ARRAY[
      'origem','pagina','link','observacoes',
      'empresa_razao','empresa_cnpj','empresa_cnae','empresa_grau_risco',
      'unidade_local','responsaveis_empresa','tipo_avaliacao',
      'codigo_agente_origem','ambiente_descricao','cargos_funcoes_json',
      'epi_eficaz','epc_eficaz','cas_utilizados','danos_saude',
      'conclusao_aposentadoria','conclusao_gfip','conclusao_fae',
      'conclusao_periculosidade','conclusao_insalubridade',
      'importacao_hash','origem_pagina','origem_item',
      'medicao_valor','medicao_unidade','medicao_parametro','medicao_tecnica',
      'medicao_instrumento','medicao_serie','medicao_certificado','medicao_validade',
      'nivel_acao','limite_tolerancia','grupo_agente'
    ]
    || CASE v_tipo
      WHEN 'documento' THEN ARRAY['codigo','revisao','data_avaliacao','data_elaboracao','data_emissao','revisao_programada','responsavel_tecnico','registro_profissional','abrangencia']
      WHEN 'exposicao' THEN ARRAY['local','funcao','descricao','agente','fonte','via','frequencia','data_avaliacao','metodologia','resultado','unidade','criterio','controles']
      ELSE ARRAY['descricao','responsavel','prazo','criterio','evidencia','conferida'] END;
  FOR v_key, v_value IN SELECT key, value FROM jsonb_each(v_dados) LOOP
    IF NOT (v_key = ANY (v_campos)) THEN
      RAISE EXCEPTION 'CAMPO_INVALIDO' USING ERRCODE = '22023';
    END IF;
    IF v_key = 'cargos_funcoes_json' THEN
      IF jsonb_typeof(v_value) = 'null' THEN
        CONTINUE;
      ELSIF jsonb_typeof(v_value) IN ('array','object') THEN
        IF octet_length(v_value::text) > 12000 THEN
          RAISE EXCEPTION 'CAMPO_INVALIDO' USING ERRCODE = '22023';
        END IF;
        CONTINUE;
      ELSIF jsonb_typeof(v_value) <> 'string' OR length(v_value #>> '{}') > 12000 THEN
        RAISE EXCEPTION 'CARGOS_FUNCOES_INVALIDO' USING ERRCODE = '22023';
      END IF;
    ELSIF v_key = ANY (ARRAY['nivel_acao','limite_tolerancia']) THEN
      IF jsonb_typeof(v_value) = 'null' THEN
        CONTINUE;
      ELSIF jsonb_typeof(v_value) <> 'string' OR length(v_value #>> '{}') > 12000 THEN
        RAISE EXCEPTION 'CAMPO_INVALIDO' USING ERRCODE = '22023';
      END IF;
    ELSIF jsonb_typeof(v_value) <> 'string' OR length(v_value #>> '{}') > 12000 THEN
      RAISE EXCEPTION 'CAMPO_INVALIDO' USING ERRCODE = '22023';
    END IF;
    v_text := v_value #>> '{}';
    IF v_text <> '' AND v_key = ANY (ARRAY['data_avaliacao','data_elaboracao','data_emissao','revisao_programada','prazo','medicao_validade']) THEN
      IF v_text !~ '^\d{4}-\d{2}-\d{2}$' THEN RAISE EXCEPTION 'DATA_INVALIDA' USING ERRCODE = '22023'; END IF;
      v_data := v_text::date;
      IF to_char(v_data, 'YYYY-MM-DD') <> v_text THEN RAISE EXCEPTION 'DATA_INVALIDA' USING ERRCODE = '22023'; END IF;
    END IF;
  END LOOP;
  -- Normalização segura de cargos_funcoes_json (NULL, array ou objeto JSON válido; rejeita texto livre)
  v_cargos_raw := v_dados->'cargos_funcoes_json';
  IF v_cargos_raw IS NULL OR jsonb_typeof(v_cargos_raw) = 'null' THEN
    v_cargos_funcoes := NULL;
  ELSIF jsonb_typeof(v_cargos_raw) IN ('array','object') THEN
    v_cargos_funcoes := v_cargos_raw;
  ELSIF jsonb_typeof(v_cargos_raw) = 'string' THEN
    v_cargos_txt := btrim(v_cargos_raw #>> '{}');
    IF v_cargos_txt = '' OR lower(v_cargos_txt) = 'null' THEN
      v_cargos_funcoes := NULL;
    ELSE
      BEGIN
        v_cargos_funcoes := v_cargos_txt::jsonb;
      EXCEPTION WHEN invalid_text_representation THEN
        RAISE EXCEPTION 'CARGOS_FUNCOES_INVALIDO' USING ERRCODE = '22023';
      END;
      IF jsonb_typeof(v_cargos_funcoes) NOT IN ('array','object') THEN
        RAISE EXCEPTION 'CARGOS_FUNCOES_INVALIDO' USING ERRCODE = '22023';
      END IF;
    END IF;
  ELSE
    RAISE EXCEPTION 'CARGOS_FUNCOES_INVALIDO' USING ERRCODE = '22023';
  END IF;
  -- Validações dos novos campos enumerados
  IF coalesce(btrim(v_dados->>'tipo_avaliacao'), '') <> '' AND btrim(v_dados->>'tipo_avaliacao') NOT IN ('qualitativa','quantitativa') THEN
    RAISE EXCEPTION 'TIPO_AVALIACAO_INVALIDA' USING ERRCODE = '22023';
  END IF;
  IF coalesce(btrim(v_dados->>'epi_eficaz'), '') <> '' AND btrim(v_dados->>'epi_eficaz') NOT IN ('sim','nao','na') THEN
    RAISE EXCEPTION 'EPI_EFICAZ_INVALIDO' USING ERRCODE = '22023';
  END IF;
  IF coalesce(btrim(v_dados->>'epc_eficaz'), '') <> '' AND btrim(v_dados->>'epc_eficaz') NOT IN ('sim','nao','na') THEN
    RAISE EXCEPTION 'EPC_EFICAZ_INVALIDO' USING ERRCODE = '22023';
  END IF;
  IF coalesce(v_dados->>'pagina', '') <> '' AND (v_dados->>'pagina' !~ '^[1-9][0-9]*$') THEN
    RAISE EXCEPTION 'PAGINA_INVALIDA' USING ERRCODE = '22023';
  END IF;
  IF coalesce(v_dados->>'link', '') <> '' AND (v_dados->>'link' !~* '^https?://[^/@[:space:]]+([/?#][^[:space:]]*)?$') THEN
    RAISE EXCEPTION 'LINK_INVALIDO' USING ERRCODE = '22023';
  END IF;
  IF coalesce(v_dados->>'data_emissao', '') <> '' AND coalesce(v_dados->>'data_elaboracao', '') <> ''
     AND v_dados->>'data_emissao' < v_dados->>'data_elaboracao' THEN
    RAISE EXCEPTION 'DATAS_DIVERGENTES' USING ERRCODE = '22023';
  END IF;
  IF v_tipo = 'pendencia' THEN
    IF coalesce(v_dados->>'conferida', 'Não') NOT IN ('Sim','Não') THEN RAISE EXCEPTION 'CONFERENCIA_INVALIDA' USING ERRCODE = '22023'; END IF;
    IF v_dados->>'conferida' = 'Sim' AND (coalesce(btrim(v_dados->>'criterio'), '') = '' OR coalesce(btrim(v_dados->>'evidencia'), '') = '') THEN
      RAISE EXCEPTION 'CONFERENCIA_SEM_EVIDENCIA' USING ERRCODE = '22023';
    END IF;
  END IF;
  v_valor_txt := btrim(coalesce(v_dados->>'medicao_valor', ''));
  IF v_valor_txt <> '' AND lower(v_valor_txt) NOT IN ('não informado','nao informado','nao_informado')
     AND v_valor_txt !~ '^-?[0-9]+([.,][0-9]+)?$' THEN
    RAISE EXCEPTION 'MEDICAO_INVALIDA' USING ERRCODE = '22023';
  END IF;
  v_parametro := btrim(coalesce(v_dados->>'medicao_parametro', ''));
  IF v_parametro <> '' AND v_parametro NOT IN ('NHO','NHO-01','NHO-06','NR-15','NR-09','ACGIH') THEN
    RAISE EXCEPTION 'PARAMETRO_INVALIDO' USING ERRCODE = '22023';
  END IF;
  v_nivel_acao := nullif(btrim(coalesce(v_dados->>'nivel_acao', '')), '');
  v_limite := nullif(btrim(coalesce(v_dados->>'limite_tolerancia', '')), '');
  IF length(btrim(coalesce(v_dados->>'medicao_unidade', ''))) > 40
     OR length(btrim(coalesce(v_dados->>'medicao_tecnica', ''))) > 200
     OR length(btrim(coalesce(v_dados->>'medicao_instrumento', ''))) > 200
     OR length(btrim(coalesce(v_dados->>'medicao_serie', ''))) > 120
     OR length(btrim(coalesce(v_dados->>'medicao_certificado', ''))) > 120
     OR (v_nivel_acao IS NOT NULL AND length(v_nivel_acao) > 200)
     OR (v_limite IS NOT NULL AND length(v_limite) > 200) THEN
    RAISE EXCEPTION 'MEDICAO_INVALIDA' USING ERRCODE = '22023';
  END IF;
  IF p_id IS NOT NULL THEN
    SELECT * INTO v_atual FROM public.ltcat_registros WHERE id = p_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'REGISTRO_NAO_ENCONTRADO' USING ERRCODE = 'P0002'; END IF;
    IF p_versao IS NULL OR p_versao <> v_atual.versao THEN RAISE EXCEPTION 'CONFLITO_CONCORRENCIA' USING ERRCODE = '40001'; END IF;
    IF v_atual.tipo <> v_tipo THEN RAISE EXCEPTION 'TIPO_IMUTAVEL' USING ERRCODE = '22023'; END IF;
    v_status_anterior := v_atual.status;
  ELSIF p_versao IS NOT NULL THEN
    RAISE EXCEPTION 'VERSAO_INVALIDA' USING ERRCODE = '22023';
  END IF;
  v_transicao := public.ltcat_transicao_permitida(v_status_anterior, p_registro->>'status', v_just);
  IF v_transicao IS NOT NULL THEN
    RAISE EXCEPTION '%', v_transicao USING ERRCODE = '22023';
  END IF;
  IF v_doc IS NOT NULL AND (v_tipo = 'documento' OR NOT EXISTS (SELECT 1 FROM public.ltcat_registros WHERE id = v_doc AND tipo = 'documento')) THEN
    RAISE EXCEPTION 'DOCUMENTO_INVALIDO' USING ERRCODE = '22023';
  END IF;
  IF v_subst IS NOT NULL AND (v_subst IS NOT DISTINCT FROM p_id OR NOT EXISTS (
      SELECT 1 FROM public.ltcat_registros WHERE id = v_subst AND tipo = v_tipo)) THEN
    RAISE EXCEPTION 'SUBSTITUICAO_INVALIDA' USING ERRCODE = '22023';
  END IF;
  IF v_ghe IS NOT NULL AND v_ghe IS DISTINCT FROM v_atual.ghe_id AND NOT EXISTS (SELECT 1 FROM public.ghe_catalogo WHERE id = v_ghe) THEN
    RAISE EXCEPTION 'GHE_INVALIDO' USING ERRCODE = '22023';
  END IF;
  IF v_agente_id IS NOT NULL THEN
    SELECT a.nome, a.grupo INTO v_nome_agente, v_grupo
      FROM public.ltcat_agentes a WHERE a.id = v_agente_id AND a.ativo IS TRUE;
    IF NOT FOUND THEN RAISE EXCEPTION 'AGENTE_INVALIDO' USING ERRCODE = '22023'; END IF;
    v_dados := jsonb_set(v_dados, '{agente}', to_jsonb(v_nome_agente), true);
    v_dados := jsonb_set(v_dados, '{grupo_agente}', to_jsonb(v_grupo), true);
  ELSIF p_id IS NULL THEN
    IF coalesce(btrim(v_dados->>'agente'), '') <> '' THEN
      RAISE EXCEPTION 'AGENTE_LIVRE_NAO_PERMITIDO' USING ERRCODE = '22023';
    END IF;
  ELSIF coalesce(btrim(v_dados->>'agente'), '') = '' THEN
    v_agente_id := NULL;
    v_grupo := NULL;
    v_dados := jsonb_set(v_dados, '{agente}', '""'::jsonb, true);
  ELSIF coalesce(v_dados->>'agente', '') IS DISTINCT FROM coalesce(v_atual.dados->>'agente', '') THEN
    RAISE EXCEPTION 'AGENTE_LIVRE_NAO_PERMITIDO' USING ERRCODE = '22023';
  ELSE
    v_agente_id := v_atual.agente_id;
    v_grupo := v_atual.grupo_agente;
  END IF;
  IF p_id IS NULL THEN
    INSERT INTO public.ltcat_registros(tipo, titulo, status, prioridade, ghe_id, documento_id, substitui_id, agente_id, grupo_agente, dados,
      empresa_razao, empresa_cnpj, empresa_cnae, empresa_grau_risco,
      unidade_local, responsaveis_empresa, tipo_avaliacao,
      codigo_agente_origem, ambiente_descricao, cargos_funcoes_json,
      epi_eficaz, epc_eficaz, cas_utilizados, danos_saude,
      conclusao_aposentadoria, conclusao_gfip, conclusao_fae,
      conclusao_periculosidade, conclusao_insalubridade,
      importacao_hash, origem_pagina, origem_item,
      criado_por, atualizado_por)
      VALUES (v_tipo, btrim(p_registro->>'titulo'), p_registro->>'status', p_registro->>'prioridade', v_ghe, v_doc, v_subst, v_agente_id, v_grupo, v_dados,
        nullif(btrim(v_dados->>'empresa_razao'), ''), nullif(btrim(v_dados->>'empresa_cnpj'), ''), nullif(btrim(v_dados->>'empresa_cnae'), ''), nullif(btrim(v_dados->>'empresa_grau_risco'), ''),
        nullif(btrim(v_dados->>'unidade_local'), ''), nullif(btrim(v_dados->>'responsaveis_empresa'), ''), nullif(btrim(v_dados->>'tipo_avaliacao'), ''),
        nullif(btrim(v_dados->>'codigo_agente_origem'), ''), nullif(btrim(v_dados->>'ambiente_descricao'), ''), v_cargos_funcoes,
        nullif(btrim(v_dados->>'epi_eficaz'), ''), nullif(btrim(v_dados->>'epc_eficaz'), ''), nullif(btrim(v_dados->>'cas_utilizados'), ''), nullif(btrim(v_dados->>'danos_saude'), ''),
        nullif(btrim(v_dados->>'conclusao_aposentadoria'), ''), nullif(btrim(v_dados->>'conclusao_gfip'), ''), nullif(btrim(v_dados->>'conclusao_fae'), ''),
        nullif(btrim(v_dados->>'conclusao_periculosidade'), ''), nullif(btrim(v_dados->>'conclusao_insalubridade'), ''),
        nullif(btrim(v_dados->>'importacao_hash'), ''), nullif(btrim(v_dados->>'origem_pagina'), ''), nullif(btrim(v_dados->>'origem_item'), ''),
        v_uid, v_uid)
      RETURNING * INTO v_novo;
  ELSE
    UPDATE public.ltcat_registros
       SET titulo = btrim(p_registro->>'titulo'), status = p_registro->>'status', prioridade = p_registro->>'prioridade',
           ghe_id = v_ghe, documento_id = v_doc, substitui_id = v_subst, agente_id = v_agente_id, grupo_agente = v_grupo,
           dados = v_dados, versao = versao + 1, atualizado_em = now(), atualizado_por = v_uid,
           empresa_razao = nullif(btrim(v_dados->>'empresa_razao'), ''), empresa_cnpj = nullif(btrim(v_dados->>'empresa_cnpj'), ''),
           empresa_cnae = nullif(btrim(v_dados->>'empresa_cnae'), ''), empresa_grau_risco = nullif(btrim(v_dados->>'empresa_grau_risco'), ''),
           unidade_local = nullif(btrim(v_dados->>'unidade_local'), ''), responsaveis_empresa = nullif(btrim(v_dados->>'responsaveis_empresa'), ''),
           tipo_avaliacao = nullif(btrim(v_dados->>'tipo_avaliacao'), ''),
           codigo_agente_origem = nullif(btrim(v_dados->>'codigo_agente_origem'), ''), ambiente_descricao = nullif(btrim(v_dados->>'ambiente_descricao'), ''),
           cargos_funcoes_json = v_cargos_funcoes,
           epi_eficaz = nullif(btrim(v_dados->>'epi_eficaz'), ''), epc_eficaz = nullif(btrim(v_dados->>'epc_eficaz'), ''),
           cas_utilizados = nullif(btrim(v_dados->>'cas_utilizados'), ''), danos_saude = nullif(btrim(v_dados->>'danos_saude'), ''),
           conclusao_aposentadoria = nullif(btrim(v_dados->>'conclusao_aposentadoria'), ''), conclusao_gfip = nullif(btrim(v_dados->>'conclusao_gfip'), ''),
           conclusao_fae = nullif(btrim(v_dados->>'conclusao_fae'), ''), conclusao_periculosidade = nullif(btrim(v_dados->>'conclusao_periculosidade'), ''),
           conclusao_insalubridade = nullif(btrim(v_dados->>'conclusao_insalubridade'), ''),
           importacao_hash = nullif(btrim(v_dados->>'importacao_hash'), ''), origem_pagina = nullif(btrim(v_dados->>'origem_pagina'), ''),
           origem_item = nullif(btrim(v_dados->>'origem_item'), '')
     WHERE id = p_id RETURNING * INTO v_novo;
  END IF;
  -- ltcat_medicoes: grava medição + nivel_acao e limite_tolerancia (Fase 2)
  IF v_tipo = 'exposicao' AND (
      v_dados ? 'medicao_valor' OR v_dados ? 'medicao_unidade' OR v_dados ? 'medicao_parametro'
      OR v_dados ? 'medicao_tecnica' OR v_dados ? 'medicao_instrumento' OR v_dados ? 'medicao_serie'
      OR v_dados ? 'medicao_certificado' OR v_dados ? 'medicao_validade'
      OR v_dados ? 'nivel_acao' OR v_dados ? 'limite_tolerancia') THEN
    v_valor_txt := btrim(coalesce(v_dados->>'medicao_valor', ''));
    IF v_valor_txt = '' OR lower(v_valor_txt) IN ('não informado','nao informado','nao_informado') THEN
      v_informado := false; v_num := NULL;
    ELSE
      v_num := replace(v_valor_txt, ',', '.')::numeric; v_informado := true;
    END IF;
    v_unidade := nullif(btrim(coalesce(v_dados->>'medicao_unidade', '')), '');
    v_parametro := nullif(btrim(coalesce(v_dados->>'medicao_parametro', '')), '');
    v_tecnica := nullif(btrim(coalesce(v_dados->>'medicao_tecnica', '')), '');
    v_instrumento := nullif(btrim(coalesce(v_dados->>'medicao_instrumento', '')), '');
    v_serie := nullif(btrim(coalesce(v_dados->>'medicao_serie', '')), '');
    v_certificado := nullif(btrim(coalesce(v_dados->>'medicao_certificado', '')), '');
    v_validade := nullif(btrim(coalesce(v_dados->>'medicao_validade', '')), '')::date;
    v_nivel_acao := nullif(btrim(coalesce(v_dados->>'nivel_acao', '')), '');
    v_limite := nullif(btrim(coalesce(v_dados->>'limite_tolerancia', '')), '');
    INSERT INTO public.ltcat_medicoes(registro_id, valor_numerico, valor_informado, unidade, parametro, tecnica, instrumento, numero_serie, certificado, validade_calibracao, nivel_acao, limite_tolerancia)
      VALUES (v_novo.id, v_num, v_informado, v_unidade, v_parametro, v_tecnica, v_instrumento, v_serie, v_certificado, v_validade, v_nivel_acao, v_limite)
      ON CONFLICT (registro_id) DO UPDATE SET
        valor_numerico = EXCLUDED.valor_numerico,
        valor_informado = EXCLUDED.valor_informado,
        unidade = EXCLUDED.unidade,
        parametro = EXCLUDED.parametro,
        tecnica = EXCLUDED.tecnica,
        instrumento = EXCLUDED.instrumento,
        numero_serie = EXCLUDED.numero_serie,
        certificado = EXCLUDED.certificado,
        validade_calibracao = EXCLUDED.validade_calibracao,
        nivel_acao = EXCLUDED.nivel_acao,
        limite_tolerancia = EXCLUDED.limite_tolerancia,
        atualizado_em = now();
  END IF;
  INSERT INTO public.ltcat_historico(registro_id, versao, autor, snapshot, justificativa, status_anterior, status_novo)
    VALUES (v_novo.id, v_novo.versao, v_uid, to_jsonb(v_novo), nullif(v_just, ''), v_status_anterior, v_novo.status);
  RETURN to_jsonb(v_novo);
END;
$$;
REVOKE ALL ON FUNCTION public.salvar_ltcat_registro(uuid, integer, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.salvar_ltcat_registro(uuid, integer, jsonb) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
