# Pendências e decisões em aberto

[Estado](ESTADO_PROJETO.md) · [Propostas](ROADMAP.md) · [PRs abertos em tempo real](https://github.com/joaoeverton86/app-checklist-seguranca/pulls)

## Estoque de EPI e pedidos separados · aberta em 22/12/2026

**Evidência disponível.** A migration `20261222_epi_estoque_nao_negativo_categoria_compra.sql` está no repositório e ainda não foi aplicada em produção. O painel e o app de campo já classificam e travam pelo frontend, mesmo sem a coluna nova. A confirmação idempotente de claim (`epi_estoque_claims` / `aplicar_delta_estoque_epi`) também depende dessa migration; até lá o campo usa o saldo-base e o saldo pretendido e não reabre claim ambíguo.

**Como concluir.** Revisar a migration, aplicar só com autorização de João e conferir em sessão autenticada: entrega com saldo insuficiente, exclusão com estorno, filtro EPI/Fardamento no catálogo e geração de pedidos separados.

**Registro de conclusão.** Anotar versão, se a migration foi aplicada e o resultado da conferência, sem dados pessoais.

## Validação da prova em uso · aberta em 17/12/2026

**Evidência disponível.** O PDF local foi aprovado por João e a Vercel confirmou o deploy da v303.38. A rede do ambiente devolveu HTTP 403 na tentativa de acessar o painel publicado.

**Como concluir.** Em sessão autorizada, confirmar a versão e conferir uma prova individual e um kit na visualização A4. Verificar margens, identificação nas páginas seguintes, alternativas junto ao enunciado, assinaturas e separação do gabarito. Considerar que a emissão pode registrar atividade. Preferir uma emissão operacional já prevista. Não criar cadastros fictícios em produção.

**Registro de conclusão.** Anotar data, versão, navegador e resultado, sem nomes, matrículas ou PDFs reais. Se houver falha, registrar os passos para reproduzir com dados simulados.

## Decisões de escopo · consulta de 17/12/2026

| Item | Situação na consulta | Próxima decisão |
| --- | --- | --- |
| [PR #55](https://github.com/joaoeverton86/app-checklist-seguranca/pull/55) | Aberto, ambiente Docker e SSH do Orca | Avaliar separadamente a necessidade e os acessos antes da integração. |
| [PR #1](https://github.com/joaoeverton86/app-checklist-seguranca/pull/1) | Rascunho antigo com gate `app_metadata` | Obsoleto frente ao login atual. A Fase A segue em convivência curta no painel, com `painel_usuarios`/`painel_perfis`. Encerrar o rascunho depois da revisão desta entrega. |

## Etapa C1 · autenticação do app de campo · aberta em 23/12/2026

**Evidência disponível.** A v303.60 corrige a revisão da C1: recuperação inválida, sessão visual após senha nova, cor do erro de login e `signOut` local em toda limpeza do painel. A v303.59 coloca o login do campo em e-mail e senha Auth, mantém a matrícula como ponte de 3 a 5 dias e preserva a fila offline se a sessão expirar. SMTP e URLs de redirect do Auth para a raiz do app ainda precisam de conferência no painel do Auth. RLS do campo continua para a C2.

**Como concluir.** Revisar o PR, homologar no preview: login por e-mail, fallback por matrícula, definir/recuperar senha, uso offline, retorno da internet com fila pendente e logout do painel sem derrubar o celular. Confirmar no Auth a URL de retorno `https://app-checklist-seguranca.vercel.app/`. Não aplicar C2 nem alterar o banco nesta etapa.

**Registro de conclusão.** Anotar versão, resultado da homologação e se o e-mail de recuperação chegou, sem senhas nem dados pessoais.

## Fase A · autenticação do painel · aberta em 22/12/2026

**Evidência disponível.** A v303.58 isola a sessão do painel, remove o atalho `TESTE`, deixa de salvar senha e oferece recuperação Auth, com pausa do painel no retorno do link. O login por matrícula permanece como ponte. Natan e Amanda ainda precisam definir senha Auth. O e-mail da conta de Saúde segue não confirmado no Auth. SMTP e URLs de redirect do Auth não foram conferidos nesta etapa.

**Como concluir.** Revisar o PR, homologar login por matrícula, login por e-mail, recuperação e o aviso de sessão Auth pendente. Confirmar no painel do Auth as URLs de retorno do `/dashboard/` e o envio de e-mail. Só então planejar o corte do login legado. RLS permanece para as Fases B e C.

**Registro de conclusão.** Anotar versão, resultado da homologação e se o e-mail de recuperação chegou, sem senhas nem dados pessoais.

Reconsultar o GitHub antes de agir. Esses PRs não fazem parte da entrega documental. A falha de simulação dos extintores foi resolvida no [PR #56](CHANGELOG.md).

Ao abrir um item, registre evidência, impacto, próximo passo e como confirmar a resolução. Inclua responsável e prazo apenas quando acordados. Ao concluir, registre o resultado na entrega correspondente e retire o item da lista ativa.

## LTCAT etapas 1 e 2 · branch local · v303.43 · 18/12/2026

Fases 1 e 2 na branch `cursor/ltcat-fases-1-2-0307`, PR #59 em rascunho. A migração `20261218_ltcat_etapa2.sql` foi aplicada em 18/12/2026 só em `sst-homologacao-ltcat`. Produção permanece sem essa migração. A conta de homologação que já editava foi promovida a administrador em 18/12/2026. A bancada local conferiu o login em 375 px e 1280 px. Uma transação revertida confirmou as regras de status, conflito, acesso, agente da lista e medição não informada; os 6 registros anteriores permaneceram. Falta a entrada manual com a senha da conta fictícia e o celular real. Ver [LTCAT_ETAPA2.md](dashboard/LTCAT_ETAPA2.md).

## LTCAT etapa 1 · PR #58 em rascunho · v303.42 · 18/12/2026

Implementação e testes locais concluídos; fluxo autenticado exercitado no Supabase gratuito separado. Produção preservada. Ver [escopo, evidências e continuidade](dashboard/LTCAT_ETAPA1.md).

Revisão independente identificou navegação vazia, reenvio após HTTP 504 e busca persistente entre usuários; correções locais e testes de regressão na v303.41. Pendentes: nova revisão das correções, teste integrado no painel e celular real. Envio da branch e atualização do PR autorizados por João; merge e produção continuam pendentes. Não publicar ou migrar produção automaticamente. A primeira cópia local foi perdida em manutenção; código reconstruído e verificações repetidas, com pacote de continuidade separado.

Atualização LTCAT v303.42: corrigidos grupo Segurança, mensagens SQLSTATE em HTTP 500 e recarga na troca de identidade com proteção contra finalizações antigas. Revisão Grok recebida, ajustes cobertos por testes locais. Antes de testar no preview, isolar a configuração: o painel contém Supabase de produção no código estático; inspeção autenticada do deployment bloqueada por 401. Nenhuma gravação de teste permitida no preview sem comprovar o destino. Definir administrador autorizado para liberações manuais em `ltcat_acessos`; não há tela de concessão nesta etapa.

LTCAT: bancada integrada real pronta e testada estruturalmente, com destino exclusivo no Supabase separado. Ver [roteiro de homologação](dashboard/HOMOLOGACAO_LTCAT.md). Entrada manual concluída e fluxo principal integrado confirmado: cadastro, edição, histórico, vínculos e conflito. A recarga completa da página voltou ao login; investigar persistência de sessão na bancada e validar troca real de contas sem transportar credenciais. Check local: 48/48 arquivos. Não confundir a bancada com o preview Vercel, cujo isolamento permanece não comprovado.
