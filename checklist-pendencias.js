// Competência mensal do checklist de equipamentos.
// Um checklist por equipamento ativo por mês civil, no fuso America/Sao_Paulo.
//
// checklists.date chega em dois formatos:
//   - 'YYYY-MM-DD' (data civil, sem hora)
//   - ISO com instante, em geral '...T03:00:00.000Z' (meia-noite em Brasília gravada em UTC)
// A data pura NÃO pode passar por new Date('YYYY-MM-DD'): isso é meia-noite UTC e,
// em Brasília, cai no dia anterior. O instante ISO é convertido para o calendário
// de São Paulo.
//
// Data padrão do formulário (campo continua editável):
//   - mês corrente, ou abertura fora de uma pendência de mês: hoje em Brasília
//   - outro mês (pendência de mês passado): último dia daquele mês, para o
//     lançamento cair dentro da competência

(function (root) {
    'use strict';

    var FUSO = 'America/Sao_Paulo';
    var NOMES_MES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

    function calendarioAmericaSaoPaulo(instante) {
        var data = instante instanceof Date ? instante : new Date(instante || Date.now());
        if (isNaN(data.getTime())) return null;
        var partes = new Intl.DateTimeFormat('en-US', {
            timeZone: FUSO,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        }).formatToParts(data);
        var map = {};
        partes.forEach(function (p) {
            if (p.type !== 'literal') map[p.type] = p.value;
        });
        return {
            ano: parseInt(map.year, 10),
            mes: parseInt(map.month, 10),
            dia: parseInt(map.day, 10)
        };
    }

    function calendarioValido(c) {
        if (!c) return null;
        if (!c.ano || c.mes < 1 || c.mes > 12 || c.dia < 1) return null;
        // Dia real do mês (revisão Codex, B4): 31/02 ou 31/04 não são datas
        // válidas e não podem contar em nenhuma competência.
        var bissexto = (c.ano % 4 === 0 && c.ano % 100 !== 0) || c.ano % 400 === 0;
        var diasNoMes = [31, bissexto ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][c.mes - 1];
        if (c.dia > diasNoMes) return null;
        return c;
    }

    function isoCivil(c) {
        return c.ano + '-' + String(c.mes).padStart(2, '0') + '-' + String(c.dia).padStart(2, '0');
    }

    function chaveMesDeCalendario(c) {
        if (!c) return null;
        return c.ano + '-' + String(c.mes).padStart(2, '0');
    }

    // Devolve { ano, mes, dia } no calendário de Brasília, ou null se não der para ler.
    function calendarioDaDataChecklist(dateStr) {
        if (dateStr instanceof Date) return calendarioValido(calendarioAmericaSaoPaulo(dateStr));
        if (dateStr == null) return null;
        var str = String(dateStr).trim();
        if (!str) return null;

        var soData = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (soData) {
            return calendarioValido({
                ano: parseInt(soData[1], 10),
                mes: parseInt(soData[2], 10),
                dia: parseInt(soData[3], 10)
            });
        }

        var br = str.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
        if (br) {
            return calendarioValido({
                dia: parseInt(br[1], 10),
                mes: parseInt(br[2], 10),
                ano: parseInt(br[3], 10)
            });
        }

        // Instante (T, Z ou offset). O dia civil é o de America/Sao_Paulo, não o de UTC.
        if (/[tT]/.test(str) || /[zZ]$/.test(str) || /[+-]\d{2}:?\d{2}$/.test(str)) {
            // A parte YYYY-MM-DD precisa ser uma data real do calendário antes
            // de virar instante: 2026-02-31T03:00:00Z não pode rolar para março
            // (revisão Codex, B4).
            var parteData = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
            if (parteData && !calendarioValido({
                ano: parseInt(parteData[1], 10),
                mes: parseInt(parteData[2], 10),
                dia: parseInt(parteData[3], 10)
            })) return null;
            var instante = new Date(str);
            if (isNaN(instante.getTime())) return null;
            return calendarioValido(calendarioAmericaSaoPaulo(instante));
        }

        var comHora = str.match(/^(\d{4})-(\d{2})-(\d{2})[ T]/);
        if (comHora) {
            return calendarioValido({
                ano: parseInt(comHora[1], 10),
                mes: parseInt(comHora[2], 10),
                dia: parseInt(comHora[3], 10)
            });
        }

        return null;
    }

    function chaveMesDaDataChecklist(dateStr) {
        return chaveMesDeCalendario(calendarioDaDataChecklist(dateStr));
    }

    function mesCivilAmericaSaoPaulo(instante) {
        var c = calendarioAmericaSaoPaulo(instante || new Date());
        if (!c) return null;
        return {
            ano: c.ano,
            mes: c.mes,
            dia: c.dia,
            chave: chaveMesDeCalendario(c),
            iso: isoCivil(c)
        };
    }

    function hojeIsoBrasilia(instante) {
        var c = mesCivilAmericaSaoPaulo(instante || new Date());
        return c ? c.iso : '';
    }

    function checklistContaNoMes(dateStr, chaveMes) {
        if (!chaveMes) return false;
        return chaveMesDaDataChecklist(dateStr) === chaveMes;
    }

    // filtro 'mes' = mês corrente em Brasília. 'mes-ref' = chave YYYY-MM escolhida.
    // Semana, todos e personalizado devolvem null: esses períodos seguem o intervalo de datas.
    function chaveMesDoFiltro(filtro, mesReferencia, instante) {
        if (filtro === 'mes') {
            var hoje = mesCivilAmericaSaoPaulo(instante || new Date());
            return hoje ? hoje.chave : null;
        }
        if (filtro === 'mes-ref' && mesReferencia && /^\d{4}-\d{2}$/.test(String(mesReferencia))) {
            return String(mesReferencia);
        }
        return null;
    }

    function ultimoDiaDoMes(ano, mes) {
        return new Date(Date.UTC(ano, mes, 0)).getUTCDate();
    }

    function dataPadraoChecklist(chaveMes, instante) {
        var hoje = mesCivilAmericaSaoPaulo(instante || new Date());
        if (!hoje) return '';
        if (!chaveMes || chaveMes === hoje.chave) return hoje.iso;
        var m = String(chaveMes).match(/^(\d{4})-(\d{2})$/);
        if (!m) return hoje.iso;
        var ano = parseInt(m[1], 10);
        var mes = parseInt(m[2], 10);
        if (mes < 1 || mes > 12) return hoje.iso;
        return isoCivil({ ano: ano, mes: mes, dia: ultimoDiaDoMes(ano, mes) });
    }

    function listarMesesPendencia(instante, quantidade) {
        var hoje = calendarioAmericaSaoPaulo(instante || new Date());
        if (!hoje) return [];
        var qtd = quantidade || 24;
        var ano = hoje.ano;
        var mes = hoje.mes;
        var lista = [];
        for (var i = 0; i < qtd; i++) {
            lista.push({
                chave: chaveMesDeCalendario({ ano: ano, mes: mes, dia: 1 }),
                rotulo: NOMES_MES[mes - 1] + '/' + ano,
                atual: i === 0
            });
            mes -= 1;
            if (mes < 1) {
                mes = 12;
                ano -= 1;
            }
        }
        return lista;
    }

    function rotuloMesChave(chave) {
        var m = String(chave || '').match(/^(\d{4})-(\d{2})$/);
        if (!m) return '';
        var mes = parseInt(m[2], 10);
        if (mes < 1 || mes > 12) return '';
        return NOMES_MES[mes - 1] + '/' + m[1];
    }

    // Mesma regra das telas: equipamento ativo sem checklist cujo patrimônio
    // (comparação exata, como no painel e no app de campo) tenha checklist naquele mês.
    function equipamentosSemChecklistNoMes(equipamentos, checklists, chaveMes) {
        var feitos = {};
        (checklists || []).forEach(function (c) {
            if (!c || !checklistContaNoMes(c.date, chaveMes)) return;
            if (c.patrimonio == null || c.patrimonio === '') return;
            feitos[String(c.patrimonio)] = true;
        });
        return (equipamentos || []).filter(function (e) {
            if (!e || e.ativo === false) return false;
            return !feitos[String(e.patrimonio)];
        });
    }

    // Data que o painel coloca no link do checklist.
    // Mês passado: último dia do mês. Mês corrente (ou período que não é um mês): hoje em Brasília.
    // Nunca devolve data futura.
    function dataLancamentoPendenciaPainel(filtro, mesReferencia, instante) {
        var quando = instante || new Date();
        var chave = chaveMesDoFiltro(filtro, mesReferencia, quando);
        var iso = dataPadraoChecklist(chave, quando);
        var hoje = hojeIsoBrasilia(quando);
        if (iso && hoje && iso > hoje) return hoje;
        return iso;
    }

    // Do painel (/dashboard/ ou /dashboard/index.html) para a raiz do app de campo.
    function montarUrlChecklistCampo(pathname, patrimonio, dataIso) {
        var path = String(pathname || '/');
        var corte = path.indexOf('/dashboard');
        var base = corte >= 0 ? path.slice(0, corte) : '';
        if (!base.endsWith('/')) base += '/';
        var params = new URLSearchParams();
        params.set('patrimonio', String(patrimonio || '').trim());
        params.set('data', String(dataIso || '').trim());
        return base + '?' + params.toString();
    }

    function lerParametrosAberturaChecklist(search) {
        var texto = String(search || '');
        if (texto.charAt(0) === '?') texto = texto.slice(1);
        if (!texto) return null;
        var params = new URLSearchParams(texto);
        var patrimonio = String(params.get('patrimonio') || '').trim();
        var data = String(params.get('data') || '').trim();
        if (!patrimonio && !data) return null;
        return { patrimonio: patrimonio, data: data };
    }

    function validarDataChecklistCampo(dataIso, instante) {
        var str = String(dataIso || '').trim();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) {
            return { ok: false, mensagem: 'Data inválida. Use o formato AAAA-MM-DD.' };
        }
        var partes = str.split('-');
        var ano = parseInt(partes[0], 10);
        var mes = parseInt(partes[1], 10);
        var dia = parseInt(partes[2], 10);
        var probe = new Date(Date.UTC(ano, mes - 1, dia));
        if (probe.getUTCFullYear() !== ano || probe.getUTCMonth() !== mes - 1 || probe.getUTCDate() !== dia) {
            return { ok: false, mensagem: 'Data inválida. Use o formato AAAA-MM-DD.' };
        }
        var hoje = hojeIsoBrasilia(instante || new Date());
        if (hoje && str > hoje) {
            return { ok: false, mensagem: 'A data não pode ser futura.' };
        }
        return { ok: true, iso: str };
    }

    // Patrimônio tem de existir e estar ativo. A comparação ignora maiúsculas.
    function validarAberturaChecklistCampo(pedido, cadastros, instante) {
        if (!pedido || !String(pedido.patrimonio || '').trim() || !String(pedido.data || '').trim()) {
            return { ok: false, mensagem: 'Link incompleto: informe patrimônio e data.' };
        }
        var data = validarDataChecklistCampo(pedido.data, instante);
        if (!data.ok) return data;
        var alvo = String(pedido.patrimonio).trim().toUpperCase();
        var cadastro = null;
        (cadastros || []).some(function (c) {
            if (!c) return false;
            var id = String(c.patrimonio || c.id || '').trim().toUpperCase();
            if (id === alvo) {
                cadastro = c;
                return true;
            }
            return false;
        });
        if (!cadastro) return { ok: false, mensagem: 'Equipamento não encontrado.' };
        if (cadastro.ativo === false || cadastro.ativo === 'Não') {
            return { ok: false, mensagem: 'Equipamento inativo.' };
        }
        if (String(cadastro.tipo || '') === 'colaborador') {
            return { ok: false, mensagem: 'Este cadastro não é um equipamento.' };
        }
        return {
            ok: true,
            patrimonio: String(cadastro.id || cadastro.patrimonio || '').trim(),
            data: data.iso
        };
    }

    function preencherSeletorMesPendencia(selectEl, estado) {
        if (!selectEl || typeof document === 'undefined') return '';
        var opcoes = estado || {};
        var meses = listarMesesPendencia(opcoes.instante || new Date(), opcoes.quantidade || 24);
        var valor = '';
        if (opcoes.filtro === 'mes-ref' && opcoes.mesReferencia) valor = String(opcoes.mesReferencia);
        else if (opcoes.filtro === 'mes' && meses.length) valor = meses[0].chave;

        selectEl.innerHTML = '';
        var placeholder = document.createElement('option');
        placeholder.value = '';
        placeholder.textContent = 'Escolher mês…';
        selectEl.appendChild(placeholder);
        meses.forEach(function (m) {
            var opt = document.createElement('option');
            opt.value = m.chave;
            opt.textContent = m.atual ? ('Este Mês (' + m.rotulo + ')') : m.rotulo;
            selectEl.appendChild(opt);
        });
        selectEl.value = valor;
        return valor;
    }

    var api = {
        calendarioAmericaSaoPaulo: calendarioAmericaSaoPaulo,
        calendarioDaDataChecklist: calendarioDaDataChecklist,
        chaveMesDaDataChecklist: chaveMesDaDataChecklist,
        mesCivilAmericaSaoPaulo: mesCivilAmericaSaoPaulo,
        hojeIsoBrasilia: hojeIsoBrasilia,
        checklistContaNoMes: checklistContaNoMes,
        chaveMesDoFiltro: chaveMesDoFiltro,
        dataPadraoChecklist: dataPadraoChecklist,
        listarMesesPendencia: listarMesesPendencia,
        rotuloMesChave: rotuloMesChave,
        equipamentosSemChecklistNoMes: equipamentosSemChecklistNoMes,
        preencherSeletorMesPendencia: preencherSeletorMesPendencia,
        dataLancamentoPendenciaPainel: dataLancamentoPendenciaPainel,
        montarUrlChecklistCampo: montarUrlChecklistCampo,
        lerParametrosAberturaChecklist: lerParametrosAberturaChecklist,
        validarDataChecklistCampo: validarDataChecklistCampo,
        validarAberturaChecklistCampo: validarAberturaChecklistCampo
    };

    var emNode = typeof module !== 'undefined' && module.exports && typeof window === 'undefined';
    if (emNode) module.exports = api;
    else Object.assign(root, api);
})(typeof globalThis !== 'undefined' ? globalThis : this);
