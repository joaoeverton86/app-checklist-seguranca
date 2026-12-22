# Histórico de versões do painel

[Estado atual](ESTADO_PROJETO.md) · [Histórico completo no GitHub](https://github.com/joaoeverton86/app-checklist-seguranca/commits/main/)

Recorte inicial das mudanças integradas à branch principal. As datas são de integração. A confirmação de produção é registrada separadamente quando disponível.

| Versão | Data | Entrega |
| --- | --- | --- |
| v303.55 | 22/12/2026 | Terceira revisão: recuperação de claim pelo saldo pretendido, preservação de delta pendente na baixa online e estorno legado só com marca de baixa efetiva. Quarta revisão no app de campo (`cache-v230`): claim não confirmado deixa de ser reaberto no modo offline, falha de envio não reaplica delta já gravado e a migration passa a registrar claim idempotente. Quinta revisão (`cache-v231`): claim em voo é reenviado com o mesmo `claim_id`, fallback absoluto só ocorre se a RPC realmente não existir, e saldo zero deixa de ser tratado como ausente. Sexta revisão (`cache-v232`): reenvio absoluto usa o saldo remoto atual, falha confirmada de claim não reaplica delta sem entrega, claim ambíguo não descarta baixa já gravada e o modo offline preserva a marca de envio absoluto. Sétima revisão (`cache-v233`): entrega e exclusão só seguem se o claim pendente for da própria operação, e a compensação de estoque entra na fila quando o claim anterior ainda não fechou. |
| v303.54 | 22/12/2026 | Segunda revisão: estorno legado do painel, marca de baixa visível em outro aparelho, sincronização de estoque do campo sem reaplicar delta e rollback capaz de restaurar saldo negativo legado. |
| v303.53 | 22/12/2026 | Ajuste após revisão: estorno só para entrega que baixou estoque, rollback se a gravação ou a exclusão falhar, e baixa relativa no app de campo para não sobrescrever saldo mais novo. |
| v303.52 | 22/12/2026 | Estoque de EPI deixa de aceitar saldo negativo na entrega, na correção e na exclusão (com estorno). Pedidos de compra separam EPI e Fardamento; fardamento de eletricista RF/NR-10 conta como EPI. Migration de estoque e classificação fica no repositório, sem aplicação em produção. |
| v303.51 | 22/12/2026 | Recuperação, sobre a `main` com o filtro de Treinamentos, das entregas removidas pelo force-push de 20/12/2026: correções do LTCAT ([#62](https://github.com/joaoeverton86/app-checklist-seguranca/pull/62)) e lista mestra de Documentos em tabela, filtros e modal ([#64](https://github.com/joaoeverton86/app-checklist-seguranca/pull/64)). O filtro `planejado/todos` do lote do cronograma permanece. |
| v303.50 | 21/12/2026 | [#64](https://github.com/joaoeverton86/app-checklist-seguranca/pull/64) · Documentos: o filtro de área volta para Todas quando a área some após salvar, e sair da tela fecha o modal de edição. |
| v303.49 | 21/12/2026 | [#64](https://github.com/joaoeverton86/app-checklist-seguranca/pull/64) · Lista mestra de Documentos em tabela, com busca, filtros de área/formulário, ordenação e edição em modal, sem alterar emissões nem o schema. |
| v303.48 | 20/12/2026 | [#62](https://github.com/joaoeverton86/app-checklist-seguranca/pull/62) · Correções do LTCAT após o PR #61: falha ao ler `ltcat_medicoes` avisa e bloqueia salvar exposição existente; validação de quantidade aceita texto numérico e cobre objeto, mapa e `qtd`, preservando JSON legado inclusive com campo em branco. |
| v303.46 | 20/12/2026 | Filtro de status `planejado/todos` no lote do cronograma de Treinamentos. Itens já lançados deixam de sumir do período e podem ser incluídos na geração. |
| v303.45 | 20/12/2026 | [#61](https://github.com/joaoeverton86/app-checklist-seguranca/pull/61) · Melhorias pós-Fase 2 no LTCAT: leitura de `ltcat_medicoes`, detecção de Fase 2, editor visual de cargos, `pendencias[]` no importador, dossiê A4 enriquecido, resumo qualitativo e filtros por documento/GHE. |
| v303.44 | 20/12/2026 | [#60](https://github.com/joaoeverton86/app-checklist-seguranca/pull/60) · LTCAT Fase 2: novos campos, importador dry-run, piloto G08/G27 e impressão de dossiê. |
| v303.43 | 18/12/2026 | [#59](https://github.com/joaoeverton86/app-checklist-seguranca/pull/59) · LTCAT etapas 1 e 2: detalhe, histórico legível, alertas, medição estruturada e tela de acessos. |
| v303.42 | 18/12/2026 | [#58](https://github.com/joaoeverton86/app-checklist-seguranca/pull/58) · LTCAT etapa 1: cadastro, histórico, controle otimista e RPCs isoladas. |
| v303.38 | 17/12/2026 | [#56](https://github.com/joaoeverton86/app-checklist-seguranca/pull/56) · Prova A4 com identificação repetida, mais espaço e assinaturas. Correção da simulação de datas dos extintores. Implantação confirmada pela Vercel. |
| v303.37 | 17/12/2026 | [#54](https://github.com/joaoeverton86/app-checklist-seguranca/pull/54) · Provas de eficácia e gabarito nos kits de NR-35. |
| v303.36 | 10/12/2026 | [#53](https://github.com/joaoeverton86/app-checklist-seguranca/pull/53) · Ajustes de efetivo, indicador de cobertura, gráfico semestral e datas. |
| v303.35 | 10/12/2026 | [#52](https://github.com/joaoeverton86/app-checklist-seguranca/pull/52) · Correção de cache da listagem da raiz do Drive no acervo. |

Acrescente novas entregas no topo com versão, data, referência e efeito para o usuário. Identifique mudanças exclusivas de testes. Use o histórico Git para revisões apenas documentais.
