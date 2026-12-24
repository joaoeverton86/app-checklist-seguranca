// Lista explícita: novos testes precisam de revisão antes de entrar nesta execução.
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const raiz = path.resolve(__dirname, '..');
const testes = [
    'scripts/tests/homologacao-ltcat.test.cjs',
    'dashboard/tests/ltcat.test.cjs',
    'dashboard/tests/ltcat_etapa2.test.cjs',
    'dashboard/tests/ltcat_admin_lock.test.cjs',
    'dashboard/tests/ltcat_fase2.test.cjs',
    'dashboard/tests/ltcat_melhorias_v303_45.test.cjs',
    'dashboard/tests/ltcat_bugbot_pr61.test.cjs',
    'dashboard/tests/kits_assinatura1_padrao.test.cjs',
    'scripts/tests/planejar-acessos-anexos.test.cjs',
    'api/tests/cronograma-pastas.test.cjs',
    'api/tests/pastas-drive.test.cjs',
    'api/tests/urls-remotas.test.cjs',
    'api/tests/autorizacao_anexos.test.cjs',
    'dashboard/tests/correcoes_lint_modulos.test.cjs',
    'dashboard/tests/anexos_autorizados_cliente.test.cjs',
    'dashboard/tests/pastas_drive_cliente.test.cjs',
    'dashboard/tests/consulta_mensal_pcmso.test.cjs',
    'dashboard/tests/checklist_pendencias_mes.test.cjs',
    'dashboard/tests/revisao_painel_b1_b5.test.cjs',
    'dashboard/tests/psicossocial_origem.test.cjs',
    'dashboard/tests/matriz_geral_falso_ok.test.cjs',
    'dashboard/tests/aso_alerta_click_pendencia.test.cjs',
    'dashboard/tests/frentes_efetivo_ddsma.test.cjs',
    'dashboard/tests/pdf_efetivo_recortes.test.cjs',
    'dashboard/tests/troca_funcao_catalogo.test.cjs',
    'dashboard/tests/certificado_conteudo_obrigatorio.test.cjs',
    'dashboard/tests/os_layout_pagina.test.cjs',
    'dashboard/tests/frentes_exclusao.test.cjs',
    'dashboard/tests/gerador_prompts_integracao.test.cjs',
    'dashboard/tests/gerador_prompts.test.cjs',
    'dashboard/tests/apr_nota_manual.test.cjs',
  'dashboard/tests/ia_aprendizado_apr.test.cjs',
    'dashboard/tests/ia_mapa_mental.test.cjs',
    'dashboard/tests/apresentacoes_sst.test.cjs',
    'dashboard/tests/gestao_de_condutores_cnh.test.cjs',
    'dashboard/tests/kits_admissionais.test.cjs',
    'dashboard/tests/kits_provas_nr35.test.cjs',
    'dashboard/tests/login_painel_identidade_cnh.test.cjs',
    'dashboard/tests/fase_a_auth_painel.test.cjs',
    'dashboard/tests/matriz_condutores_aprovada.test.cjs',
    'dashboard/tests/preview_isolado.test.cjs',
    'dashboard/tests/status_colaborador_atomico.test.cjs',
    'dashboard/tests/relatorio_sms.test.cjs',
    'dashboard/tests/terceiros_gestao.test.cjs',
    'dashboard/tests/terceiros_subtabs.test.cjs',
    'dashboard/tests/bloco_anotacoes.test.cjs',
    'dashboard/tests/busca_temas_treinamentos.test.cjs',
    'dashboard/tests/epi_ranking_colaboradores.test.cjs',
    'dashboard/tests/ddsma_historico_aba.test.cjs',
    'dashboard/tests/apr_auditoria_biblioteca_impressao.test.cjs',
    'dashboard/tests/ata_cipa_layout.test.cjs',
    'dashboard/tests/extintores_pendencias_mes.test.cjs',
    'dashboard/tests/acervo_drive_auth_sessao.test.cjs',
    'dashboard/tests/sw_api_sem_cache.test.cjs',
    'dashboard/tests/documentos_lista_mestra.test.cjs',
    'dashboard/tests/epi_estoque_compras.test.cjs',
    'dashboard/tests/fase_c1_auth_campo.test.cjs',
    'dashboard/tests/fase_c2_auth.test.cjs',
    'dashboard/tests/egress_checklists_e_tabelas.test.cjs'
];
if (process.argv.includes('--list')) {
    console.log(testes.join('\n'));
    process.exit(0);
}
// Node 26 fornece bloqueio de rede pelo sistema de permissões.
// Não voltar silenciosamente a uma execução sem essas restrições em versões antigas.
if (Number(process.versions.node.split('.')[0]) < 26) {
    console.error('Testes locais exigem Node.js 26 ou superior para restringir rede. Nenhum teste executado.');
    process.exit(1);
}
// Não herdar credenciais, NODE_OPTIONS ou configuração de serviços do terminal.
const ambiente = Object.fromEntries(Object.entries(process.env).filter(([chave]) =>
    /^(PATH|SYSTEMROOT|WINDIR|SYSTEMDRIVE|TEMP|TMP|TZ)$/i.test(chave)));
const restricoes = ['--permission', `--allow-fs-read=${raiz}`];
const preflight = spawnSync(process.execPath, [...restricoes, path.join(__dirname, 'test-local-permissions.cjs')], {
    cwd: raiz, env: ambiente, stdio: 'inherit', timeout: 15000
});
if (preflight.error || preflight.status !== 0) {
    console.error('Falha na verificação das restrições. Nenhum teste do produto executado.');
    process.exit(1);
}
let falhas = 0;
for (const teste of testes) {
    console.log(`\nTeste local isolado: ${teste}`);
    const resultado = spawnSync(process.execPath, [...restricoes, teste], {
        cwd: raiz, env: ambiente, stdio: 'inherit', timeout: 120000
    });
    if (resultado.error || resultado.status !== 0) {
        falhas++;
        console.error(`Falha: ${teste}${resultado.error ? ` (${resultado.error.message})` : ''}`);
    }
}
console.log(`\nArquivos de teste: ${testes.length - falhas}/${testes.length} aprovados. Rede, escrita em disco e subprocessos não autorizados nos testes.`);
console.log('Cobertura: simulações e revisão estática; não equivale a teste autenticado ou de produção.');
process.exitCode = falhas ? 1 : 0;
