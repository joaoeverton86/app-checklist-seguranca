# LTCAT — primeira etapa, candidata v303.42

Situação em 18/12/2026: implementação local na branch `feat/ltcat-etapa1`, base `25bf6e4741902806e4aeac2809698ccfd27dd352`. PR #58 em rascunho, sem integração ou publicação em produção.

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

- Após recuperação: `npm run check:local` com Node 26 aprovado, 47/47 arquivos de teste; sintaxe, lint e cache de versão aprovados. Dezoito cenários específicos do módulo.
- PostgreSQL local PGlite: criação, edição, histórico, conflito, referências, validações e controle de acesso aprovados. JSDOM: editor, cancelamento, histórico, paginação, sessão, escape e falhas de resposta aprovados.
- Antes da manutenção: navegador com Auth real e banco de homologação validou criação/edição/histórico, documento/exposição/pendência, leitura sem edição, negação sem ACL e conflito entre duas abas. Leituras/RPC anônimas e token inválido foram recusados.
- Após recuperação: navegador autenticado voltou a mostrar os três tipos de registro e documento versão 3 preservados. Não repetiu toda a sequência de gravação. A verificação final de tela compacta foi interrompida por política do navegador e permanece pendente.
- Ainda faltam fluxo no painel completo, validação em celular real, revisão independente e autorização de publicação. Nenhum teste equivale a homologação em produção.

## Continuidade

A manutenção automática removeu a primeira cópia local e os commits não enviados `0dc106d` e `3ea7fbe`. Os arquivos foram reconstruídos a partir dos registros da conversa e a migração recuperada do histórico aplicado na homologação. Não tratar aqueles commits como disponíveis. As verificações locais foram repetidas. O pacote de continuidade contém patch e arquivos sem credenciais nem documentos reais.

Próximo passo: revisar as correções do PR #58 e validar em preview isolado, mantendo as variáveis apontadas exclusivamente para homologação. Merge e produção exigem decisão posterior específica.

## Correções após revisão independente · v303.41

O roteador redefinido em `epi_estoque.js` agora inicializa LTCAT e inclui título e destaque do menu. A função do núcleo não era a última definição carregada. Teste executa a definição efetiva e verifica também a recusa por permissão.

POST com HTTP 5xx ou 408 é tratado como resultado incerto: o formulário conserva o rascunho e bloqueia Salvar, mantendo Fechar disponível. O usuário deve recarregar e conferir os registros antes de criar outro. Isso impede o reenvio direto após 504; não implementa idempotência durável entre recargas ou abas. Erros de validação continuam permitindo correção.

Logout e troca direta de identidade limpam consulta, filtro, aba e mensagens além dos dados. Novos testes exercitam troca de identidade, HTTP 504 e o roteador efetivo. Removidas linhas vazias extras no fim do SQL, sem mudança semântica e sem reaplicação no Supabase.

Esta rodada usa testes locais com serviços simulados; não repete navegador completo nem Supabase real. Validação integrada e nova revisão independente permanecem necessárias.

## Segunda revisão independente · candidata v303.42

Correções do parecer encaminhado por João: `NAV_GROUP_POR_PAGINA` efetivo inclui LTCAT em Segurança; erros SQL `40001` e `P0002` são interpretados antes do tratamento genérico de HTTP 500; troca de identidade agenda nova consulta fora do callback de Auth. A troca libera o bloqueio da geração antiga, e respostas/finalizações antigas não liberam nem sobrescrevem operações da sessão nova. Erros 5xx/408 desconhecidos continuam bloqueando reenvio para evitar duplicidade.

Novos cenários locais: SQLSTATE com HTTP 500, recarga automática na troca de usuário, troca durante carregamento com respostas em ordem invertida e gravação antiga encerrada durante operação nova. Associação do grupo também verificada no roteador efetivo. Nenhuma alteração SQL nesta revisão.

### Atenção ao preview

O `dashboard.js` contém URL e configuração públicas do Supabase de produção diretamente no código; `vercel.json` publica arquivos estáticos da raiz. Não considerar o preview do PR isolado só por ter outra URL. A inspeção autenticada do arquivo implantado via conector Vercel terminou em 401; não foi possível confirmar o conteúdo servido. Até comprovar substituição/isolamento, tratar o preview como potencialmente conectado à produção e não inserir dados fictícios nele. Variáveis da Vercel, sozinhas, não substituem constantes de um JavaScript estático.

A bancada local anterior substituiu serviços e bloqueou rede; isso não alterou a configuração do preview. Preparar um ambiente completo apontando exclusivamente para homologação é uma pendência separada anterior aos testes reais integrados. Não foi feito deploy manual nem modificação na Vercel nesta revisão.

### Liberação de acesso

Não existe tela de administração de `ltcat_acessos` nesta etapa. A liberação é manual por administrador autorizado do projeto Supabase, usando o UID da conta Auth e definindo leitura ou edição. Proposta de responsável operacional: João, proprietário do sistema, confirmando cada concessão. Não atribuir a concessão aos próprios usuários do módulo nem criar endpoint administrativo público. Homologação usa somente contas fictícias autorizadas. Registrar ambiente, UID, nível, aprovador e data sem senhas. Produção depende de autorização posterior e verificação das políticas reais.

A revisão do Grok é evidência independente estática e não equivale a garantia de ausência de falhas ou regressões. Permanecem pendentes teste integrado com Auth/API reais isolados, celular real e nova conferência dos ajustes antes de merge.

## Bancada integrada real preparada

Ver [HOMOLOGACAO_LTCAT.md](HOMOLOGACAO_LTCAT.md) e `npm run homologar:ltcat`. Servidor de desenvolvimento com destino fixo na homologação, Auth real e rede restrita por CSP. Não altera o aplicativo publicado. Check local ampliado: 48/48 arquivos. Login manual concluído; cadastro, edição, histórico, vínculos e recusa de edição desatualizada confirmados no banco real separado. Persistência após recarga completa voltou ao login e requer diagnóstico. Preview Vercel não foi reconfigurado.

A continuação (sessão da bancada, usabilidade e estrutura da etapa 2) está em [LTCAT_ETAPA2.md](LTCAT_ETAPA2.md). A tela de acessos descrita como inexistente nesta etapa passa a existir depois da minuta `20261218_ltcat_etapa2.sql`, que ainda não foi aplicada.
