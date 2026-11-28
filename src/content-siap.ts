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

function converterCanonicaParaBR(canonica: string): string {
    const partes = canonica.split("/").map(Number);
    if (partes.length !== 3) return "";
    const [ano, mes, dia] = partes;
    return `${String(dia).padStart(2, "0")}/${String(mes).padStart(2, "0")}/${ano}`;
}

function isCelulaCalendarioComAula(td: HTMLElement): boolean {
    const lancFreq = (td.getAttribute("data-lancamento-frequencia") || "").toLowerCase();
    return lancFreq === "true";
}

function isCelulaCalendarioLancada(td: HTMLElement): boolean {
    const executado = (td.getAttribute("data-executado") || "").toLowerCase();
    if (executado === "true" || executado === "1") {
        return true;
    }

    const cls = (td.className || "").toLowerCase();
    const title = (td.getAttribute("title") || td.getAttribute("data-original-title") || "").toLowerCase();
    if (/lancad|frequencia-ok|registrad|success|concluid/.test(cls) || /frequ[eê]ncia\s+lan[cç]ada|chamada\s+realizada|j[aá]\s+lan[cç]ad/.test(title)) {
        return true;
    }

    return false;
}

interface StatusCalendarioSIAP {
    diasComAulaNoMes: string[];
    diasJaLancados: string[];
    diasSemAulaNaPlanilha: string[];
}

function inspecionarCalendarioSIAP(datasPlanilha: string[]): StatusCalendarioSIAP {
    const diasComAulaNoMes: string[] = [];
    const diasJaLancados: string[] = [];
    const diasSemAulaNaPlanilha: string[] = [];

    const celulasComAula = document.querySelectorAll<HTMLElement>('#cphFuncionalidade_cphCampos_CalendarioMensal td[data-lancamento-frequencia="True"]');
    celulasComAula.forEach((td) => {
        const canonica = td.getAttribute("data-canonica") || "";
        const dataBR = converterCanonicaParaBR(canonica);
        if (dataBR) {
            diasComAulaNoMes.push(dataBR);
        }
    });

    for (const dataStr of datasPlanilha) {
        const canonica = formatarDataCalendarioSIAP(dataStr);
        if (!canonica) continue;

        const td = document.querySelector<HTMLElement>(`#cphFuncionalidade_cphCampos_CalendarioMensal td[data-canonica="${canonica}"]`);
        if (!td) {
            continue;
        }

        if (!isCelulaCalendarioComAula(td)) {
            diasSemAulaNaPlanilha.push(dataStr);
            continue;
        }

        if (isCelulaCalendarioLancada(td)) {
            diasJaLancados.push(dataStr);
        }
    }

    return {
        diasComAulaNoMes,
        diasJaLancados,
        diasSemAulaNaPlanilha,
    };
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
    const mesCalendarioEl = document.querySelector<HTMLSelectElement>("#selectMesCalendarioMensal");
    const mesCalendarioVisivel = (mesCalendarioEl?.value || "").trim();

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

    const colunasEspecificas = dataSelecionada ? document.querySelectorAll(`.listaDeFrequencias[data-data="${dataSelecionada}"]`) : [];
    const qualquerColuna = document.querySelector(".listaDeFrequencias");
    const colunaFrequenciaPronta = Boolean(emTelaFrequencia && (colunasEspecificas.length > 0 || (qualquerColuna && !qualquerColuna.getAttribute("data-data"))));

    return {
        emTelaFrequencia,
        turma,
        turmasDisponiveisNoSIAP,
        componenteCurricular: disciplinaInput || "Não identificado",
        dataSelecionada,
        mesCalendarioVisivel,
        colunaFrequenciaPronta,
        quantidadeAulasDia: colunasEspecificas.length || 1,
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
    const colunasAtuais = document.querySelectorAll(`.listaDeFrequencias[data-data="${dataAlvo}"]`);

    if (dataAtual === dataAlvo && colunasAtuais.length > 0) {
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

    if (!isCelulaCalendarioComAula(celulaDia)) {
        const motivo = celulaDia.getAttribute("original-title") || celulaDia.getAttribute("title") || "Sem aula desta disciplina neste dia";
        throw new Error(`Dia ${dataAlvo} não possui aula habilitada para frequência (${motivo}).`);
    }

    document.querySelectorAll(".listaDeFrequencias").forEach((el) => {
        el.setAttribute("data-obsoleta", "true");
    });

    window.setTimeout(() => {
        celulaDia.click();
    }, 50);

    return { jaEstavaNaData: false, clicou: true };
}

function lerEstadoCelulaSIAP(celula: HTMLElement): "FALTA" | "PRESENTE" | "OUTRO" {
    const attr = (celula.getAttribute("data-ausente") || "").trim().toLowerCase();
    const txt = (celula.textContent || "")
        .replace(/\u00a0/g, " ")
        .trim()
        .toUpperCase();

    if (attr === "true" && txt === "F") return "FALTA";
    if (attr === "false" && (txt === "•" || txt === ".")) return "PRESENTE";

    return "OUTRO";
}

function isCelulaEditavel(celula: HTMLElement): boolean {
    const bloqueado = (celula.getAttribute("data-bloqueado") || "").toLowerCase() === "true";
    const situacao = (celula.getAttribute("data-situacao") || "").toLowerCase();
    const codigoSituacao = (celula.getAttribute("data-codigosituacao") || "").toUpperCase();
    return !bloqueado && codigoSituacao === "N" && !situacao.includes("transfer") && !situacao.includes("remov") && !situacao.includes("desist");
}

/**
 * Clica na célula do SIAP e aguarda o callback `renderizaItem()` do AJAX `WMAlteraAusencia`
 * atualizar efetivamente o DOM (`data-ausente` e `textContent`).
 * Não usa tempo fixo cego: resolve imediatamente assim que o servidor responder.
 */
function clicarEAguardarRespostaSIAP(celula: HTMLElement, estadoEsperado: "FALTA" | "PRESENTE", nomeAluno: string, numeroAula: string, timeoutMs = 5000): Promise<void> {
    if (lerEstadoCelulaSIAP(celula) === estadoEsperado) {
        return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
        let finalizado = false;

        const concluir = () => {
            if (finalizado) return;
            finalizado = true;
            observer.disconnect();
            window.clearTimeout(timer);
            resolve();
        };

        const observer = new MutationObserver(() => {
            if (lerEstadoCelulaSIAP(celula) === estadoEsperado) {
                concluir();
            }
        });

        observer.observe(celula, {
            attributes: true,
            attributeFilter: ["data-ausente"],
            childList: true,
            characterData: true,
            subtree: true,
        });

        const timer = window.setTimeout(() => {
            if (finalizado) return;
            finalizado = true;
            observer.disconnect();
            reject(new Error(`Timeout (${timeoutMs}ms): o servidor do SIAP não confirmou a alteração de ${nomeAluno} (Aula ${numeroAula}) para ${estadoEsperado}.`));
        }, timeoutMs);

        // Dispara o clique após o MutationObserver já estar escutando a célula
        celula.click();
    });
}

interface ItemAuditoria {
    matricula: string;
    nome: string;
    esperado: "FALTA" | "PRESENTE";
}

interface DivergenciaChamada {
    matricula: string;
    nome: string;
    aula: string;
    esperado: "FALTA" | "PRESENTE";
    encontrado: string;
    celula: HTMLElement;
}

function auditarChamadaNoDOM(containersFrequencia: HTMLElement[], gabarito: ItemAuditoria[]): DivergenciaChamada[] {
    const divergencias: DivergenciaChamada[] = [];

    for (const item of gabarito) {
        for (const containerAula of containersFrequencia) {
            const numeroAula = containerAula.getAttribute("data-numeroaula") || "?";
            const celula = containerAula.querySelector<HTMLElement>(`.itens .item[data-matricula="${item.matricula}"]`);
            if (!celula || !isCelulaEditavel(celula)) continue;

            const estadoAtual = lerEstadoCelulaSIAP(celula);
            if (estadoAtual !== item.esperado) {
                divergencias.push({
                    matricula: item.matricula,
                    nome: item.nome,
                    aula: numeroAula,
                    esperado: item.esperado,
                    encontrado: `${estadoAtual} (attr=${celula.getAttribute("data-ausente")}, txt=${(celula.textContent || "").trim()})`,
                    celula,
                });
            }
        }
    }

    return divergencias;
}

async function preencherFrequenciaNoDOM(alunosPlanilha: AlunoFrequencia[], dataAlvo?: string): Promise<{ preenchidos: number; aulasPreenchidas: number; naoEncontrados: string[] }> {
    const dataNaTela = getInputVal("#cphFuncionalidade_cphCampos_txtDataSelecionada") || dataAlvo || "";

    const alunosAtivosSIAP = extrairAlunosAtivosDOM();
    const mapaNomeParaAlunoSIAP = new Map<string, { matricula: string; nome: string }>();
    alunosAtivosSIAP.forEach((a) => {
        mapaNomeParaAlunoSIAP.set(normalizarTexto(a.nome), { matricula: a.matricula, nome: a.nome });
    });

    let containersFrequencia = Array.from(document.querySelectorAll<HTMLElement>(`.listaDeFrequencias[data-data="${dataNaTela}"]:not([data-obsoleta="true"])`));

    if (containersFrequencia.length === 0) {
        containersFrequencia = Array.from(document.querySelectorAll<HTMLElement>(`.listaDeFrequencias[data-data="${dataNaTela}"]`));
    }

    if (containersFrequencia.length === 0) {
        containersFrequencia = Array.from(document.querySelectorAll<HTMLElement>('.listaDeFrequencias:not([data-obsoleta="true"])'));
    }

    if (containersFrequencia.length === 0) {
        throw new Error(`A grade de chamada de ${dataNaTela} ainda não terminou de carregar no SIAP.`);
    }

    containersFrequencia.sort((a, b) => {
        const na = Number(a.getAttribute("data-numeroaula") || "0");
        const nb = Number(b.getAttribute("data-numeroaula") || "0");
        return na - nb;
    });

    const gabarito: ItemAuditoria[] = [];
    const naoEncontrados: string[] = [];
    const matriculasMapeadas = new Set<string>();

    for (const alunoPlanilha of alunosPlanilha) {
        const nomeNorm = normalizarTexto(alunoPlanilha.nome);
        const alunoSIAP = mapaNomeParaAlunoSIAP.get(nomeNorm);

        if (!alunoSIAP) {
            naoEncontrados.push(alunoPlanilha.nome);
            continue;
        }

        matriculasMapeadas.add(alunoSIAP.matricula);
        gabarito.push({
            matricula: alunoSIAP.matricula,
            nome: alunoSIAP.nome,
            esperado: alunoPlanilha.status === "FALTA" ? "FALTA" : "PRESENTE",
        });
    }

    for (const ativoSIAP of alunosAtivosSIAP) {
        if (!matriculasMapeadas.has(ativoSIAP.matricula)) {
            gabarito.push({
                matricula: ativoSIAP.matricula,
                nome: ativoSIAP.nome,
                esperado: "PRESENTE",
            });
        }
    }

    // Executa estritamente em fila sequencial: cada clique espera o AJAX `WMAlteraAusencia`
    // do SIAP responder e renderizar o novo estado no DOM antes de iniciar o próximo clique.
    const divergenciasIniciais = auditarChamadaNoDOM(containersFrequencia, gabarito);
    for (const div of divergenciasIniciais) {
        await clicarEAguardarRespostaSIAP(div.celula, div.esperado, div.nome, div.aula);
    }

    // Auditoria final pós-sincronização antes de liberar o botão Salvar
    const divergenciasFinais = auditarChamadaNoDOM(containersFrequencia, gabarito);
    if (divergenciasFinais.length > 0) {
        const resumoErros = divergenciasFinais
            .slice(0, 4)
            .map((d) => `${d.nome} (Aula ${d.aula}: esperado ${d.esperado}, atual ${d.encontrado})`)
            .join("; ");
        throw new Error(`Auditoria bloqueou o salvamento de ${dataNaTela}: ${divergenciasFinais.length} célula(s) divergentes (${resumoErros}).`);
    }

    return {
        preenchidos: gabarito.length,
        aulasPreenchidas: containersFrequencia.length,
        naoEncontrados,
    };
}

function dispararSalvarNoSIAP(): void {
    const btnSalvar = document.querySelector<HTMLElement>("#cphFuncionalidade_btnAlterar");
    if (!btnSalvar) {
        throw new Error("Botão Salvar (#cphFuncionalidade_btnAlterar) não encontrado na tela do SIAP.");
    }
    window.setTimeout(() => {
        btnSalvar.click();
    }, 100);
}

chrome.runtime.onMessage.addListener((msg: MensagemExtensao | { acao: "INSPECIONAR_CALENDARIO_SIAP"; payload: { datas: string[] } }, _sender, sendResponse) => {
    try {
        if (msg.acao === "LER_CONTEXTO_SIAP") {
            sendResponse({ ok: true, dados: lerContextoSIAP() });
            return;
        }

        if (msg.acao === "INSPECIONAR_CALENDARIO_SIAP") {
            const status = inspecionarCalendarioSIAP(msg.payload?.datas || []);
            sendResponse({ ok: true, dados: status });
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
