import { AlunoFrequencia, ContextoPaginaSIAP, MensagemExtensao, normalizarTexto, TurmaSIAPItem, validarDataNaoFutura } from "./types";

function getInputVal(seletor: string): string {
    const el = document.querySelector<HTMLInputElement>(seletor);
    return (el?.value || "").trim();
}

function formatarDataCalendarioSIAP(dataStr: string): string {
    const partes = dataStr.split("/").map(Number);
    if (partes.length !== 3) return "";
    const [dia, mes, ano] = partes;
    return `${ano}/${mes}/${dia}`;
}

function isCelulaCalendarioLancada(td: HTMLElement): boolean {
    const cls = (td.className || "").toLowerCase();
    const title = (td.getAttribute("title") || td.getAttribute("data-original-title") || "").toLowerCase();
    const attrLancado = (td.getAttribute("data-lancado") || td.getAttribute("data-frequencia") || "").toLowerCase();

    if (attrLancado === "true" || attrLancado === "1" || /lancad|frequencia-ok|com-aula|registrad|success|verde|concluid/.test(cls) || /frequ[eê]ncia\s+lan[cç]ada|chamada\s+realizada|j[aá]\s+lan[cç]ad/.test(title)) {
        return true;
    }

    // Verifica cor de fundo verde típica de dias lançados no calendário do SIAP
    const bg = window.getComputedStyle(td).backgroundColor;
    const matchRgb = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (matchRgb) {
        const r = Number(matchRgb[1]);
        const g = Number(matchRgb[2]);
        const b = Number(matchRgb[3]);
        // Verde predominante (ex: rgb(40, 167, 69), rgb(25, 135, 84), rgb(76, 175, 80), rgb(212, 237, 218))
        if (g > 110 && g - r >= 25 && g - b >= 20) {
            return true;
        }
    }

    return false;
}

function verificarDiasJaLancadosNoCalendario(datasPlanilha: string[]): string[] {
    const jaLancados: string[] = [];
    for (const dataStr of datasPlanilha) {
        const canonica = formatarDataCalendarioSIAP(dataStr);
        if (!canonica) continue;
        const td = document.querySelector<HTMLElement>(`#cphFuncionalidade_cphCampos_CalendarioMensal td[data-canonica="${canonica}"]`);
        if (td && isCelulaCalendarioLancada(td)) {
            jaLancados.push(dataStr);
        }
    }
    return jaLancados;
}

function detectarTurmasNoSIAP(turmaAtual: string): TurmaSIAPItem[] {
    const lista: TurmaSIAPItem[] = [];
    const vistos = new Set<string>();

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
    const turmaInput = getInputVal("#cphFuncionalidade_cphCampos_txtTurma");
    const composicaoInput = getInputVal("#cphFuncionalidade_cphCampos_txtComposicao");
    const disciplinaInput = getInputVal("#cphFuncionalidade_cphCampos_txtDisciplina");
    const dataInput = getInputVal("#cphFuncionalidade_cphCampos_txtDataSelecionada");

    const alunosAtivos = extrairAlunosAtivosDOM();
    const containerControle = document.querySelector("#cphFuncionalidade_cphCampos_ControleFrequenciaAluno") || document.querySelector(".listaDeAlunos");

    const emTelaFrequencia = Boolean(containerControle && (alunosAtivos.length > 0 || turmaInput));

    let turma = emTelaFrequencia && turmaInput ? turmaInput.replace(/[ªº]/g, "").replace(/\s+/g, "").toUpperCase() : "Não identificada";

    const matchCurso = composicaoInput.match(/Técnico em\s+([A-Za-zÀ-ÿ\s]+)$/i);
    if (turma !== "Não identificada" && matchCurso) {
        const curso = matchCurso[1].trim().toUpperCase();
        if (!turma.includes(curso)) {
            turma = `${turma} ${curso}`;
        }
    }

    const dataSelecionada = emTelaFrequencia ? dataInput : "";
    const turmasDisponiveisNoSIAP = detectarTurmasNoSIAP(turma);

    const colunaEspecifica = dataSelecionada ? document.querySelector(`.listaDeFrequencias[data-data="${dataSelecionada}"]`) : null;
    const qualquerColuna = document.querySelector(".listaDeFrequencias");
    const colunaFrequenciaPronta = Boolean(emTelaFrequencia && (colunaEspecifica || (qualquerColuna && !qualquerColuna.getAttribute("data-data"))));

    return {
        emTelaFrequencia,
        turma,
        turmasDisponiveisNoSIAP,
        componenteCurricular: disciplinaInput || "Não identificado",
        dataSelecionada,
        colunaFrequenciaPronta,
        dataFuturaBloqueada: dataSelecionada ? !validarDataNaoFutura(dataSelecionada) : false,
        alunosNaTela: emTelaFrequencia ? alunosAtivos.map((a) => a.nome) : [],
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

function dispararTrocaDataNoSIAP(dataAlvo: string): { jaEstavaNaData: boolean; clicou: boolean } {
    const dataAtual = getInputVal("#cphFuncionalidade_cphCampos_txtDataSelecionada");
    const colunaAtual = document.querySelector(`.listaDeFrequencias[data-data="${dataAlvo}"]`);

    if (dataAtual === dataAlvo && colunaAtual) {
        return { jaEstavaNaData: true, clicou: false };
    }

    const dataCanonica = formatarDataCalendarioSIAP(dataAlvo);
    if (!dataCanonica) {
        throw new Error(`Formato de data inválido: ${dataAlvo}`);
    }

    const celulaDia = document.querySelector<HTMLElement>(`#cphFuncionalidade_cphCampos_CalendarioMensal td[data-canonica="${dataCanonica}"]`);
    if (!celulaDia) {
        throw new Error(`Dia ${dataAlvo} não encontrado no calendário deste mês no SIAP. Mude o mês no calendário do SIAP e tente novamente.`);
    }

    document.querySelectorAll(".listaDeFrequencias").forEach((el) => {
        el.setAttribute("data-obsoleta", "true");
    });

    window.setTimeout(() => {
        celulaDia.click();
    }, 50);

    return { jaEstavaNaData: false, clicou: true };
}

async function preencherFrequenciaNoDOM(alunosPlanilha: AlunoFrequencia[], dataAlvo?: string): Promise<{ preenchidos: number; naoEncontrados: string[] }> {
    const dataNaTela = getInputVal("#cphFuncionalidade_cphCampos_txtDataSelecionada") || dataAlvo || "";

    const alunosAtivosSIAP = extrairAlunosAtivosDOM();
    const mapaNomeParaMatricula = new Map<string, string>();
    alunosAtivosSIAP.forEach((a) => {
        mapaNomeParaMatricula.set(normalizarTexto(a.nome), a.matricula);
    });

    const containerFrequencia = document.querySelector<HTMLElement>(`.listaDeFrequencias[data-data="${dataNaTela}"]:not([data-obsoleta="true"])`) || document.querySelector<HTMLElement>(`.listaDeFrequencias[data-data="${dataNaTela}"]`) || document.querySelector<HTMLElement>('.listaDeFrequencias:not([data-obsoleta="true"])');

    if (!containerFrequencia) {
        throw new Error(`A grade de chamada de ${dataNaTela} ainda não terminou de carregar no SIAP.`);
    }

    let preenchidos = 0;
    const naoEncontrados: string[] = [];

    for (const alunoPlanilha of alunosPlanilha) {
        const nomeNorm = normalizarTexto(alunoPlanilha.nome);
        const matricula = mapaNomeParaMatricula.get(nomeNorm);

        if (!matricula) {
            naoEncontrados.push(alunoPlanilha.nome);
            continue;
        }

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

            if (ausenteAtual !== desejaFalta) {
                celula.click();
                await new Promise((r) => setTimeout(r, 35));

                const ausenteDepois = (celula.getAttribute("data-ausente") || "").toLowerCase() === "true";
                if (ausenteDepois !== desejaFalta) {
                    celula.click();
                    await new Promise((r) => setTimeout(r, 40));
                }
            }
            alunoProcessado = true;
        }

        if (alunoProcessado) {
            preenchidos++;
        }
    }

    return { preenchidos, naoEncontrados };
}

function dispararSalvarNoSIAP(): void {
    const btnSalvar = document.querySelector<HTMLElement>("#cphFuncionalidade_btnAlterar");
    if (!btnSalvar) {
        throw new Error("Botão Salvar (#cphFuncionalidade_btnAlterar) não encontrado na tela do SIAP.");
    }
    window.setTimeout(() => {
        btnSalvar.click();
    }, 80);
}

chrome.runtime.onMessage.addListener((msg: MensagemExtensao | { acao: "VERIFICAR_DIAS_LANCADOS_SIAP"; payload: { datas: string[] } }, _sender, sendResponse) => {
    try {
        if (msg.acao === "LER_CONTEXTO_SIAP") {
            sendResponse({ ok: true, dados: lerContextoSIAP() });
            return;
        }

        if (msg.acao === "VERIFICAR_DIAS_LANCADOS_SIAP") {
            const jaLancados = verificarDiasJaLancadosNoCalendario(msg.payload?.datas || []);
            sendResponse({ ok: true, dados: jaLancados });
            return;
        }

        if (msg.acao === "SELECIONAR_TURMA_SIAP") {
            const trocou = selecionarTurmaNoSIAP(msg.payload.turmaId);
            sendResponse({ ok: trocou, erro: trocou ? undefined : "Seletor de turma não encontrado nesta tela." });
            return;
        }

        if (msg.acao === "SELECIONAR_DATA_SIAP") {
            const resultado = dispararTrocaDataNoSIAP(msg.payload.data);
            sendResponse({ ok: true, dados: resultado });
            return;
        }

        if (msg.acao === "PREENCHER_DIA_SIAP") {
            preencherFrequenciaNoDOM(msg.payload.alunos, msg.payload.data)
                .then((res) => sendResponse({ ok: true, dados: res }))
                .catch((err: any) => sendResponse({ ok: false, erro: err?.message || "Erro ao preencher células." }));
            return true;
        }

        if (msg.acao === "SALVAR_DIA_SIAP") {
            dispararSalvarNoSIAP();
            sendResponse({ ok: true });
            return;
        }
    } catch (err: any) {
        sendResponse({ ok: false, erro: err?.message || "Erro no script do SIAP." });
    }
});
