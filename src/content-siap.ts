import { AlunoFrequencia, ContextoPaginaSIAP, MensagemExtensao, normalizarTexto, TurmaSIAPItem, validarDataNaoFutura } from "./types";

function getInputVal(seletor: string): string {
    const el = document.querySelector<HTMLInputElement>(seletor);
    return (el?.value || "").trim();
}

function formatarDataCalendarioSIAP(dataStr: string): string {
    // Converte "17/11/2026" -> "2026/11/17" ou "2026/11/3" (sem zero à esquerda no dia/mês, padrão data-canonica do SIAP)
    const partes = dataStr.split("/").map(Number);
    if (partes.length !== 3) return "";
    const [dia, mes, ano] = partes;
    return `${ano}/${mes}/${dia}`;
}

function detectarTurmasNoSIAP(turmaAtual: string): TurmaSIAPItem[] {
    const lista: TurmaSIAPItem[] = [];
    const vistos = new Set<string>();

    // Se estiver na tela de listagem de diários (DiarioEscolarListagem.aspx), captura as turmas da tabela
    document.querySelectorAll("table tbody tr").forEach((tr) => {
        const celulas = Array.from(tr.querySelectorAll("td")).map((td) => td.textContent?.trim() || "");
        const turmaCelula = celulas.find((t) => /^[1-3][ªº]?\s*[A-Z]\b/i.test(t) && t.length <= 35);
        if (turmaCelula) {
            const norm = turmaCelula.replace(/[ªº]/g, "").toUpperCase();
            const chave = normalizarTexto(norm);
            if (!vistos.has(chave)) {
                vistos.add(chave);
                lista.push({
                    id: norm,
                    nome: norm,
                    ativa: normalizarTexto(norm) === normalizarTexto(turmaAtual),
                });
            }
        }
    });

    // Procura <select> de turmas caso exista na página
    document.querySelectorAll<HTMLSelectElement>("select").forEach((sel) => {
        if (sel.id === "selectMesCalendarioMensal" || sel.id === "ddlAnoBase" || sel.id === "ddlSemestre") return;
        const idOuNome = `${sel.id} ${sel.name}`.toLowerCase();
        const opcoesTexto = Array.from(sel.options).map((o) => o.text.trim());
        if (idOuNome.includes("turma") || opcoesTexto.some((t) => /^[1-3][ªº]?\s*[A-Z]\b/i.test(t))) {
            Array.from(sel.options).forEach((opt) => {
                const txt = opt.text.trim();
                if (!txt || /selecione|todas|escolha/i.test(txt)) return;
                const chave = normalizarTexto(txt);
                if (!vistos.has(chave)) {
                    vistos.add(chave);
                    lista.push({
                        id: opt.value || txt,
                        nome: txt.toUpperCase(),
                        ativa: opt.selected || normalizarTexto(txt) === normalizarTexto(turmaAtual),
                    });
                }
            });
        }
    });

    if (turmaAtual && turmaAtual !== "Não identificada") {
        const chaveAtual = normalizarTexto(turmaAtual);
        if (!vistos.has(chaveAtual)) {
            lista.unshift({
                id: turmaAtual,
                nome: turmaAtual,
                ativa: true,
            });
        }
    }

    return lista;
}

function extrairAlunosAtivosDOM(): { matricula: string; nome: string; ordem: number }[] {
    const ativos: { matricula: string; nome: string; ordem: number }[] = [];
    const itensAlunos = document.querySelectorAll<HTMLElement>(".listaDeAlunos .itens .item");

    itensAlunos.forEach((item) => {
        const matricula = (item.getAttribute("data-matricula") || "").trim();
        const bloqueado = (item.getAttribute("data-bloqueado") || "").toLowerCase() === "true";
        const codigoSituacao = (item.getAttribute("data-codigosituacao") || "").toUpperCase();
        const descSituacao = (item.getAttribute("data-descricaosituacao") || "").toLowerCase();

        // Ignora transferidos, transferência de curso ou registros bloqueados
        if (bloqueado || codigoSituacao !== "N" || descSituacao.includes("transfer") || descSituacao.includes("remov") || descSituacao.includes("desist")) {
            return;
        }

        const textoBruto = (item.querySelector(".aluno")?.textContent || item.textContent || "").trim();
        const matchOrdemNome = textoBruto.match(/^(\d+)\.\s*(.+)$/);
        const ordem = matchOrdemNome ? Number(matchOrdemNome[1]) : 0;
        const nome = (matchOrdemNome ? matchOrdemNome[2] : textoBruto).replace(/\s+/g, " ").trim();

        if (matricula && nome) {
            ativos.push({ matricula, nome, ordem });
        }
    });

    return ativos;
}

function lerContextoSIAP(): ContextoPaginaSIAP {
    const emTelaFrequencia = Boolean(document.querySelector("#cphFuncionalidade_cphCampos_ControleFrequenciaAluno") || document.querySelector(".listaDeAlunos"));

    // 1. Lê Turma e Composição diretamente dos inputs oficiais do SIAP
    const turmaInput = getInputVal("#cphFuncionalidade_cphCampos_txtTurma");
    const composicaoInput = getInputVal("#cphFuncionalidade_cphCampos_txtComposicao");
    const disciplinaInput = getInputVal("#cphFuncionalidade_cphCampos_txtDisciplina");
    const dataInput = getInputVal("#cphFuncionalidade_cphCampos_txtDataSelecionada");

    let turma = turmaInput ? turmaInput.replace(/[ªº]/g, "").replace(/\s+/g, "").toUpperCase() : "Não identificada";

    // Se a composição indicar curso técnico (ex: "162 - Ensino Médio Integrado ... - Técnico em Agronegócio")
    const matchCurso = composicaoInput.match(/Técnico em\s+([A-Za-zÀ-ÿ\s]+)$/i);
    if (turma !== "Não identificada" && matchCurso) {
        const curso = matchCurso[1].trim().toUpperCase();
        if (!turma.includes(curso)) {
            turma = `${turma} ${curso}`;
        }
    }

    const dataSelecionada = dataInput || new Date().toLocaleDateString("pt-BR");
    const alunosAtivos = extrairAlunosAtivosDOM();
    const turmasDisponiveisNoSIAP = detectarTurmasNoSIAP(turma);

    return {
        emTelaFrequencia,
        turma,
        turmasDisponiveisNoSIAP,
        componenteCurricular: disciplinaInput || "Não identificado",
        dataSelecionada,
        dataFuturaBloqueada: !validarDataNaoFutura(dataSelecionada),
        alunosNaTela: alunosAtivos.map((a) => a.nome),
    };
}

function selecionarTurmaNoSIAP(turmaId: string): boolean {
    const selects = Array.from(document.querySelectorAll<HTMLSelectElement>("select"));
    for (const sel of selects) {
        const opt = Array.from(sel.options).find((o) => o.value === turmaId || normalizarTexto(o.text) === normalizarTexto(turmaId));
        if (opt) {
            sel.value = opt.value;
            sel.dispatchEvent(new Event("change", { bubbles: true }));
            return true;
        }
    }
    return false;
}

async function garantirDataSelecionadaNoSIAP(dataAlvo: string): Promise<void> {
    const dataAtual = getInputVal("#cphFuncionalidade_cphCampos_txtDataSelecionada");
    if (dataAtual === dataAlvo) return;

    const dataCanonica = formatarDataCalendarioSIAP(dataAlvo);
    if (!dataCanonica) return;

    const celulaDia = document.querySelector<HTMLElement>(`#cphFuncionalidade_cphCampos_CalendarioMensal td[data-canonica="${dataCanonica}"]`);

    if (celulaDia) {
        celulaDia.click();
        // Aguarda o postback/atualização do acordeão do SIAP carregar a coluna da nova data
        for (let tentativa = 0; tentativa < 20; tentativa++) {
            await new Promise((r) => setTimeout(r, 250));
            const novaData = getInputVal("#cphFuncionalidade_cphCampos_txtDataSelecionada");
            const colunaCarregada = document.querySelector(`.listaDeFrequencias[data-data="${dataAlvo}"]`);
            if (novaData === dataAlvo && colunaCarregada) {
                return;
            }
        }
    }
}

async function preencherFrequenciaNoDOM(alunosPlanilha: AlunoFrequencia[], autoSave: boolean, dataAlvo?: string): Promise<{ preenchidos: number; naoEncontrados: string[] }> {
    if (dataAlvo) {
        await garantirDataSelecionadaNoSIAP(dataAlvo);
    }

    const dataNaTela = getInputVal("#cphFuncionalidade_cphCampos_txtDataSelecionada") || dataAlvo || "";

    // Mapeia alunos ativos do SIAP exclusivamente pelo NOME COMPLETO NORMALIZADO -> matrícula
    const alunosAtivosSIAP = extrairAlunosAtivosDOM();
    const mapaNomeParaMatricula = new Map<string, string>();
    alunosAtivosSIAP.forEach((a) => {
        mapaNomeParaMatricula.set(normalizarTexto(a.nome), a.matricula);
    });

    // Localiza a coluna de frequência correspondente à data (ou a primeira listaDeFrequencias visível)
    const containerFrequencia = document.querySelector<HTMLElement>(`.listaDeFrequencias[data-data="${dataNaTela}"]`) || document.querySelector<HTMLElement>(".listaDeFrequencias");

    if (!containerFrequencia) {
        throw new Error("Coluna de lançamento de frequência não encontrada na tela do SIAP.");
    }

    let preenchidos = 0;
    const naoEncontrados: string[] = [];

    for (const alunoPlanilha of alunosPlanilha) {
        const nomeNorm = normalizarTexto(alunoPlanilha.nome);
        const matricula = mapaNomeParaMatricula.get(nomeNorm);

        if (!matricula) {
            // Aluno está na planilha mas não está ativo no SIAP (transferido/removido ou grafia diferente)
            naoEncontrados.push(alunoPlanilha.nome);
            continue;
        }

        // Busca todas as células dessa matrícula nessa data (caso haja mais de 1 aula geminada no mesmo dia)
        const celulasAluno = Array.from(containerFrequencia.querySelectorAll<HTMLElement>(`.itens .item[data-matricula="${matricula}"]`));

        if (celulasAluno.length === 0) {
            naoEncontrados.push(alunoPlanilha.nome);
            continue;
        }

        const desejaFalta = alunoPlanilha.status === "FALTA";
        let alunoProcessado = false;

        for (const celula of celulasAluno) {
            const bloqueado = (celula.getAttribute("data-bloqueado") || "").toLowerCase() === "true";
            const situacao = (celula.getAttribute("data-situacao") || "").toLowerCase();
            if (bloqueado || situacao.includes("transfer")) continue;

            const ausenteAtual = (celula.getAttribute("data-ausente") || "").toLowerCase() === "true";

            // Alterna apenas se o estado atual no SIAP for diferente do da planilha
            if (ausenteAtual !== desejaFalta) {
                celula.click();
            }
            alunoProcessado = true;
        }

        if (alunoProcessado) {
            preenchidos++;
        }
    }

    if (autoSave) {
        const btnSalvar = document.querySelector<HTMLElement>("#cphFuncionalidade_btnAlterar");
        if (btnSalvar) {
            await new Promise((r) => setTimeout(r, 300));
            btnSalvar.click();
        }
    }

    return { preenchidos, naoEncontrados };
}

// ============================================================================
// MONITORAMENTO AUTOMÁTICO DE MUDANÇA DE TURMA / DATA NO SIAP
// ============================================================================
let ultimaAssinaturaContexto = "";
let debounceTimer: number | undefined;

function verificarENotificarMudanca() {
    clearTimeout(debounceTimer);
    debounceTimer = window.setTimeout(() => {
        const ctx = lerContextoSIAP();
        const assinatura = `${ctx.turma}|${ctx.dataSelecionada}|${ctx.alunosNaTela.length}`;
        if (assinatura !== ultimaAssinaturaContexto) {
            ultimaAssinaturaContexto = assinatura;
            chrome.runtime
                .sendMessage({
                    acao: "CONTEXTO_SIAP_ATUALIZADO",
                    payload: ctx,
                })
                .catch(() => {});
        }
    }, 400);
}

const observer = new MutationObserver(() => verificarENotificarMudanca());
observer.observe(document.body, { childList: true, subtree: true, attributes: true });

chrome.runtime.onMessage.addListener((msg: MensagemExtensao, _sender, sendResponse) => {
    if (msg.acao === "LER_CONTEXTO_SIAP") {
        const ctx = lerContextoSIAP();
        ultimaAssinaturaContexto = `${ctx.turma}|${ctx.dataSelecionada}|${ctx.alunosNaTela.length}`;
        sendResponse({ ok: true, dados: ctx });
    } else if (msg.acao === "SELECIONAR_TURMA_SIAP") {
        const trocou = selecionarTurmaNoSIAP(msg.payload.turmaId);
        sendResponse({ ok: trocou, erro: trocou ? undefined : "Seletor de turma não encontrado nesta tela." });
    } else if (msg.acao === "PREENCHER_DIA_SIAP") {
        preencherFrequenciaNoDOM(msg.payload.alunos, msg.payload.autoSave, msg.payload.data)
            .then((res) => sendResponse({ ok: true, dados: res }))
            .catch((err) => sendResponse({ ok: false, erro: err.message }));
        return true;
    }
});
