# Retomar o App Checklist Segurança

[Início](README.md) · [Pendências](PENDENCIAS.md) · [Roadmap](ROADMAP.md) · [Histórico](CHANGELOG.md) · [Arquitetura](ARQUITETURA.md)

## Última entrega em revisão em 21/12/2026

**Painel v303.50** · [PR #64](https://github.com/joaoeverton86/app-checklist-seguranca/pull/64) · branch `cursor/documentos-tabela-filtros-611d` · lista mestra de Documentos em tabela, com filtros e edição em modal

- A tela de Documentos passa a listar a lista mestra em tabela com nome, código, área/setor, formulário, número, status, revisão e ações. Busca livre, chips de área, filtro de formulário e ordenação ajudam a achar o documento sem percorrer a lista antiga.
- Editar abre um modal na hora, com código, área, formulário, número e os demais campos já existentes, além da matriz de revisões. O salvamento continua em `documentos_controle`. Emissões e revisões (`documentos_emissoes`, `documentos_revisoes`) e os geradores que leem `codigoRevisaoDocumento()` permanecem iguais. Sem migration: as colunas `area`, `formulario` e `numero` já existem em produção; ambiente antigo sem essas colunas omite os campos no payload.
- Correções da revisão: o filtro de área volta para Todas quando a área some após um salvamento; sair de Documentos fecha o modal e libera a rolagem da página.
- A verificação local aprovou 117 arquivos de sintaxe, 54 arquivos de teste, 25 módulos no lint e versionamento (`v303.50` / `modules/documentos_brigada.js?v=295.5` / `dashboard.css?v=296.4`). Homologação local simulada conferiu tabela, filtros, modal, salvamento de `FOR.APR` e a aba de emissões. Isso não equivale a sessão autenticada em produção. Sem alteração de schema SQL.

## Antes de continuar

1. Consulte [as instruções](AGENTS.md), o pedido atual e [as pendências](PENDENCIAS.md). Para abrir uma conversa por assunto, use o [guia de continuidade](docs/CONTINUIDADE.md).
2. Confira o checkout com `git status -sb`, `git diff`, `git diff --cached` e `git log -1 --oneline`. Compare a base com `git ls-remote origin refs/heads/main` se houver acesso. Um commit posterior pode ser apenas documental.
3. Confirme a versão em [dashboard.js](dashboard/dashboard.js), os recursos em [index.html](dashboard/index.html) e o resultado da implantação antes de afirmar o que está em produção. Registre qualquer divergência.

Substitua o resumo acima quando houver nova entrega verificada. Mantenha o histórico no [changelog](CHANGELOG.md) e o trabalho em aberto nas [pendências](PENDENCIAS.md).
