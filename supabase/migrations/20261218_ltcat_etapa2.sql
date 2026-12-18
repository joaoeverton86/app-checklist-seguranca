-- ETAPA 2. Aplicada em 18/12/2026 somente em sst-homologacao-ltcat (aopcnutzorzuyenzjbsk),
-- com autorização explícita do João. segtrab de produção não foi alterado.
-- Depende de 20261217_ltcat_etapa1.sql. Não altera ghe_catalogo nem tabelas legadas.
-- Acesso continua fechado: anon sem privilégio; escrita só por funções SECURITY DEFINER.
-- MATRIZ: Rascunho>Em conferência|Revisão técnica|Arquivado;Em conferência>Rascunho|Revisão técnica|Arquivado;Revisão técnica>Rascunho|Em conferência|Aprovado|Arquivado;Aprovado>Substituído|Arquivado;Arquivado>Rascunho;Substituído>
BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.ltcat_acessos ADD COLUMN IF NOT EXISTS papel text;
UPDATE public.ltcat_acessos
   SET papel = CASE WHEN pode_editar IS TRUE THEN 'editor' ELSE 'leitor' END
 WHERE papel IS NULL;
ALTER TABLE public.ltcat_acessos ALTER COLUMN papel SET DEFAULT 'leitor';
ALTER TABLE public.ltcat_acessos ALTER COLUMN papel SET NOT NULL;
ALTER TABLE public.ltcat_acessos DROP CONSTRAINT IF EXISTS ltcat_acessos_papel_check;
ALTER TABLE public.ltcat_acessos
  ADD CONSTRAINT ltcat_acessos_papel_check CHECK (papel IN ('leitor','editor','administrador'));

CREATE OR REPLACE FUNCTION public.ltcat_sincronizar_papel()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public AS $$
BEGIN
  IF NEW.papel IS NULL THEN
    NEW.papel := CASE WHEN NEW.pode_editar IS TRUE THEN 'editor' ELSE 'leitor' END;
  END IF;
  IF NEW.papel NOT IN ('leitor','editor','administrador') THEN
    RAISE EXCEPTION 'PAPEL_INVALIDO' USING ERRCODE = '22023';
  END IF;
  NEW.pode_editar := NEW.papel IN ('editor','administrador');
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS ltcat_acessos_papel ON public.ltcat_acessos;
CREATE TRIGGER ltcat_acessos_papel
  BEFORE INSERT OR UPDATE ON public.ltcat_acessos
  FOR EACH ROW EXECUTE FUNCTION public.ltcat_sincronizar_papel();
REVOKE ALL ON FUNCTION public.ltcat_sincronizar_papel() FROM PUBLIC, anon, authenticated;

-- Vocabulário de classificação (NR-09/NR-15). Não é cadastro de exposição do canteiro
-- nem conclusão de enquadramento. Item ausente permanece "não informado".
CREATE TABLE IF NOT EXISTS public.ltcat_agentes (
  id text PRIMARY KEY,
  grupo text NOT NULL CHECK (grupo IN ('fisico','quimico','biologico','ergonomico','acidente','psicossocial')),
  nome text NOT NULL CHECK (length(btrim(nome)) BETWEEN 1 AND 160),
  ativo boolean NOT NULL DEFAULT true,
  UNIQUE (grupo, nome)
);
INSERT INTO public.ltcat_agentes (id, grupo, nome) VALUES
  ('fisico-ruido','fisico','Ruído'),
  ('fisico-calor','fisico','Calor'),
  ('fisico-vibracao','fisico','Vibração'),
  ('fisico-radiacao-ionizante','fisico','Radiação ionizante'),
  ('fisico-radiacao-nao-ionizante','fisico','Radiação não ionizante'),
  ('fisico-frio','fisico','Frio'),
  ('fisico-umidade','fisico','Umidade'),
  ('fisico-pressao','fisico','Pressões anormais'),
  ('quimico-poeiras','quimico','Poeiras'),
  ('quimico-fumos','quimico','Fumos'),
  ('quimico-nevoas','quimico','Névoas'),
  ('quimico-gases','quimico','Gases'),
  ('quimico-vapores','quimico','Vapores'),
  ('biologico-virus','biologico','Vírus'),
  ('biologico-bacterias','biologico','Bactérias'),
  ('biologico-fungos','biologico','Fungos'),
  ('biologico-parasitas','biologico','Parasitas'),
  ('ergonomico-postura','ergonomico','Postura de trabalho'),
  ('ergonomico-levantamento','ergonomico','Levantamento e transporte de carga'),
  ('ergonomico-repetitividade','ergonomico','Repetitividade'),
  ('acidente-maquinas','acidente','Máquinas e equipamentos'),
  ('acidente-queda','acidente','Queda'),
  ('acidente-eletrico','acidente','Eletricidade'),
  ('psicossocial-organizacao','psicossocial','Organização do trabalho')
ON CONFLICT (id) DO NOTHING;

DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT con.conname
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
    WHERE nsp.nspname = 'public' AND rel.relname = 'ltcat_registros' AND con.contype = 'c'
      AND pg_get_constraintdef(con.oid) ILIKE '%Rascunho%'
  LOOP
    EXECUTE format('ALTER TABLE public.ltcat_registros DROP CONSTRAINT %I', r.conname);
  END LOOP;
END $$;
ALTER TABLE public.ltcat_registros DROP CONSTRAINT IF EXISTS ltcat_registros_status_check;
ALTER TABLE public.ltcat_registros
  ADD CONSTRAINT ltcat_registros_status_check
  CHECK (status IN ('Rascunho','Em conferência','Revisão técnica','Aprovado','Substituído','Arquivado'));
ALTER TABLE public.ltcat_registros ADD COLUMN IF NOT EXISTS substitui_id uuid REFERENCES public.ltcat_registros(id) ON DELETE RESTRICT;
ALTER TABLE public.ltcat_registros ADD COLUMN IF NOT EXISTS agente_id text;
ALTER TABLE public.ltcat_registros ADD COLUMN IF NOT EXISTS grupo_agente text;
CREATE INDEX IF NOT EXISTS ltcat_registros_documento ON public.ltcat_registros(documento_id);
CREATE INDEX IF NOT EXISTS ltcat_registros_ghe ON public.ltcat_registros(ghe_id);

CREATE TABLE IF NOT EXISTS public.ltcat_medicoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  registro_id uuid NOT NULL UNIQUE REFERENCES public.ltcat_registros(id) ON DELETE RESTRICT,
  valor_numerico numeric,
  valor_informado boolean NOT NULL DEFAULT false,
  unidade text,
  parametro text,
  tecnica text,
  instrumento text,
  numero_serie text,
  certificado text,
  validade_calibracao date,
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ltcat_medicoes_valor_check CHECK (
    (valor_informado IS TRUE AND valor_numerico IS NOT NULL)
    OR (valor_informado IS FALSE AND valor_numerico IS NULL)
  ),
  CONSTRAINT ltcat_medicoes_parametro_check CHECK (
    parametro IS NULL OR parametro IN ('NHO','NHO-01','NHO-06','NR-15','NR-09','ACGIH')
  ),
  CONSTRAINT ltcat_medicoes_textos_check CHECK (
    (unidade IS NULL OR length(unidade) <= 40)
    AND (tecnica IS NULL OR length(tecnica) <= 200)
    AND (instrumento IS NULL OR length(instrumento) <= 200)
    AND (numero_serie IS NULL OR length(numero_serie) <= 120)
    AND (certificado IS NULL OR length(certificado) <= 120)
  )
);
-- Sem linha em ltcat_medicoes, ou valor_informado falso, significa dado não informado.
-- Não interpretar como ausência de exposição.

ALTER TABLE public.ltcat_historico ADD COLUMN IF NOT EXISTS justificativa text;
ALTER TABLE public.ltcat_historico ADD COLUMN IF NOT EXISTS status_anterior text;
ALTER TABLE public.ltcat_historico ADD COLUMN IF NOT EXISTS status_novo text;

ALTER TABLE public.ltcat_agentes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ltcat_medicoes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ltcat_agentes, public.ltcat_medicoes FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.ltcat_agentes, public.ltcat_medicoes TO authenticated;
DROP POLICY IF EXISTS ltcat_agentes_leitura ON public.ltcat_agentes;
CREATE POLICY ltcat_agentes_leitura ON public.ltcat_agentes FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.ltcat_acessos a WHERE a.usuario_id = (SELECT auth.uid())));
DROP POLICY IF EXISTS ltcat_medicoes_leitura ON public.ltcat_medicoes;
CREATE POLICY ltcat_medicoes_leitura ON public.ltcat_medicoes FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.ltcat_acessos a WHERE a.usuario_id = (SELECT auth.uid())));

CREATE OR REPLACE FUNCTION public.ltcat_papel_atual()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public AS $$
  SELECT papel FROM public.ltcat_acessos WHERE usuario_id = auth.uid();
$$;
REVOKE ALL ON FUNCTION public.ltcat_papel_atual() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.ltcat_transicao_permitida(p_de text, p_para text, p_justificativa text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path = pg_catalog, public AS $$
DECLARE
  v_just text := btrim(coalesce(p_justificativa, ''));
BEGIN
  IF p_para IS NULL OR p_para NOT IN ('Rascunho','Em conferência','Revisão técnica','Aprovado','Substituído','Arquivado') THEN
    RETURN 'STATUS_INVALIDO';
  END IF;
  IF p_de IS NULL OR btrim(p_de) = '' THEN
    IF p_para IN ('Aprovado','Substituído') THEN RETURN 'STATUS_INICIAL_INVALIDO'; END IF;
    IF p_para = 'Revisão técnica' AND v_just = '' THEN RETURN 'JUSTIFICATIVA_OBRIGATORIA'; END IF;
    RETURN NULL;
  END IF;
  IF p_de = p_para THEN RETURN NULL; END IF;
  IF p_de = 'Rascunho' AND p_para NOT IN ('Em conferência','Revisão técnica','Arquivado') THEN RETURN 'TRANSICAO_NEGADA'; END IF;
  IF p_de = 'Em conferência' AND p_para NOT IN ('Rascunho','Revisão técnica','Arquivado') THEN RETURN 'TRANSICAO_NEGADA'; END IF;
  IF p_de = 'Revisão técnica' AND p_para NOT IN ('Rascunho','Em conferência','Aprovado','Arquivado') THEN RETURN 'TRANSICAO_NEGADA'; END IF;
  IF p_de = 'Aprovado' AND p_para NOT IN ('Substituído','Arquivado') THEN RETURN 'TRANSICAO_NEGADA'; END IF;
  IF p_de = 'Arquivado' AND p_para <> 'Rascunho' THEN RETURN 'TRANSICAO_NEGADA'; END IF;
  IF p_de = 'Substituído' OR p_de NOT IN ('Rascunho','Em conferência','Revisão técnica','Aprovado','Arquivado','Substituído') THEN
    RETURN 'TRANSICAO_NEGADA';
  END IF;
  IF (p_para = 'Revisão técnica' OR p_de = 'Revisão técnica' OR p_de = 'Aprovado') AND v_just = '' THEN
    RETURN 'JUSTIFICATIVA_OBRIGATORIA';
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.ltcat_transicao_permitida(text, text, text) FROM PUBLIC, anon, authenticated;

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
  v_campos := ARRAY['origem','pagina','link','observacoes','medicao_valor','medicao_unidade','medicao_parametro','medicao_tecnica','medicao_instrumento','medicao_serie','medicao_certificado','medicao_validade','grupo_agente']
    || CASE v_tipo
      WHEN 'documento' THEN ARRAY['codigo','revisao','data_avaliacao','data_elaboracao','data_emissao','revisao_programada','responsavel_tecnico','registro_profissional','abrangencia']
      WHEN 'exposicao' THEN ARRAY['local','funcao','descricao','agente','fonte','via','frequencia','data_avaliacao','metodologia','resultado','unidade','criterio','controles']
      ELSE ARRAY['descricao','responsavel','prazo','criterio','evidencia','conferida'] END;
  FOR v_key, v_value IN SELECT key, value FROM jsonb_each(v_dados) LOOP
    IF NOT (v_key = ANY (v_campos)) OR jsonb_typeof(v_value) <> 'string' OR length(v_value #>> '{}') > 12000 THEN
      RAISE EXCEPTION 'CAMPO_INVALIDO' USING ERRCODE = '22023';
    END IF;
    v_text := v_value #>> '{}';
    IF v_text <> '' AND v_key = ANY (ARRAY['data_avaliacao','data_elaboracao','data_emissao','revisao_programada','prazo','medicao_validade']) THEN
      IF v_text !~ '^\d{4}-\d{2}-\d{2}$' THEN RAISE EXCEPTION 'DATA_INVALIDA' USING ERRCODE = '22023'; END IF;
      v_data := v_text::date;
      IF to_char(v_data, 'YYYY-MM-DD') <> v_text THEN RAISE EXCEPTION 'DATA_INVALIDA' USING ERRCODE = '22023'; END IF;
    END IF;
  END LOOP;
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
  IF length(btrim(coalesce(v_dados->>'medicao_unidade', ''))) > 40
     OR length(btrim(coalesce(v_dados->>'medicao_tecnica', ''))) > 200
     OR length(btrim(coalesce(v_dados->>'medicao_instrumento', ''))) > 200
     OR length(btrim(coalesce(v_dados->>'medicao_serie', ''))) > 120
     OR length(btrim(coalesce(v_dados->>'medicao_certificado', ''))) > 120 THEN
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
    -- Limpeza explícita: volta a "não informado", sem inventar ausência de exposição.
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
    INSERT INTO public.ltcat_registros(tipo, titulo, status, prioridade, ghe_id, documento_id, substitui_id, agente_id, grupo_agente, dados, criado_por, atualizado_por)
      VALUES (v_tipo, btrim(p_registro->>'titulo'), p_registro->>'status', p_registro->>'prioridade', v_ghe, v_doc, v_subst, v_agente_id, v_grupo, v_dados, v_uid, v_uid)
      RETURNING * INTO v_novo;
  ELSE
    UPDATE public.ltcat_registros
       SET titulo = btrim(p_registro->>'titulo'), status = p_registro->>'status', prioridade = p_registro->>'prioridade',
           ghe_id = v_ghe, documento_id = v_doc, substitui_id = v_subst, agente_id = v_agente_id, grupo_agente = v_grupo,
           dados = v_dados, versao = versao + 1, atualizado_em = now(), atualizado_por = v_uid
     WHERE id = p_id RETURNING * INTO v_novo;
  END IF;
  IF v_tipo = 'exposicao' AND (
      v_dados ? 'medicao_valor' OR v_dados ? 'medicao_unidade' OR v_dados ? 'medicao_parametro'
      OR v_dados ? 'medicao_tecnica' OR v_dados ? 'medicao_instrumento' OR v_dados ? 'medicao_serie'
      OR v_dados ? 'medicao_certificado' OR v_dados ? 'medicao_validade') THEN
    v_valor_txt := btrim(coalesce(v_dados->>'medicao_valor', ''));
    IF v_valor_txt = '' OR lower(v_valor_txt) IN ('não informado','nao informado','nao_informado') THEN
      v_informado := false;
      v_num := NULL;
    ELSE
      v_num := replace(v_valor_txt, ',', '.')::numeric;
      v_informado := true;
    END IF;
    v_unidade := nullif(btrim(coalesce(v_dados->>'medicao_unidade', '')), '');
    v_parametro := nullif(btrim(coalesce(v_dados->>'medicao_parametro', '')), '');
    v_tecnica := nullif(btrim(coalesce(v_dados->>'medicao_tecnica', '')), '');
    v_instrumento := nullif(btrim(coalesce(v_dados->>'medicao_instrumento', '')), '');
    v_serie := nullif(btrim(coalesce(v_dados->>'medicao_serie', '')), '');
    v_certificado := nullif(btrim(coalesce(v_dados->>'medicao_certificado', '')), '');
    v_validade := nullif(btrim(coalesce(v_dados->>'medicao_validade', '')), '')::date;
    INSERT INTO public.ltcat_medicoes(registro_id, valor_numerico, valor_informado, unidade, parametro, tecnica, instrumento, numero_serie, certificado, validade_calibracao)
      VALUES (v_novo.id, v_num, v_informado, v_unidade, v_parametro, v_tecnica, v_instrumento, v_serie, v_certificado, v_validade)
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
        atualizado_em = now();
  END IF;
  INSERT INTO public.ltcat_historico(registro_id, versao, autor, snapshot, justificativa, status_anterior, status_novo)
    VALUES (v_novo.id, v_novo.versao, v_uid, to_jsonb(v_novo), nullif(v_just, ''), v_status_anterior, v_novo.status);
  RETURN to_jsonb(v_novo);
END;
$$;
REVOKE ALL ON FUNCTION public.salvar_ltcat_registro(uuid, integer, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.salvar_ltcat_registro(uuid, integer, jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.listar_ltcat_acessos()
RETURNS TABLE (usuario_id uuid, pode_editar boolean, papel text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public AS $$
BEGIN
  IF public.ltcat_papel_atual() IS DISTINCT FROM 'administrador' THEN
    RAISE EXCEPTION 'ACESSO_NEGADO' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT a.usuario_id, a.pode_editar, a.papel FROM public.ltcat_acessos a ORDER BY a.usuario_id;
END;
$$;
REVOKE ALL ON FUNCTION public.listar_ltcat_acessos() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.listar_ltcat_acessos() TO authenticated;

CREATE OR REPLACE FUNCTION public.conceder_ltcat_acesso(p_usuario uuid, p_papel text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR public.ltcat_papel_atual() IS DISTINCT FROM 'administrador' THEN
    RAISE EXCEPTION 'ACESSO_NEGADO' USING ERRCODE = '42501';
  END IF;
  IF p_usuario IS NULL OR p_papel NOT IN ('leitor','editor','administrador') THEN
    RAISE EXCEPTION 'ACESSO_INVALIDO' USING ERRCODE = '22023';
  END IF;
  IF p_usuario = v_uid AND p_papel <> 'administrador'
     AND (SELECT count(*) FROM public.ltcat_acessos WHERE papel = 'administrador') = 1 THEN
    RAISE EXCEPTION 'ULTIMO_ADMINISTRADOR' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.ltcat_acessos (usuario_id, papel)
    VALUES (p_usuario, p_papel)
    ON CONFLICT (usuario_id) DO UPDATE SET papel = EXCLUDED.papel;
  RETURN jsonb_build_object('usuario_id', p_usuario, 'papel', p_papel);
END;
$$;
REVOKE ALL ON FUNCTION public.conceder_ltcat_acesso(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.conceder_ltcat_acesso(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.revogar_ltcat_acesso(p_usuario uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR public.ltcat_papel_atual() IS DISTINCT FROM 'administrador' THEN
    RAISE EXCEPTION 'ACESSO_NEGADO' USING ERRCODE = '42501';
  END IF;
  IF p_usuario IS NULL OR NOT EXISTS (SELECT 1 FROM public.ltcat_acessos WHERE usuario_id = p_usuario) THEN
    RAISE EXCEPTION 'ACESSO_INVALIDO' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM public.ltcat_acessos WHERE usuario_id = p_usuario AND papel = 'administrador')
     AND (SELECT count(*) FROM public.ltcat_acessos WHERE papel = 'administrador') = 1 THEN
    RAISE EXCEPTION 'ULTIMO_ADMINISTRADOR' USING ERRCODE = '22023';
  END IF;
  DELETE FROM public.ltcat_acessos WHERE usuario_id = p_usuario;
  RETURN jsonb_build_object('usuario_id', p_usuario, 'revogado', true);
END;
$$;
REVOKE ALL ON FUNCTION public.revogar_ltcat_acesso(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.revogar_ltcat_acesso(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
