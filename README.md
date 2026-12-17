# App Checklist Segurança · COP

Aplicativo de campo e painel gerencial de Segurança e Saúde no Trabalho do Ramal do Agreste.

**[Retomar o projeto](ESTADO_PROJETO.md)** · [Pendências](PENDENCIAS.md) · [Planejamento](ROADMAP.md) · [Histórico de versões](CHANGELOG.md)

| Para quem precisa de… | Onde começar |
| --- | --- |
| Retomar uma conversa ou organizar os assuntos no ChatGPT | [Guia de continuidade](docs/CONTINUIDADE.md) |
| Localizar uma função, serviço ou integração | [Arquitetura](ARQUITETURA.md) e [mapa do painel](dashboard/MAPA_MODULOS.md) |
| Desenvolver, testar ou preparar uma publicação | [Instruções dos agentes](AGENTS.md) e [verificações locais](VERIFICACOES_LOCAIS.md) |

## Uso e desenvolvimento

O aplicativo de campo oferece checklists offline, cadastro de equipamentos e colaboradores, assinatura, exportação CSV e sincronização. O painel reúne treinamentos, documentos, inspeções e indicadores.

Com Node.js 26 ou superior, execute na raiz do repositório em um checkout novo, sem arquivo de trava de dependências.

```sh
npm install --include=dev --no-package-lock --no-audit --no-fund
npm run check:local
npm run preview:isolated
```

A prévia isolada serve o painel com simulações na porta 32408 em `/dashboard/` por até 15 minutos. Consulte o [guia da simulação](dashboard/tests/isolado/README.md).

Para servir o aplicativo em `/` e o painel em `/dashboard/`, use `npm run preview:dashboard` na porta 3000. **Essa prévia pode acessar serviços reais.** Confira o destino antes de gravar dados. O servidor estático não executa as funções da Vercel.
