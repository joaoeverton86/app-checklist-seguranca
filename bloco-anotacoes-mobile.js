/* Liga o bloco compartilhado à sessão e ao transporte já usados no campo. */
(function () {
    'use strict';

    function sessaoAtual() {
        try {
            return JSON.parse(window.localStorage.getItem('active_session') || 'null');
        } catch (e) {
            return null;
        }
    }

    async function requisitar(tabela, opcoes) {
        if (tabela !== 'configuracoes_sistema' || !sessaoAtual()) {
            throw new Error('Sessão necessária para sincronizar as anotações');
        }
        const resultado = await window.supabaseFetch(tabela, opcoes);
        if (!resultado || !resultado.success) {
            throw new Error('Não foi possível sincronizar as anotações');
        }
        return resultado.data;
    }

    window.BlocoAnotacoesAmbiente = {
        sessaoAtual,
        buscar(tabela, consulta) {
            return requisitar(tabela, { query: consulta });
        },
        salvar(tabela, linhas) {
            return requisitar(tabela, {
                method: 'POST',
                query: '?on_conflict=id',
                prefer: 'resolution=merge-duplicates,return=representation',
                body: linhas
            });
        }
    };
}());
