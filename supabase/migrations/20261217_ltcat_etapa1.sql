-- MINUTA PARA HOMOLOGAÇÃO. Não aplicada automaticamente por esta entrega.
-- Escopo exclusivo LTCAT: nenhum dado ou política de tabela legada é alterado.
-- Acesso fechado: administrador deve liberar UIDs reais em ltcat_acessos após homologação.
BEGIN;
SET LOCAL lock_timeout = '5s';
CREATE TABLE public.ltcat_acessos (
  usuario_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE RESTRICT,
  pode_editar boolean NOT NULL DEFAULT false
);
ALTER TABLE public.ltcat_acessos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ltcat_acessos FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.ltcat_acessos TO authenticated;
GRANT ALL ON public.ltcat_acessos TO service_role;
CREATE POLICY ltcat_acesso_proprio ON public.ltcat_acessos FOR SELECT TO authenticated USING (usuario_id = (SELECT auth.uid()));

CREATE TABLE public.ltcat_registros (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo text NOT NULL CHECK (tipo IN ('documento','exposicao','pendencia')),
  titulo text NOT NULL CHECK (length(btrim(titulo)) BETWEEN 1 AND 200),
  status text NOT NULL CHECK (status IN ('Rascunho','Em conferência','Revisão técnica','Arquivado')),
  prioridade text NOT NULL CHECK (prioridade IN ('Baixa','Média','Alta')),
  ghe_id text,
  documento_id uuid REFERENCES public.ltcat_registros(id) ON DELETE RESTRICT,
  dados jsonb NOT NULL CHECK (jsonb_typeof(dados) = 'object'),
  versao integer NOT NULL DEFAULT 1 CHECK (versao > 0),
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  criado_por uuid NOT NULL REFERENCES auth.users(id),
  atualizado_por uuid NOT NULL REFERENCES auth.users(id)
);
CREATE INDEX ltcat_registros_tipo ON public.ltcat_registros(tipo);
CREATE TABLE public.ltcat_historico (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  registro_id uuid NOT NULL REFERENCES public.ltcat_registros(id) ON DELETE RESTRICT,
  versao integer NOT NULL,
  em timestamptz NOT NULL DEFAULT now(),
  autor uuid NOT NULL REFERENCES auth.users(id),
  snapshot jsonb NOT NULL,
  UNIQUE(registro_id, versao)
);
ALTER TABLE public.ltcat_registros ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ltcat_historico ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ltcat_registros, public.ltcat_historico FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.ltcat_registros, public.ltcat_historico TO authenticated;
CREATE POLICY ltcat_registros_leitura ON public.ltcat_registros FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.ltcat_acessos a WHERE a.usuario_id = (SELECT auth.uid())));
CREATE POLICY ltcat_historico_leitura ON public.ltcat_historico FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.ltcat_acessos a WHERE a.usuario_id = (SELECT auth.uid())));

CREATE FUNCTION public.salvar_ltcat_registro(p_id uuid, p_versao integer, p_registro jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_atual public.ltcat_registros%ROWTYPE;
  v_novo public.ltcat_registros%ROWTYPE;
  v_dados jsonb := p_registro->'dados';
  v_tipo text := p_registro->>'tipo';
  v_ghe text := nullif(btrim(p_registro->>'ghe_id'), '');
  v_doc uuid := nullif(p_registro->>'documento_id', '')::uuid;
  v_key text;
  v_value jsonb;
  v_text text;
  v_data date;
  v_campos text[];
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (SELECT 1 FROM public.ltcat_acessos WHERE usuario_id=v_uid AND pode_editar IS TRUE) THEN
    RAISE EXCEPTION 'ACESSO_NEGADO' USING ERRCODE='42501';
  END IF;
  IF p_registro IS NULL OR jsonb_typeof(p_registro) <> 'object' OR octet_length(p_registro::text)>100000
    OR v_tipo IS NULL OR v_tipo NOT IN ('documento','exposicao','pendencia')
    OR coalesce(length(btrim(p_registro->>'titulo')),0) NOT BETWEEN 1 AND 200
    OR coalesce(p_registro->>'status','') NOT IN ('Rascunho','Em conferência','Revisão técnica','Arquivado')
    OR coalesce(p_registro->>'prioridade','') NOT IN ('Baixa','Média','Alta')
    OR v_dados IS NULL OR jsonb_typeof(v_dados)<>'object' THEN
    RAISE EXCEPTION 'REGISTRO_INVALIDO' USING ERRCODE='22023';
  END IF;
  v_campos := ARRAY['origem','pagina','link','observacoes'] || CASE v_tipo
    WHEN 'documento' THEN ARRAY['codigo','revisao','data_avaliacao','data_elaboracao','data_emissao','revisao_programada','responsavel_tecnico','registro_profissional','abrangencia']
    WHEN 'exposicao' THEN ARRAY['local','funcao','descricao','agente','fonte','via','frequencia','data_avaliacao','metodologia','resultado','unidade','criterio','controles']
    ELSE ARRAY['descricao','responsavel','prazo','criterio','evidencia','conferida'] END;
  FOR v_key,v_value IN SELECT key,value FROM jsonb_each(v_dados) LOOP
    IF NOT (v_key=ANY(v_campos)) OR jsonb_typeof(v_value)<>'string' OR length(v_value#>>'{}')>12000 THEN
      RAISE EXCEPTION 'CAMPO_INVALIDO' USING ERRCODE='22023';
    END IF;
    v_text := v_value#>>'{}';
    IF v_text<>'' AND v_key=ANY(ARRAY['data_avaliacao','data_elaboracao','data_emissao','revisao_programada','prazo']) THEN
      IF v_text !~ '^\d{4}-\d{2}-\d{2}$' THEN RAISE EXCEPTION 'DATA_INVALIDA' USING ERRCODE='22023'; END IF;
      v_data := v_text::date;
      IF to_char(v_data,'YYYY-MM-DD')<>v_text THEN RAISE EXCEPTION 'DATA_INVALIDA' USING ERRCODE='22023'; END IF;
    END IF;
  END LOOP;
  IF coalesce(v_dados->>'pagina','')<>'' AND (v_dados->>'pagina' !~ '^[1-9][0-9]*$') THEN
    RAISE EXCEPTION 'PAGINA_INVALIDA' USING ERRCODE='22023';
  END IF;
  IF coalesce(v_dados->>'link','')<>'' AND (v_dados->>'link' !~* '^https?://[^/@[:space:]]+([/?#][^[:space:]]*)?$') THEN
    RAISE EXCEPTION 'LINK_INVALIDO' USING ERRCODE='22023';
  END IF;
  IF coalesce(v_dados->>'data_emissao','')<>'' AND coalesce(v_dados->>'data_elaboracao','')<>'' AND v_dados->>'data_emissao'<v_dados->>'data_elaboracao' THEN
    RAISE EXCEPTION 'DATAS_DIVERGENTES' USING ERRCODE='22023';
  END IF;
  IF v_tipo='pendencia' THEN
    IF coalesce(v_dados->>'conferida','Não') NOT IN ('Sim','Não') THEN RAISE EXCEPTION 'CONFERENCIA_INVALIDA' USING ERRCODE='22023'; END IF;
    IF v_dados->>'conferida'='Sim' AND (coalesce(btrim(v_dados->>'criterio'),'')='' OR coalesce(btrim(v_dados->>'evidencia'),'')='') THEN
      RAISE EXCEPTION 'CONFERENCIA_SEM_EVIDENCIA' USING ERRCODE='22023';
    END IF;
  END IF;
  IF p_id IS NOT NULL THEN
    SELECT * INTO v_atual FROM public.ltcat_registros WHERE id=p_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'REGISTRO_NAO_ENCONTRADO' USING ERRCODE='P0002'; END IF;
    IF p_versao IS NULL OR p_versao<>v_atual.versao THEN RAISE EXCEPTION 'CONFLITO_CONCORRENCIA' USING ERRCODE='40001'; END IF;
    IF v_atual.tipo<>v_tipo THEN RAISE EXCEPTION 'TIPO_IMUTAVEL' USING ERRCODE='22023'; END IF;
  ELSIF p_versao IS NOT NULL THEN
    RAISE EXCEPTION 'VERSAO_INVALIDA' USING ERRCODE='22023';
  END IF;
  IF v_doc IS NOT NULL AND (v_tipo='documento' OR NOT EXISTS (SELECT 1 FROM public.ltcat_registros WHERE id=v_doc AND tipo='documento')) THEN
    RAISE EXCEPTION 'DOCUMENTO_INVALIDO' USING ERRCODE='22023';
  END IF;
  -- Sem FK ou escrita no catálogo legado; valida vínculos novos e preserva os anteriores.
  IF v_ghe IS NOT NULL AND v_ghe IS DISTINCT FROM v_atual.ghe_id AND NOT EXISTS (SELECT 1 FROM public.ghe_catalogo WHERE id=v_ghe) THEN
    RAISE EXCEPTION 'GHE_INVALIDO' USING ERRCODE='22023';
  END IF;
  IF p_id IS NULL THEN
    INSERT INTO public.ltcat_registros(tipo,titulo,status,prioridade,ghe_id,documento_id,dados,criado_por,atualizado_por)
      VALUES(v_tipo,btrim(p_registro->>'titulo'),p_registro->>'status',p_registro->>'prioridade',v_ghe,v_doc,v_dados,v_uid,v_uid) RETURNING * INTO v_novo;
  ELSE
    UPDATE public.ltcat_registros SET titulo=btrim(p_registro->>'titulo'),status=p_registro->>'status',prioridade=p_registro->>'prioridade',ghe_id=v_ghe,documento_id=v_doc,dados=v_dados,
      versao=versao+1,atualizado_em=now(),atualizado_por=v_uid WHERE id=p_id RETURNING * INTO v_novo;
  END IF;
  INSERT INTO public.ltcat_historico(registro_id,versao,autor,snapshot) VALUES(v_novo.id,v_novo.versao,v_uid,to_jsonb(v_novo));
  RETURN to_jsonb(v_novo);
END;
$$;
REVOKE ALL ON FUNCTION public.salvar_ltcat_registro(uuid,integer,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.salvar_ltcat_registro(uuid,integer,jsonb) TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;


