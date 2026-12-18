# LTCAT — etapas 1 e 2, candidata v303.43

Situação em 18/12/2026: branch `cursor/ltcat-fases-1-2-0307`, PR #59 em rascunho sobre `feat/ltcat-etapa1`. Sem merge e sem deploy. A migração da etapa 2 foi aplicada neste dia somente em `sst-homologacao-ltcat` (`aopcnutzorzuyenzjbsk`), depois da autorização do João. `segtrab` não foi alterado.

## O que a tela passa a fazer

1. Abrir um documento mostra as exposições e as pendências vinculadas, com botões para ir de um registro ao outro.
2. O histórico deixa de mostrar JSON. Cada versão lista o que mudou (antes → depois), quem alterou, quando e a justificativa, quando houver.
3. O formulário está em seções. Os campos ainda vazios aparecem em "Campos a conferir", com atalho até o controle.
4. O painel troca os contadores soltos por alertas: revisão programada vencida ou nos próximos 30 dias, pendência atrasada ou sem evidência, datas incoerentes, calibração vencida ou anterior à avaliação, medição e campos críticos não informados, e um agrupamento por GHE e agente.
5. Com a etapa 2 ativa no banco, a exposição usa o GHE do catálogo existente, o agente da lista controlada e a medição estruturada (valor, unidade, parâmetro NHO/NR-15/ACGIH, técnica, instrumento, série, certificado e validade). Vazio significa não informado. Não significa ausência de exposição e não gera enquadramento.
6. As situações passam a incluir Aprovado e Substituído. Entrar ou sair de Revisão técnica, e sair de Aprovado, exige justificativa. Um registro novo não nasce aprovado nem substituído. A mesma matriz está no cliente e na função `ltcat_transicao_permitida`.
7. Administrador do LTCAT vê "Administrar acessos" para conceder ou revogar leitor, editor e administrador. O último administrador não pode ser removido por essa tela.

Continua fora desta entrega: laudo assinado, conclusão legal, envio ao eSocial, importação de PDF e anexo. O catálogo GHE só é consultado.

## Migração

Arquivo: `supabase/migrations/20261218_ltcat_etapa2.sql`.

Foi executada em 18/12/2026 em `sst-homologacao-ltcat`, depois de `20261217_ltcat_etapa1.sql`. Não altera `ghe_catalogo` nem tabelas legadas. Não repetir em `segtrab` sem nova autorização.

A minuta acrescenta papel em `ltcat_acessos`, catálogo `ltcat_agentes`, colunas de vínculo e agente em `ltcat_registros`, tabela `ltcat_medicoes` e colunas de justificativa no histórico. RLS permanece ativo. `anon` não recebe privilégio. Escrita segue só por funções `SECURITY DEFINER` com `search_path` fixo. A gravação continua recusando versão desatualizada (`40001`) sem sobrescrever.

O catálogo de agentes é vocabulário de classificação (ruído, poeiras, vírus e equivalentes). Não é exposição do canteiro nem conclusão de laudo.

### Primeiro administrador

A tela de acessos só funciona depois que existe um administrador. Enquanto não houver, a concessão inicial continua manual, por um papel que ignore RLS (editor SQL do projeto), nunca pelo anon e nunca pela própria pessoa se concedendo:

```sql
INSERT INTO public.ltcat_acessos (usuario_id, papel)
VALUES ('00000000-0000-0000-0000-000000000000', 'administrador');
```

Trocar o UUID pelo UID real da conta Auth. O gatilho grava `pode_editar`. Registrar ambiente, UID, papel, quem aprovou e a data, sem senha. As concessões seguintes podem usar a tela. Quem já era editor na etapa 1 permanece editor; quem só lia permanece leitor.

Na homologação, em 18/12/2026, a única conta que já editava foi promovida a administrador, para a tela de acessos aparecer. Nenhuma conta de produção foi alterada. O UID não entra neste documento.

Se a coluna `papel` ou a tabela de agentes ainda não existir, o módulo volta ao cadastro da etapa 1 e avisa que a etapa 2 não está ativa. Não apaga registro antigo.

## Migração corretiva — advisory lock em administradores

Arquivo: `supabase/migrations/20261218150000_ltcat_etapa2_admin_lock.sql`.

Aplica-se DEPOIS de `20261218_ltcat_etapa2.sql` já aplicada em homologação. NÃO reaplicar a etapa2. Não altera `ghe_catalogo` nem tabelas legadas.

A minuta redefine `public.conceder_ltcat_acesso(uuid, text)` e `public.revogar_ltcat_acesso(uuid)` validando permissão/parâmetros antes do lock, adquirindo `pg_advisory_xact_lock(hashtext('ltcat'), hashtext('acessos_admin'))` (chave de 64 bits) e revalidando `ltcat_papel_atual()` após o lock antes da contagem de administradores. Isso serializa transações simultâneas: se dois administradores A e B revogarem/rebaixarem em paralelo, a segunda transação vê o `count` já atualizado e levanta `ULTIMO_ADMINISTRADOR` (`22023`) quando a operação deixaria o módulo sem admin.

O check de último administrador passou a valer para QUALQUER administrador sendo rebaixado (`p_papel IS DISTINCT FROM 'administrador'` quando o alvo já é admin e `count(*) <= 1`) ou revogado (`count(*) <= 1`). A verificação anterior limitava-se ao autor da chamada.

Atributos de segurança preservados: `REVOKE ALL`, `GRANT EXECUTE ... TO authenticated`, `SECURITY DEFINER`, `SET search_path = pg_catalog, public` e `NOTIFY pgrst, 'reload schema'`.

## Sessão

A bancada grava `active_session` a partir do token do Supabase Auth antes do `DOMContentLoaded`, remove o `init()` do painel para não carregar as outras áreas no banco incompleto, e apaga as duas chaves no sair. Recarga e segunda aba reaproveitam o token. Token vencido não reabre o painel.

No produto, matrícula em `active_session` sem sessão Auth recebe um aviso dentro do LTCAT. A tela não apaga a matrícula nem chama `signOut`. Quem não tem e-mail continua no restante do painel.

## Evidências e limites

Testes locais cobrem sessão (login, recarga, segunda aba, sair e token vencido), transições, medição, alertas, detalhe, diff do histórico, acessos e o contrato da migração. Não houve execução do SQL em Postgres nesta entrega, nem celular real, nem Auth/API reais desta rodada.

Pendências de validação manual: aplicar a minuta só na homologação autorizada, conferir a bancada no navegador (reload e segunda aba) e repetir o fluxo em um aparelho de 375 px. O iframe `/mobile` não substitui o celular.

Aviso esperado do advisor: funções `SECURITY DEFINER` executáveis por `authenticated`. Elas exigem `auth.uid()` e papel de administrador ou de editor, usam `search_path` fixo e não estão liberadas para `anon`. O aviso não foi escondido.
