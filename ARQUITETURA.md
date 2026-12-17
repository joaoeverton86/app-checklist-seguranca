# Arquitetura e localização do código

[Início](README.md) · [Estado](ESTADO_PROJETO.md) · [Mapa detalhado do painel](dashboard/MAPA_MODULOS.md)

| Área | Entrada e dependências | Cuidados na manutenção |
| --- | --- | --- |
| Campo | [Página](index.html), [aplicativo](app.js), [dados](data.js), [service worker](sw.js) e [manifesto](manifest.json) | Verificar IndexedDB, uso offline, reconexão e sincronização. Uma alteração de cache pode afetar dispositivos já instalados. |
| Painel | [HTML](dashboard/index.html), [núcleo](dashboard/dashboard.js) e [módulos](dashboard/modules/) | Scripts compartilham funções globais. Conferir a ordem de carregamento, o manipulador efetivo e os parâmetros de versão. |
| Treinamentos | [Módulo de treinamentos](dashboard/modules/treinamentos_ddsma.js) e [testes dos kits](dashboard/tests/kits_provas_nr35.test.cjs) | A prova usa as questões do catálogo. A montagem individual e a do kit compartilham a folha do participante. Conferir impressão A4 e gabarito separado. |
| Inspeções | [Validações compartilhadas](checklist-pendencias.js), núcleo do painel e [teste mensal](dashboard/tests/extintores_pendencias_mes.test.cjs) | Usar a data civil de inspeção para a competência. Testar a passagem de mês no horário de Brasília. |
| Identidade e dados | [Supabase](supabase/) e [migrações](supabase/migrations/) | Verificar sessão, permissões e políticas por linha. A presença de uma migração no Git não comprova aplicação remota. |
| Documentos e Drive | [APIs](api/), [autorização de anexos](api/AUTORIZACAO_ANEXOS.md), [pastas assinadas](api/PASTAS_DRIVE_ASSINADAS.md) e [Apps Script](google-apps-script-pastas.js) | Validar autorização nas APIs e simular serviços externos durante os testes. Publicações do Apps Script são independentes. |
| Distribuição | [Vercel](vercel.json), [exclusões](.vercelignore) e [scripts npm](package.json) | Distinguir prévia, integração em main e implantação confirmada. Conferir também a versão entregue ao navegador. |

## Fontes para investigação

- Para verificar dados e permissões, consulte o [guia de homologação local](dashboard/HOMOLOGACAO_BACKEND_LOCAL.md). Confira qual ambiente está ativo antes de operar.
- Para colaboradores e condutores, consulte [status do colaborador](dashboard/STATUS_COLABORADOR_ATOMICO.md) e [fontes da CNH](dashboard/CNH_FONTES_RESUMO.md).
- Para relatórios, consulte [validação do relatório SMS](dashboard/RELATORIO_SMS_VALIDACAO.md). Para testes, veja [verificações locais](VERIFICACOES_LOCAIS.md).

Os mapas e relatórios datados explicam decisões anteriores. Confirme o comportamento no código da revisão em uso.
