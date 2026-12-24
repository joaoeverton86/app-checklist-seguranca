# Retomar o App Checklist Segurança

[Início](README.md) · [Pendências](PENDENCIAS.md) · [Roadmap](ROADMAP.md) · [Histórico](CHANGELOG.md) · [Arquitetura](ARQUITETURA.md)

## Última entrega em revisão em 23/12/2026

**Painel e app de campo v303.66** · redução de egress do Supabase (checklists, fotos base64, tabelas grandes e revisão Bugbot)

- `app.js` deixa de gravar e enviar `fotoBase64`/`fotoBlob` em `checklists.items` (mantendo a foto na store `fotos` do IndexedDB via `fotoLocalId` e `fotoUrl`), passa a sincronizar `checklists` de forma incremental sem `items`/assinaturas com revalidação leve dos cabeçalhos a cada 60 min, protege edições de metadados e reinspeção offline via `PATCH` apenas de cabeçalho (nunca sobrescrevendo `items`, assinaturas ou `nao_conformidades`), preserva `stats` quando há apenas `nc_import_*` e busca detalhe/assinaturas sob demanda ao abrir detalhe, reinspecionar ou gerar PDF (com aviso claro quando aberto offline sem detalhe prévio).
- Painel (`dashboard.js`, `placar_lideres.js`, `ergonomia_periculosidade_pgr.js`) carrega `checklists` sem `items`/assinaturas com cache IDB (60 min), busca incremental no auto-refresh e revalidação leve completa a cada 60 min (capturando edições e exclusões), respeita `REFRESH_INTERVAL_MS` no `visibilitychange`, alimenta o gráfico Top 10 NCs por `nao_conformidades` leve e carrega detalhe/assinaturas sob demanda ao expandir histórico ou gerar PDF/arquivar no Drive.
- `treinamentos_realizados`, `treinamentos_status`, `dds_realizados` e `epi_entregas` trocam `select=*` por listas explícitas enxutas (omitindo colunas de sessão repetidas e `assinatura` PNG de EPI na carga geral, buscando-as sob demanda na sessão, CSV, dossiê e Ficha de EPI). Módulo LTCAT não alterado.
- Banco em produção (23/12/2026): `painel_refresh_minutos` ajustado para `30` e `fotoBase64`/`fotoBlob` removidos dos 9 checklists antigos (`restantes_com_base64 = 0`), preservando `fotoUrl` e `fotoLocalId`.
- Cache-busters: `dashboard.js?v=303.66`, `modules/epi_estoque.js?v=303.17`, `modules/ergonomia_periculosidade_pgr.js?v=296.2`, `modules/treinamentos_ddsma.js?v=303.21`, `placar_lideres.js?v=295.1`, `app.js?v=238`, service worker `cache-v242`.

## Entrega anterior em revisão em 23/12/2026

**Painel e app de campo v303.64** · recusa de identidade no login do campo

- Se a consulta online concluir que o colaborador não pode entrar, o cache local não reabre o login.
- Cache-busters: `dashboard.js?v=303.64`, `app.js?v=236`, `auth-campo.js?v=303.64`, service worker `cache-v240`.

## Entrega anterior em revisão em 23/12/2026

**Painel e app de campo v303.63** · correções da segunda revisão da Etapa C2

- O login do campo recusa colaborador cujo `auth_user_id` pertence a outra conta, inclusive no cache local.
- Perfil convidado com “Admin” no nome não sincroniza `colaboradores_checklist`.
- Se o e-mail de senha falhar no cadastro de conta já existente, o painel não diz que o link foi enviado.
- Cache-busters: `dashboard.js?v=303.63`, `modules/epi_estoque.js?v=303.16`, `app.js?v=235`, `auth-campo.js?v=303.63`, service worker `cache-v239`.

## Entrega anterior em revisão em 23/12/2026

**Painel e app de campo v303.62** · correções da revisão da Etapa C2

- O login do painel busca o colaborador interno só por `auth_user_id`. Admin interno abre todas as abas e ignora convite restrito em `painel_usuarios`. Técnico sem convite entra como colaborador; se houver perfil restrito ativo, vale o convite.
- Falha ao ler `painel_usuarios` interrompe o login, em vez de ampliar o acesso.
- A sessão restaurada do painel confere o usuário Auth e espera o `signOut` local antes de liberar um login novo.
- Troca de nível só confirma sucesso se o servidor devolver a linha alterada. Sync de checklist do admin não trata 401 como sucesso.
- Cache-busters: `dashboard.js?v=303.62`, `modules/epi_estoque.js?v=303.15`, `modules/efetivo_ferias.js?v=303.4`, `app.js?v=234`, `auth-campo.js?v=303.62`, service worker `cache-v238`.

## Entrega anterior em revisão em 23/12/2026

**Painel e app de campo v303.61** · Etapa C2: login só com e-mail e senha Auth

- O app de campo e o painel entram apenas com e-mail e senha do Supabase Auth. A ponte temporária por matrícula e o aviso de convivência saíram das duas telas.
- Continua o botão **Definir ou recuperar senha**. O logout do painel permanece `signOut({ scope: 'local' })`.
- Se a sessão expirar, a fila offline do campo permanece no IndexedDB e o técnico entra de novo com e-mail e senha.
- Gravações de `epi_estoque` e a gestão de colaboradores no painel usam o JWT autenticado. Sync de `colaboradores_checklist` a partir do efetivo só ocorre para administrador; 403/42501 de não-admin não quebra a tela.
- Cache-busters: `dashboard.js?v=303.61`, `modules/epi_estoque.js?v=303.14`, `modules/efetivo_ferias.js?v=303.3`, `modules/ghe_os.js?v=303.8`, `app.js?v=233`, `auth-campo.js?v=303.61`, service worker `cache-v237`.
- RLS, Auth remoto e produção não foram alterados neste PR.

## Entrega anterior em revisão em 23/12/2026

**Painel e app de campo v303.60** · correções da revisão da Etapa C1

- Link de recuperação inválido ou já usado mostra aviso e permite voltar ao login.
- Depois de definir a senha, a sessão visual anterior é encerrada e o técnico entra de novo com e-mail.
- Erro de login volta a aparecer em vermelho depois da mensagem verde de senha definida.
- Toda limpeza Auth do painel usa `signOut({ scope: 'local' })`, inclusive quando o logout cruza a sincronização em segundo plano.
- Cache-busters: `dashboard.js?v=303.60`, `app.js?v=232`, `auth-campo.js?v=303.60`, service worker `cache-v236`.

## Entrega anterior em revisão em 23/12/2026

**Painel e app de campo v303.59** · Etapa C1 de autenticação do campo em convivência curta

- O app de campo passa a priorizar login por e-mail e senha no Supabase Auth (`signInWithPassword`), com `supabase-js` vendorizado em `supabase.min.js` e cache no service worker (`cache-v235`).
- A sessão Auth do campo fica em `sb-campo-auth-token`, isolada da chave padrão usada pelo painel. Consultas e upload de fotos `nc-fotos` enviam o JWT quando essa sessão está ativa.
- O login por matrícula permanece só como ponte temporária, com aviso discreto. O autocadastro público saiu da tela. A recuperação usa `resetPasswordForEmail` e trata o retorno `PASSWORD_RECOVERY` / `type=recovery`.
- A sincronização inicial espera a sessão. Se o token expirar e a renovação falhar, o envio pausa, a fila do IndexedDB permanece e o técnico precisa entrar de novo para sincronizar.
- O logout do painel usa `signOut({ scope: 'local' })`, para sair no computador sem derrubar a sessão do mesmo usuário no celular.
- RLS, Auth remoto e produção não foram alterados nesta etapa. Cache-busters: `dashboard.js?v=303.59`, `app.js?v=231`, `auth-campo.js?v=303.59`.

## Entrega anterior em revisão em 22/12/2026

**Painel v303.58** · correções da revisão da Fase A

- O retorno do link de recuperação Auth é capturado antes do cliente consumir o hash, e o painel pausa a sessão visual anterior até a nova senha ser definida.
- O aviso de convivência some quando a sincronização Auth termina depois do limite de 8 segundos.
- O bloco de notas do painel só reage a `dashboard_session`. Login ou logout do app de campo em outra aba não descarta o editor.
- Cache-busters: `dashboard.js?v=303.58`, `modules/bloco_anotacoes.js?v=2.2`. App de campo, RLS e produção continuam inalterados.

## Entrega anterior em revisão em 22/12/2026

**Painel v303.57** · Fase A de autenticação do painel em convivência curta

- O painel passa a gravar a sessão visual em `dashboard_session`, separada de `active_session` do app de campo. Login no celular no mesmo navegador não abre mais o painel.
- O atalho `TESTE` foi removido. A opção de lembrar login guarda só matrícula ou e-mail e apaga senha antiga salva no navegador.
- O login legado por matrícula continua como ponte temporária. Se a sessão do Supabase Auth não for confirmada, o painel mostra aviso e oferece definir ou recuperar a senha Auth.
- O painel ganhou envio de link `resetPasswordForEmail` e tela para definir a nova senha quando o link de recuperação volta ao `/dashboard/`.
- App de campo, RLS, Edge Functions e contas de produção não foram alterados. Cache-busters: `dashboard.js?v=303.57`, `modules/ltcat.js?v=1.10`, `modules/epi_estoque.js?v=303.13`, `modules/bloco_anotacoes.js?v=2.1`.
- Testes isolados cobrem remoção do atalho, limpeza de senha, isolamento da sessão e o fluxo de recuperação. Isso não equivale a login autenticado em produção nem a confirmação de SMTP/redirect do Auth.

## Entrega anterior em revisão em 22/12/2026

**Painel v303.56** · sugestão de compras de EPI em ordem alfabética

- A lista **Requisição / Sugestão de Compras (Ponto de Pedido)** passa a ordenar os itens pela descrição técnica, em português, sem diferenciar maiúsculas/minúsculas nem acentos, com ordem natural de números e tamanhos. Empate usa tamanho, CA e ID.
- A mesma ordem vale ao adicionar item manual, na impressão dos pedidos separados e na geração das RMs separadas. Continuam as regras de EPI × Fardamento, fardamento de eletricista como EPI, quantidades, cobertura, custo e saldo não negativo.
- Cache-busters desta entrega: `dashboard.js?v=303.56`, `modules/epi_estoque.js?v=303.12`.
- Testes isolados cobrem a ordenação e a preservação da separação EPI/Fardamento. Isso não equivale a sessão autenticada em produção.

## Entrega anterior em revisão em 22/12/2026

**Painel v303.55** · estoque de EPI sem saldo negativo e pedidos de compra separados entre EPI e Fardamento

- Entrega no painel bloqueia quantidade maior que o saldo, saldo zero ou item sem linha em `epi_estoque`, com mensagem do saldo disponível. Exclusão de entrega operacional estorna o saldo. Correção direta de estoque recusa valor negativo. A tela e os relatórios passam a exibir saldo nunca abaixo de zero.
- App de campo valida o saldo antes de gravar a entrega, desconta `epi_estoque` e estorna na exclusão. O cache do aplicativo de campo sobe para `cache-v234`.
- Catálogo ganha classificação de compra EPI × Fardamento, com filtro e ajuste no cadastro. Fardamento de eletricista (RF / anti-chamas / NR-10) permanece EPI. Uniforme operacional/ADM comum é Fardamento.
- Sugestão de compras, impressão e requisições separam Pedido de EPI e Pedido de Fardamento. A tela de compras identifica o tipo e impede misturar os dois no mesmo pedido. As 56 requisições existentes continuam legíveis; a RM 026 histórica mista aparece como mista, sem reescrita automática.
- Migration `supabase/migrations/20261222_epi_estoque_nao_negativo_categoria_compra.sql` está só no repositório, para revisão. Não foi aplicada em produção.
- Cache-busters desta entrega: `dashboard.js?v=303.55`, `modules/epi_estoque.js?v=303.11`, `modules/ambiental_compras_hht.js?v=303.9`, `modules/relatorio_sms_nc.js?v=303.7`.
- Revisão do Bugbot: estorno só ocorre se a entrega tiver baixado estoque, inclusive nas entregas antigas do painel sem marca de baixa; gravação e exclusão desfazem o estoque se a outra ponta falhar; o app de campo preserva claim não confirmado, reenvia o mesmo `claim_id` quando a confirmação ainda não apareceu e, depois da migration, confirma a baixa por claim idempotente.
- Testes isolados cobrem bloqueio de entrega, estorno, classificação e separação de pedidos. Isso não equivale a sessão autenticada nem a aplicação da migration em produção.

## Entrega anterior em revisão em 22/12/2026

**Painel v303.51** · recuperação dos PRs [#62](https://github.com/joaoeverton86/app-checklist-seguranca/pull/62) e [#64](https://github.com/joaoeverton86/app-checklist-seguranca/pull/64) sobre a `main` que já traz o filtro de Treinamentos (`55795da8`)

- O force-push de 20/12/2026 (`55795da8`, filtro `planejado/todos` no lote do cronograma) tirou da `main` o LTCAT do PR #62 e o módulo de Documentos do PR #64. Esta entrega reúne as três frentes sem descartar nenhuma.
- LTCAT (PR #62): falha ao ler `ltcat_medicoes` avisa e bloqueia salvar exposição existente; validação de quantidade aceita texto numérico e cobre objeto, mapa e `qtd`; JSON legado, inclusive com campo em branco, deixa de ser tratado como mapa de quantidades.
- Documentos (PR #64): lista mestra em tabela com nome, código, área/setor, formulário, número, status, revisão e ações. Busca livre, chips de área, filtro de formulário e ordenação. Editar abre modal com os campos já existentes e a matriz de revisões. O salvamento continua em `documentos_controle`. Emissões e revisões e os geradores que leem `codigoRevisaoDocumento()` permanecem iguais. O filtro de área volta para Todas quando a área some após um salvamento; sair de Documentos fecha o modal e libera a rolagem da página. Sem migration.
- Treinamentos: o lote do cronograma continua com o filtro `planejado/todos`, o aviso de itens já lançados e os badges de status.
- Cache-busters desta reunião: `dashboard.js?v=303.51`, `modules/ltcat.js?v=1.9`, `modules/documentos_brigada.js?v=295.5`, `modules/treinamentos_ddsma.js?v=303.20`, `dashboard.css?v=296.4`.
- A verificação local desta reunião aprovou 117 arquivos de sintaxe, 54 arquivos de teste, 25 módulos no lint (0 ocorrências) e versionamento (`v303.51` / `modules/ltcat.js?v=1.9` / `modules/documentos_brigada.js?v=295.5` / `modules/treinamentos_ddsma.js?v=303.20` / `dashboard.css?v=296.4`). Os testes isolados usam mocks e não equivalem a sessão autenticada em produção nem substituem conferência visual no navegador. Sem alteração de schema SQL.

## Antes de continuar

1. Consulte [as instruções](AGENTS.md), o pedido atual e [as pendências](PENDENCIAS.md). Para abrir uma conversa por assunto, use o [guia de continuidade](docs/CONTINUIDADE.md).
2. Confira o checkout com `git status -sb`, `git diff`, `git diff --cached` e `git log -1 --oneline`. Compare a base com `git ls-remote origin refs/heads/main` se houver acesso. Um commit posterior pode ser apenas documental.
3. Confirme a versão em [dashboard.js](dashboard/dashboard.js), os recursos em [index.html](dashboard/index.html) e o resultado da implantação antes de afirmar o que está em produção. Registre qualquer divergência.

Substitua o resumo acima quando houver nova entrega verificada. Mantenha o histórico no [changelog](CHANGELOG.md) e o trabalho em aberto nas [pendências](PENDENCIAS.md).
