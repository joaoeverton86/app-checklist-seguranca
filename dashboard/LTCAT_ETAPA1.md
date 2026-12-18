# LTCAT — primeira etapa, candidata v303.40

Situação em 18/12/2026: implementação local na branch `feat/ltcat-etapa1`, base `25bf6e4741902806e4aeac2809698ccfd27dd352`. Sem push, PR, integração ou publicação em produção.

## Uso passo a passo

1. Entrar no painel com Supabase Auth e acesso específico ao LTCAT.
2. Abrir Segurança > LTCAT e clicar em Como começar.
3. Criar um Documento, informando identificação, revisão, datas separadas, escopo e referências. Salvar como rascunho quando faltar informação.
4. Criar Exposições vinculadas ao documento e ao GHE existente. Informar atividades, agente, fonte, trajetória, frequência, método, resultado informado e controles conforme evidência disponível.
5. Criar Pendências com responsável, prioridade, prazo, critério e evidência de validação. Marcar conferência somente após verificar a evidência.
6. Consultar Histórico para comparar versões. Se outra sessão alterar o registro, fechar e recarregar antes de editar novamente.

Não gera conclusão legal automática, laudo assinado, enquadramento previdenciário ou envio ao eSocial. Importação de PDF, anexos e emissão formal pertencem a etapas futuras. Catálogo GHE é consultado, sem alteração dos cadastros existentes.

## Arquitetura e implantação futura

Interface isolada em `modules/ltcat.js`, exportação `renderLtcatPanel`, integração mínima de menu/rota. Sessão real obrigatória, permissão própria em `ltcat_acessos`. Tabelas `ltcat_registros` e `ltcat_historico` com RLS; escrita somente pela RPC `salvar_ltcat_registro`, controle otimista de versão e histórico na mesma transação. Acesso anônimo e escrita direta recusados. Não aplica RLS genérico às tabelas existentes.

Migração `supabase/migrations/20261217_ltcat_etapa1.sql` aplicada somente em `sst-homologacao-ltcat` (`aopcnutzorzuyenzjbsk`), projeto separado gratuito. `segtrab` de produção não foi alterado. Credenciais não integram esta documentação. Não execute a migração em produção sem autorização, backup e revisão das dependências reais. O catálogo mínimo de GHE e a conta fictícia pertencem exclusivamente à homologação.

O advisor apresentou aviso sobre função SECURITY DEFINER acessível ao papel authenticated. É necessário revisar a função e seus grants: ela exige auth.uid e ACL de edição, usa search_path fixo, mantém histórico atômico e não permite execução anônima. O aviso não foi ocultado mediante mudança de políticas.

## Evidências e limites

- Após recuperação: `npm run check:local` com Node 26 aprovado, 47/47 arquivos de teste; sintaxe, lint e cache de versão aprovados. Onze cenários específicos do módulo.
- PostgreSQL local PGlite: criação, edição, histórico, conflito, referências, validações e controle de acesso aprovados. JSDOM: editor, cancelamento, histórico, paginação, sessão, escape e falhas de resposta aprovados.
- Antes da manutenção: navegador com Auth real e banco de homologação validou criação/edição/histórico, documento/exposição/pendência, leitura sem edição, negação sem ACL e conflito entre duas abas. Leituras/RPC anônimas e token inválido foram recusados.
- Após recuperação: navegador autenticado voltou a mostrar os três tipos de registro e documento versão 3 preservados. Não repetiu toda a sequência de gravação. A verificação final de tela compacta foi interrompida por política do navegador e permanece pendente.
- Ainda faltam fluxo no painel completo, validação em celular real, revisão independente e autorização de publicação. Nenhum teste equivale a homologação em produção.

## Continuidade

A manutenção automática removeu a primeira cópia local e os commits não enviados `0dc106d` e `3ea7fbe`. Os arquivos foram reconstruídos a partir dos registros da conversa e a migração recuperada do histórico aplicado na homologação. Não tratar aqueles commits como disponíveis. As verificações locais foram repetidas. O pacote de continuidade contém patch e arquivos sem credenciais nem documentos reais.

Próximo passo: revisar a branch, obter autorização expressa para envio ao GitHub e abertura de PR em rascunho. Depois validar em preview isolado, mantendo as variáveis apontadas exclusivamente para homologação. Merge e produção exigem decisão posterior específica.
