# Homologação integrada do LTCAT

## Situação em 18/12/2026

Bancada reproduzível criada em `scripts/homologacao-ltcat.cjs`. Carrega o HTML e os scripts locais do painel completo, na ordem original, com SDK Supabase real. A configuração do núcleo é substituída somente na resposta HTTP da bancada, sem editar a versão de produção. Destino fixo: `sst-homologacao-ltcat` (`aopcnutzorzuyenzjbsk`).

A política de conteúdo permite conexões somente com esse Supabase, bloqueando produção, APIs locais, workers e envio de formulários. Arquivos servidos ficam em lista permitida; não expõe `.git`, `.env`, APIs ou a pasta scripts. Recusa chave administrativa e chave legada pertencente a outro projeto. Chaves modernas públicas não identificam o projeto no texto: uma chave incorreta deve falhar no Supabase de homologação, sem redirecionamento para produção.

O preview automático da Vercel continua sem isolamento comprovado; não o usar para cadastros fictícios. Esta bancada não muda configurações remotas nem cria serviço administrativo.

## Preparação pelo agente no Orca

1. Atualizar a branch do PR #58 e conferir que não existem alterações de outro agente na mesma pasta.
2. Disponibilizar o SDK oficial `@supabase/supabase-js@2.115.0`, arquivo `dist/umd/supabase.js`, em uma pasta de ferramentas fora do repositório. Pode ser instalado em pasta temporária pelo npm; não é necessário alterar as dependências do aplicativo.
3. Definir no processo de desenvolvimento:
   - `LTCAT_HOMOLOGACAO_CHAVE_PUBLICA`: chave pública anon/publishable do projeto separado. Nunca usar service_role, sb_secret ou senha.
   - `LTCAT_HOMOLOGACAO_SDK`: caminho absoluto do arquivo do SDK local.
   - Opcional: `PORT`, padrão 3000. O host padrão é 127.0.0.1. `LTCAT_HOMOLOGACAO_HOST` só deve mudar em ambiente de desenvolvimento controlado, sem expor o serviço publicamente.
4. Executar `npm run homologar:ltcat` e abrir `/dashboard/` no endereço local informado.
5. Confirmar o aviso HOMOLOGAÇÃO LTCAT. Entrar com a conta fictícia já criada no projeto de teste. Não compartilhar a senha em chat, arquivos, commits ou comandos de terminal.
6. O formulário usa Auth real. Após a sessão ser confirmada, abre o LTCAT pelo roteador efetivo do painel. Não executa o carregamento inicial das outras áreas, pois elas não possuem dados/schema completos na homologação. Bibliotecas externas dos demais módulos não são carregadas nesta bancada; ela não homologa esses módulos.

A rota `/mobile` apresenta um iframe de 375 px para conferência de layout; não substitui celular real.

## Roteiro para finalizar a validação

- Confirmar abertura pelo menu, título e grupo Segurança destacado.
- Criar documento fictício identificado como teste, editar revisão, recarregar e conferir histórico.
- Vincular uma exposição e uma pendência ao documento, sem inventar medições ou conclusões.
- Abrir o mesmo registro em duas abas; salvar na segunda e tentar salvar a versão antiga na primeira. Conferir mensagem específica e ausência de sobrescrita.
- Conferir recarga/limpeza após troca de identidade com contas de teste autorizadas. Não ampliar permissões sem autorização.
- Conferir o formulário em 375 px e posteriormente no celular real.
- Registrar versão, ambiente, ações e resultados no PR, sem senhas, tokens ou dados reais.

Falhas HTTP 504 e trocas durante operações pendentes permanecem cobertas por testes locais simulados; não provocar indisponibilidade no serviço real para reproduzi-las.

## Evidências desta rodada

- Cinco testes específicos da bancada: recusa de chaves indevidas, substituição sem alterar o fonte, isolamento CSP/lista de arquivos, ordem de carregamento/login real e mensagens do formulário de acesso.
- `npm run check:local` com Node 26 aprovado: 48/48 arquivos de teste, lint de 25 módulos sem ocorrências e versão consistente. Os 18 cenários funcionais LTCAT continuam incluídos.
- Após entrada manual de João, o navegador confirmou Auth real e os registros existentes. Menu, título e cabeçalho Segurança com `grupo-ativo` confirmados no painel completo.
- Criado documento fictício de integração, editado até versão 2; recarga dos dados e histórico real mostraram versões 1 e 2. Criadas exposição e pendência vinculadas ao novo documento; nenhum resultado de medição ou conclusão foi inventado.
- Concorrência: uma segunda aba não recebeu a sessão e não foi usada para gravação. A alteração concorrente foi feita via RPC no banco real, sob papel authenticated e identidade fictícia definidos somente na transação. A edição antiga no navegador foi recusada com “Outra sessão alterou este registro”. Consulta independente confirmou documento versão 3, revisão da alteração concorrente preservada e exatamente três eventos; exposição/pendência versão 1 com um evento cada.
- Ao recarregar a página inteira, a bancada voltou ao login. Persistência de sessão entre recargas completas e abas não está validada neste navegador. Não atribuir a causa ao produto, SDK ou navegador sem diagnóstico. A recarga de dados pelo botão do módulo funcionou. Não ler/copiar tokens ou senhas para contornar a limitação.

Permanecem pendentes: diagnosticar persistência de sessão entre recargas completas/abas na bancada, troca real entre contas autorizadas, revisão final da bancada/ajustes, celular real e preparação de backup/plano de retorno antes da autorização de produção. O fluxo principal integrado de cadastro/edição/histórico/vínculos/conflito foi confirmado com dados fictícios no banco separado. Nenhuma migração, concessão de acesso ou alteração no banco de produção foi executada. Os registros fictícios desta rodada foram preservados na homologação para conferência.

## Ajuste de acesso para uso pelo celular

O formulário da bancada recebeu largura limitada à tela, campos em coluna, rótulos explícitos, fonte de 16 px e controles com altura mínima de 48 px. Mensagens diferenciam credenciais inválidas, excesso de tentativas e falha de conexão, sem exibir dados sensíveis.

No Chromium em iframe de 375 px, o campo de senha apresentou largura de 311 px, limites horizontais de 32 a 343 px, recebeu foco por clique e não estava desabilitado, somente leitura nem coberto por outro elemento. Isso comprova foco e geometria nesse navegador; não comprova teclado virtual do aplicativo Android. A entrada segura browserAuth continuou retornando locator_invalid. Não houve nova tentativa com senha pelo agente.

Os logs do Supabase também registraram credenciais inválidas, enquanto a conta fictícia estava confirmada e sem bloqueio. Não confundir essa resposta do serviço com a dificuldade de digitação relatada. Nenhuma senha foi salva no repositório, nenhum usuário foi redefinido e nenhuma proteção de autenticação foi removida.

A página temporária depende de um processo de desenvolvimento ativo e pode deixar de responder após reinicialização do ambiente. Se a interface remota do ChatGPT impedir digitação, usar o roteiro desta bancada no Orca com um navegador normal para a validação humana; login feito em outro navegador não autentica a sessão remota do agente. Testes de banco isolados já disponíveis continuam sendo evidências complementares, sem substituir essa validação.
