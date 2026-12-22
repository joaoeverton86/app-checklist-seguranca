# Retomar o App Checklist Segurança

[Início](README.md) · [Pendências](PENDENCIAS.md) · [Roadmap](ROADMAP.md) · [Histórico](CHANGELOG.md) · [Arquitetura](ARQUITETURA.md)

## Última entrega em revisão em 22/12/2026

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
