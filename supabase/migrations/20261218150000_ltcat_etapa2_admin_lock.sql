-- Correção da condição de corrida na contagem de administradores.
-- Aplica-se DEPOIS de 20261218_ltcat_etapa2.sql (já aplicada em homologação).
-- NÃO reaplicar 20261218_ltcat_etapa2.sql.
-- NÃO aplicar em produção/homologação sem autorização do João.
BEGIN;
SET LOCAL lock_timeout = '5s';

-- ============================================================
-- conceder_ltcat_acesso com serialização por advisory lock
-- ============================================================
CREATE OR REPLACE FUNCTION public.conceder_ltcat_acesso(p_usuario uuid, p_papel text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_qtd_admin integer;
BEGIN
  IF v_uid IS NULL OR public.ltcat_papel_atual() IS DISTINCT FROM 'administrador' THEN
    RAISE EXCEPTION 'ACESSO_NEGADO' USING ERRCODE = '42501';
  END IF;
  IF p_usuario IS NULL OR p_papel IS NULL OR p_papel NOT IN ('leitor','editor','administrador') THEN
    RAISE EXCEPTION 'ACESSO_INVALIDO' USING ERRCODE = '22023';
  END IF;
  -- Serializa transações que mexem com papéis de administrador (chave de 64 bits).
  -- Evita que duas concessões/revogações simultâneas enxerguem o mesmo snapshot.
  PERFORM pg_advisory_xact_lock(hashtext('ltcat'), hashtext('acessos_admin'));
  -- Revalida após adquirir o lock (cobre revogação do autor durante espera pelo lock).
  IF public.ltcat_papel_atual() IS DISTINCT FROM 'administrador' THEN
    RAISE EXCEPTION 'ACESSO_NEGADO' USING ERRCODE = '42501';
  END IF;
  -- Cenário coberto: administradores A e B em paralelo.
  -- Sem lock, ambos leem count=2 e concluem, deixando 0 admins.
  -- Com advisory lock, a segunda transação vê o count já atualizado.
  SELECT count(*) INTO v_qtd_admin FROM public.ltcat_acessos WHERE papel = 'administrador';
  IF p_papel IS DISTINCT FROM 'administrador'
     AND EXISTS (SELECT 1 FROM public.ltcat_acessos WHERE usuario_id = p_usuario AND papel = 'administrador')
     AND v_qtd_admin <= 1 THEN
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

-- ============================================================
-- revogar_ltcat_acesso com serialização por advisory lock
-- ============================================================
CREATE OR REPLACE FUNCTION public.revogar_ltcat_acesso(p_usuario uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_qtd_admin integer;
BEGIN
  IF v_uid IS NULL OR public.ltcat_papel_atual() IS DISTINCT FROM 'administrador' THEN
    RAISE EXCEPTION 'ACESSO_NEGADO' USING ERRCODE = '42501';
  END IF;
  IF p_usuario IS NULL THEN
    RAISE EXCEPTION 'ACESSO_INVALIDO' USING ERRCODE = '22023';
  END IF;
  -- Serializa transações que mexem com papéis de administrador (chave de 64 bits).
  PERFORM pg_advisory_xact_lock(hashtext('ltcat'), hashtext('acessos_admin'));
  -- Revalida após adquirir o lock (cobre revogação do autor durante espera pelo lock).
  IF public.ltcat_papel_atual() IS DISTINCT FROM 'administrador' THEN
    RAISE EXCEPTION 'ACESSO_NEGADO' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.ltcat_acessos WHERE usuario_id = p_usuario) THEN
    RAISE EXCEPTION 'ACESSO_INVALIDO' USING ERRCODE = '22023';
  END IF;
  -- Cenário coberto: revogar último admin em paralelo com outra operação.
  -- Com advisory lock, a segunda transação vê o count já atualizado e nega.
  SELECT count(*) INTO v_qtd_admin FROM public.ltcat_acessos WHERE papel = 'administrador';
  IF EXISTS (SELECT 1 FROM public.ltcat_acessos WHERE usuario_id = p_usuario AND papel = 'administrador')
     AND v_qtd_admin <= 1 THEN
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
