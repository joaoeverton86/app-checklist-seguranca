/* Preparação antecipada do acervo. Não altera execução nem seleção de fotos. */
var CRONOGRAMA_PASTAS_FOTOS_RAIZ_URL = 'https://drive.google.com/drive/folders/1qBwKmcprl_-NfCWgvD9-F4ibNZURf9j5';
var cronogramaPastasEstado = { busy: false, sequencia: 0, previa: null };

function cronogramaPastasPodeEditar(fonte) {
    return usuarioPodeGravarModulo('relatoriosms') || usuarioPodeGravarModulo(fonte);
}

function cronogramaPastasExtrairIdLink(link) {
    const limpo = String(link || '').trim();
    if (!limpo) return '';
    const url = new URL(limpo);
    if (url.protocol !== 'https:' || url.hostname !== 'drive.google.com') throw new Error('Link inválido');
    const id = url.pathname.match(/^\/drive\/(?:u\/\d+\/)?folders\/([\w-]{10,150})\/?$/)?.[1];
    if (!id) throw new Error('Link inválido');
    return id;
}

function cronogramaPastasAbrir(fonteInicial) {
    if (cronogramaPastasEstado.busy) return;
    const calendario = fonteInicial === 'ddsma' ? 'ddsma' : 'treinamentos';
    if (!cronogramaPastasPodeEditar(calendario)) return;
    let modal = document.getElementById('cronogramaPastasModal');
    if (!modal) {
        modal = document.createElement('dialog'); modal.id = 'cronogramaPastasModal';
        modal.style.cssText = 'width:760px;max-width:94vw;border:0;border-radius:12px;padding:24px;';
        document.body.appendChild(modal);
        modal.addEventListener('cancel', event => { if (cronogramaPastasEstado.busy) event.preventDefault(); });
    }
    const origemMes = fonteInicial === 'ddsma' ? 'ddsCalendarioFiltroMes' : fonteInicial === 'treinamentos' ? 'cronoFiltroMes' : 'relSmsMes';
    const origemAno = fonteInicial === 'ddsma' ? 'ddsCalendarioFiltroAno' : fonteInicial === 'treinamentos' ? 'cronoFiltroAno' : 'relSmsAno';
    const valorMes = document.getElementById(origemMes)?.value;
    const mes = valorMes !== undefined && valorMes !== '' ? Number(valorMes) : new Date().getMonth();
    const ano = Number(document.getElementById(origemAno)?.value) || new Date().getFullYear();
    cronogramaPastasEstado.previa = null;
    modal.innerHTML = `<h2>Criar pastas de fotos pelo cronograma</h2>
        <p><strong>Destino: Fotos &amp; Evidências.</strong> Cria automaticamente <strong>Ano / Mês / Categoria / Data — Tema</strong> a partir da raiz oficial, igual a Treinamentos. As pastas de documentos escaneados continuam no botão separado de escaneados.</p>
        <label>Ano <input id="cronogramaPastasAno" type="number" min="2000" max="2100" value="${ano}" style="width:100px"></label>
        <label>Mês <select id="cronogramaPastasMes">${['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'].map((n,i) => `<option value="${i}" ${i === mes ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <p>As pastas serão preparadas pela data prevista, sem marcar realização nem selecionar fotos. Eventos com o mesmo tema e data compartilham a pasta.</p>
        <label>Calendário <select id="cronogramaPastasFonte"><option value="treinamentos">Treinamentos (01_Treinamentos)</option><option value="ddsma">DDSMA — calendário de temas (02_DDSMA)</option></select></label>
        <p><label>Pasta de destino em Fotos &amp; Evidências (opcional — em branco usa a raiz oficial automaticamente)<br><input id="cronogramaPastasDestino" type="url" style="width:100%;box-sizing:border-box" placeholder="${CRONOGRAMA_PASTAS_FOTOS_RAIZ_URL}"></label></p>
        <p style="font-size:12px;color:#555;">Em branco (ou com o link da raiz oficial), o sistema cria/reutiliza <code>Ano / MM_MÊS_ANO / Categoria / DD.MM.AAAA — Tema</code>. Também aceita o link direto de uma pasta mensal já existente (ex.: <code>10_OUTUBRO_2026</code>).</p>
        <button type="button" id="cronogramaPastasConsultar">Conferir pastas previstas</button>
        <button type="button" id="cronogramaPastasCriar" disabled>Confirmar criação das pastas</button>
        <button type="button" id="cronogramaPastasFechar">Fechar</button>
        <p id="cronogramaPastasStatus" role="status"></p><div id="cronogramaPastasLista" style="max-height:45vh;overflow:auto"></div>`;
    const fonte = document.getElementById('cronogramaPastasFonte');
    fonte.value = calendario;
    for (const option of fonte.options) option.disabled = !cronogramaPastasPodeEditar(option.value);
    const mesEl = document.getElementById('cronogramaPastasMes');
    const anoEl = document.getElementById('cronogramaPastasAno');
    const destino = document.getElementById('cronogramaPastasDestino');
    const restaurarDestino = () => {
        destino.value = localStorage.getItem(`cronograma_pastas_fotos_${anoEl.value}_${mesEl.value}_${fonte.value}`) || '';
    };
    const invalidar = () => {
        cronogramaPastasEstado.previa = null;
        document.getElementById('cronogramaPastasCriar').disabled = true;
        document.getElementById('cronogramaPastasLista').textContent = '';
    };
    for (const campo of [fonte, mesEl, anoEl]) campo.addEventListener('change', () => { restaurarDestino(); invalidar(); });
    destino.addEventListener('input', invalidar);
    document.getElementById('cronogramaPastasConsultar').onclick = () => cronogramaPastasExecutar(false, Number(mesEl.value), Number(anoEl.value));
    document.getElementById('cronogramaPastasCriar').onclick = () => cronogramaPastasExecutar(true, Number(mesEl.value), Number(anoEl.value));
    document.getElementById('cronogramaPastasFechar').onclick = () => {
        if (!cronogramaPastasEstado.busy) modal.close();
    };
    restaurarDestino(); modal.showModal();
}

async function cronogramaPastasExecutar(confirmar, mes, ano) {
    const estado = cronogramaPastasEstado;
    if (estado.busy) return;
    const modal = document.getElementById('cronogramaPastasModal');
    const status = document.getElementById('cronogramaPastasStatus');
    const fonte = document.getElementById('cronogramaPastasFonte').value;
    if (!cronogramaPastasPodeEditar(fonte)) return;
    const link = document.getElementById('cronogramaPastasDestino').value.trim();
    let pastaId = '';
    if (link) {
        try {
            pastaId = cronogramaPastasExtrairIdLink(link);
        } catch {
            status.textContent = 'Informe um link válido de pasta do Google Drive ou deixe em branco para usar a raiz oficial.';
            return;
        }
    }
    if (confirmar && (!estado.previa || !confirm('Criar as pastas previstas abaixo? As existentes serão reutilizadas. Nenhum evento será marcado como realizado.'))) return;
    estado.busy = true;
    modal.querySelectorAll('button,input,select').forEach(el => { el.disabled = true; });
    status.textContent = confirmar ? 'Preparando as pastas. Aguarde a confirmação…' : 'Conferindo cronograma e pastas existentes…';
    try {
        const payload = { mes, ano, fonte, confirmar, assinatura: confirmar ? estado.previa.assinatura : undefined };
        if (pastaId) payload.pastaId = pastaId;
        const resposta = await fetch('/api/cronograma-pastas', {
            method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await authTokenDashboard(), apikey: SUPABASE_KEY },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(120000)
        });
        const dados = await resposta.json();
        if (!resposta.ok) throw new Error(dados.erro || 'Falha ao preparar pastas.');
        estado.previa = confirmar ? null : dados;
        if (link) localStorage.setItem(`cronograma_pastas_fotos_${ano}_${mes}_${fonte}`, link);
        else localStorage.removeItem(`cronograma_pastas_fotos_${ano}_${mes}_${fonte}`);

        const lista = document.getElementById('cronogramaPastasLista'); lista.replaceChildren();
        if (dados.caminho) {
            const pCaminho = document.createElement('p');
            const strong = document.createElement('strong');
            strong.textContent = 'Caminho: ';
            pCaminho.appendChild(strong);
            pCaminho.appendChild(document.createTextNode(dados.caminho));
            lista.appendChild(pCaminho);
        }
        const estrutura = Array.isArray(dados.estrutura) ? dados.estrutura : [];
        for (const nivel of estrutura) {
            const linha = document.createElement('p');
            const rotuloNivel = nivel.nivel === 'ano' ? 'Ano' : nivel.nivel === 'mes' ? 'Mês' : 'Categoria';
            linha.textContent = `[${rotuloNivel}] ${nivel.situacao === 'criar' ? 'A criar' : nivel.situacao === 'criada' ? 'Criada' : 'Já existe'} — ${nivel.nome} `;
            if (nivel.id) {
                const a = document.createElement('a'); a.href = 'https://drive.google.com/drive/folders/' + nivel.id;
                a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = 'Abrir pasta'; linha.appendChild(a);
            }
            lista.appendChild(linha);
        }
        const itens = Array.isArray(dados.itens) ? dados.itens : [];
        for (const item of itens) {
            const linha = document.createElement('p');
            linha.textContent = `${item.situacao === 'criar' ? 'A criar' : item.situacao === 'criada' ? 'Criada' : 'Já existe'} — ${item.nome} `;
            if (item.id) {
                const a = document.createElement('a'); a.href = 'https://drive.google.com/drive/folders/' + item.id;
                a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = 'Abrir pasta'; linha.appendChild(a);
            }
            lista.appendChild(linha);
        }
        const temAlgo = itens.length > 0 || estrutura.length > 0;
        status.textContent = itens.length
            ? (confirmar ? 'Pastas preparadas. O cronograma e a seleção de fotos permanecem como estavam.' : 'Confira os nomes e o caminho antes de confirmar a criação.')
            : (temAlgo ? 'Nenhum tema previsto nesta competência e calendário.' : 'Nenhum tema previsto nesta competência e calendário.');
    } catch (err) {
        estado.previa = null;
        status.textContent = err.message + (confirmar ? ' Algumas pastas podem ter sido criadas. Consulte novamente para continuar sem repetir as já preparadas.' : '');
    } finally {
        estado.busy = false;
        modal.querySelectorAll('button,input,select').forEach(el => { el.disabled = false; });
        const temItens = Boolean(estado.previa?.itens?.length);
        const temPendenteEstrutura = Boolean(estado.previa?.estrutura?.some(e => e.situacao === 'criar'));
        const temPendenteItem = Boolean(estado.previa?.itens?.some(i => i.situacao === 'criar'));
        document.getElementById('cronogramaPastasCriar').disabled = !(temItens && (temPendenteEstrutura || temPendenteItem));
    }
}
