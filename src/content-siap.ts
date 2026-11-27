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
    const emTelaFrequencia = Boolean(document.querySelector("#cphFuncionalidade_cphCampos_ControleFrequenciaAluno") || document.querySelector(".listaDeAlunos"));

    const turmaInput = getInputVal("#cphFuncionalidade_cphCampos_txtTurma");
    const composicaoInput = getInputVal("#cphFuncionalidade_cphCampos_txtComposicao");
    const disciplinaInput = getInputVal("#cphFuncionalidade_cphCampos_txtDisciplina");
    const dataInput = getInputVal("#cphFuncionalidade_cphCampos_txtDataSelecionada");

    let turma = turmaInput ? turmaInput.replace(/[ªº]/g, "").replace(/\s+/g, "").toUpperCase() : "Não identificada";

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
    const colunaFrequenciaPronta = Boolean(document.querySelector(`.listaDeFrequencias[data-data="${dataSelecionada}"]`) || document.querySelector(".listaDeFrequencias"));

    return {
        emTelaFrequencia,
        turma,
        turmasDisponiveisNoSIAP,
        componenteCurricular: disciplinaInput || "Não identificado",
        dataSelecionada,
        colunaFrequenciaPronta,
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
        throw new Error(`Dia ${dataAlvo} (${dataCanonica}) não encontrado no calendário visível do SIAP.`);
    }

    window.setTimeout(() => {
        celulaDia.click();
    }, 50);

    return { jaEstavaNaData: false, clicou: true };
}

function preencherFrequenciaNoDOM(alunosPlanilha: AlunoFrequencia[], dataAlvo?: string): { preenchidos: number; naoEncontrados: string[] } {
    const dataNaTela = getInputVal("#cphFuncionalidade_cphCampos_txtDataSelecionada") || dataAlvo || "";

    const alunosAtivosSIAP = extrairAlunosAtivosDOM();
    const mapaNomeParaMatricula = new Map<string, string>();
    alunosAtivosSIAP.forEach((a) => {
        mapaNomeParaMatricula.set(normalizarTexto(a.nome), a.matricula);
    });

    const containerFrequencia = document.querySelector<HTMLElement>(`.listaDeFrequencias[data-data="${dataNaTela}"]`) || document.querySelector<HTMLElement>(".listaDeFrequencias");

    if (!containerFrequencia) {
        throw new Error(`Coluna de frequência para ${dataNaTela} não encontrada na tela do SIAP.`);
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
    // Agenda o clique 60ms depois para responder ao popup ANTES do postback do ASP.NET
    window.setTimeout(() => {
        btnSalvar.click();
    }, 60);
}

// ============================================================================
// EXECUÇÃO 100% SOB DEMANDA (ZERO OBSERVERS RODANDO EM SEGUNDO PLANO)
// ============================================================================
chrome.runtime.onMessage.addListener((msg: MensagemExtensao, _sender, sendResponse) => {
    try {
        if (msg.acao === "LER_CONTEXTO_SIAP") {
            sendResponse({ ok: true, dados: lerContextoSIAP() });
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
            const res = preencherFrequenciaNoDOM(msg.payload.alunos, msg.payload.data);
            sendResponse({ ok: true, dados: res });
            return;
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
