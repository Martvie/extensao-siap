import { inspecionarCalendarioConteudoSIAP, lerContextoConteudoSIAP, selecionarDataConteudoSIAP, validarDiaConteudoSIAP } from "./conteudo-programatico-siap";
import { AlunoFrequencia, ContextoPaginaSIAP, EventoTelemetriaSIAP, MaterialApoioOpcao, MensagemExtensao, normalizarTexto, normalizarTurma, SessaoTelemetriaSIAP, SnapshotHtmlTelemetria, TurmaSIAPItem, validarDataNaoFutura } from "./types";

interface PayloadContentSiap {
    datas?: string[];
    mes?: number;
    data?: string;
    turmaId?: string;
    dataAlvo?: string;
    materialApoio?: MaterialApoioOpcao;
    textoMaterialOutros?: string;
    alunos?: AlunoFrequencia[];
}

function getInputVal(seletor: string): string {
    const el = document.querySelector<HTMLInputElement>(seletor);
    return (el?.value || "").trim();
}

function extrairSufixoCursoComposicao(composicao: string): string {
    const textoLimpo = String(composicao || "").trim();
    if (!textoLimpo) return "";

    const semPrefixoCodigo = textoLimpo.replace(/^\d+\s*-\s*/, "");
    const partesTecnico = semPrefixoCodigo.split(/(?:\u2013|\u2014|-)\s*T[eé]cnico(?:\s+(?:em|de|do|da|dos|das))?\s+/i);
    const focoCurso = partesTecnico.length > 1 ? partesTecnico[partesTecnico.length - 1].trim() : semPrefixoCodigo;
    const normCurso = normalizarTexto(focoCurso);

    if (/\bAGRO(NEC|PECU)?\b/i.test(normCurso) || /\bAGRONEGOCIO\b/i.test(normCurso)) {
        return "AGRO";
    }
    if (/\bMARKETING\b/i.test(normCurso) || /\bMKT\b/i.test(normCurso)) {
        return "MARKETING";
    }
    if (/\bADMINISTRACAO\b/i.test(normCurso) || /\bADM\b/i.test(normCurso)) {
        return "ADM";
    }
    if (/\bINFORMATICA\b/i.test(normCurso) || /\bINFO\b/i.test(normCurso)) {
        return "INFO";
    }

    return focoCurso.toUpperCase();
}

function extrairTurmaFallbackDOM(serieInput: string, turnoInput: string): string {
    const serieLimpa = String(serieInput || "").trim();
    const turnoLimpo = String(turnoInput || "").trim();

    // Tenta localizar código de turma (ex.: 1A, 2B, 3º C) em campos/rótulos de identificação
    const rotulos = Array.from(document.querySelectorAll<HTMLElement>(".cabecalho-identificacao label, .cabecalho-identificacao span, .cabecalho-identificacao p"));
    for (const el of rotulos) {
        const txt = (el.textContent || "").trim();
        if (/^turma$/i.test(txt)) {
            const proximoValor = el.parentElement?.nextElementSibling?.querySelector<HTMLInputElement>("input")?.value?.trim() || el.parentElement?.nextElementSibling?.textContent?.trim() || "";
            if (proximoValor && !/^turma$/i.test(proximoValor)) {
                return proximoValor;
            }
        }
    }

    if (serieLimpa) {
        const matchSerie = serieLimpa.match(/^([1-3])\s*[ªº]?\s*s[eé]rie/i);
        if (matchSerie) {
            const base = `${matchSerie[1]}ª SÉRIE`;
            return turnoLimpo ? `${base} ${turnoLimpo}` : base;
        }
    }

    return "";
}

function comporIdentificadorTurmaSIAP(turmaInput: string, composicaoInput: string, serieInput = "", turnoInput = ""): string {
    const turmaEfetiva = String(turmaInput || "").trim() || extrairTurmaFallbackDOM(serieInput, turnoInput);
    const composicaoLimpa = String(composicaoInput || "").trim();

    if (!turmaEfetiva && !composicaoLimpa) {
        return "Não identificada";
    }

    if (!turmaEfetiva) {
        return composicaoLimpa;
    }

    const sufixoCurso = extrairSufixoCursoComposicao(composicaoLimpa);
    if (!sufixoCurso) {
        return turmaEfetiva;
    }

    const turmaNorm = normalizarTurma(turmaEfetiva);
    const sufixoNorm = normalizarTurma(sufixoCurso);

    if (sufixoNorm && turmaNorm.endsWith(sufixoNorm)) {
        return turmaEfetiva;
    }

    return `${turmaEfetiva} ${sufixoCurso}`.trim();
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

export interface StatusCalendarioSIAP {
    mesVisivel: string;
    diasComAulaNoMes: string[];
    diasNoMesAtual: string[];
    diasForaDoMesAtual: string[];
    diasJaLancados: string[];
    diasSemAulaNaPlanilha: string[];
}

function obterMesAnoCalendarioVisivel(): { mes: string; ano: string; rotulo: string } {
    const selMes = document.querySelector<HTMLSelectElement>("#selectMesCalendarioMensal");
    const tabelaMes = document.querySelector<HTMLElement>("#cphFuncionalidade_cphCampos_CalendarioMensal table.mes");
    const mes = (tabelaMes?.getAttribute("mes") || selMes?.value || "").trim();
    const ano = (tabelaMes?.getAttribute("ano") || "").trim();
    const rotulo = selMes?.selectedOptions?.[0]?.text?.trim() || (mes && ano ? `${mes.padStart(2, "0")}/${ano}` : mes);
    return { mes, ano, rotulo };
}

function inspecionarCalendarioSIAP(datasPlanilha: string[]): StatusCalendarioSIAP {
    const diasComAulaNoMes: string[] = [];
    const diasNoMesAtual: string[] = [];
    const diasForaDoMesAtual: string[] = [];
    const diasJaLancados: string[] = [];
    const diasSemAulaNaPlanilha: string[] = [];
    const infoMes = obterMesAnoCalendarioVisivel();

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
            diasForaDoMesAtual.push(dataStr);
            continue;
        }

        diasNoMesAtual.push(dataStr);

        if (!isCelulaCalendarioComAula(td)) {
            diasSemAulaNaPlanilha.push(dataStr);
            continue;
        }

        if (isCelulaCalendarioLancada(td)) {
            diasJaLancados.push(dataStr);
        }
    }

    return {
        mesVisivel: infoMes.rotulo,
        diasComAulaNoMes,
        diasNoMesAtual,
        diasForaDoMesAtual,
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
    const serieInput = getInputVal("#cphFuncionalidade_cphCampos_txtSerie");
    const turnoInput = getInputVal("#cphFuncionalidade_cphCampos_txtTurno");
    const disciplinaInput = getInputVal("#cphFuncionalidade_cphCampos_txtDisciplina");
    const dataInput = getInputVal("#cphFuncionalidade_cphCampos_txtDataSelecionada") || getInputVal("#cphFuncionalidade_cphCampos_txtDataAula");

    const alunosAtivos = extrairAlunosAtivosDOM();
    const alunosNaTela = alunosAtivos.map((a) => a.nome);

    const containersFrequencia = Array.from(document.querySelectorAll<HTMLElement>(".listaDeFrequencias"));
    const gradePronta = containersFrequencia.some((el) => el.getAttribute("data-obsoleta") !== "true" && el.querySelectorAll(".itens .item").length > 0);
    const emTelaFrequencia = Boolean(document.querySelector(".listaDeAlunos") || containersFrequencia.length > 0 || /Frequencia/i.test(window.location.href));

    const turma = comporIdentificadorTurmaSIAP(turmaInput, composicaoInput, serieInput, turnoInput);
    const infoMes = obterMesAnoCalendarioVisivel();
    const dataFuturaBloqueada = Boolean(dataInput && !validarDataNaoFutura(dataInput));

    return {
        turma,
        turmaBrutaSIAP: turmaInput || serieInput || composicaoInput || "",
        dataSelecionada: dataInput,
        dataFuturaBloqueada,
        emTelaFrequencia,
        colunaFrequenciaPronta: gradePronta,
        componenteCurricular: disciplinaInput || composicaoInput || "",
        mesCalendarioVisivel: infoMes.rotulo,
        quantidadeAulasDia: containersFrequencia.length || 1,
        alunosNaTela,
        turmasDisponiveisNoSIAP: detectarTurmasNoSIAP(turma),
    };
}

function selecionarTurmaNoSIAP(turmaId: string): boolean {
    const alvoNorm = normalizarTexto(turmaId);
    const selects = Array.from(document.querySelectorAll<HTMLSelectElement>("select"));

    for (const sel of selects) {
        for (const opt of Array.from(sel.options)) {
            if (normalizarTexto(opt.value) === alvoNorm || normalizarTexto(opt.text) === alvoNorm) {
                sel.value = opt.value;
                sel.dispatchEvent(new Event("change", { bubbles: true }));
                return true;
            }
        }
    }

    const linhas = Array.from(document.querySelectorAll<HTMLElement>("table tbody tr"));
    for (const tr of linhas) {
        const txt = normalizarTexto(tr.textContent || "");
        if (txt.includes(alvoNorm)) {
            const link = tr.querySelector<HTMLElement>("a, button, input[type='submit'], input[type='button']");
            if (link) {
                link.click();
                return true;
            }
        }
    }

    return false;
}

function dispararTrocaMesNoSIAP(mes: number): { alterado: boolean } {
    const selMes = document.querySelector<HTMLSelectElement>("#selectMesCalendarioMensal");
    if (!selMes) return { alterado: false };
    selMes.value = String(mes);
    selMes.dispatchEvent(new Event("change", { bubbles: true }));
    return { alterado: true };
}

function dispararTrocaDataNoSIAP(dataAlvo: string): { jaEstavaNaData: boolean; clicou: boolean } {
    const dataAtual = getInputVal("#cphFuncionalidade_cphCampos_txtDataSelecionada") || getInputVal("#cphFuncionalidade_cphCampos_txtDataAula");
    if (dataAtual && dataAtual === dataAlvo) {
        return { jaEstavaNaData: true, clicou: false };
    }

    const canonica = formatarDataCalendarioSIAP(dataAlvo);
    const celulaDia = canonica ? document.querySelector<HTMLElement>(`#cphFuncionalidade_cphCampos_CalendarioMensal td[data-canonica="${canonica}"]`) : null;

    if (!celulaDia) {
        throw new Error(`Dia ${dataAlvo} não encontrado no mês visível do calendário. Selecione o mês correspondente no SIAP e tente novamente.`);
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

    const divergenciasIniciais = auditarChamadaNoDOM(containersFrequencia, gabarito);
    for (const div of divergenciasIniciais) {
        await clicarEAguardarRespostaSIAP(div.celula, div.esperado, div.nome, div.aula);
    }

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

// ============================================================================
// MOTOR DE TELEMETRIA / DIAGNÓSTICO (DOM + REDE + SNAPSHOTS HTML)
// ============================================================================

const STORAGE_TELEMETRIA_KEY = "siap_telemetria_sessao_v1";

let telemetriaAtiva = false;
let telemetriaInicioPerf = 0;
let ultimoEventoPerf = 0;
let seqEventoId = 0;
let sessaoTelemetria: SessaoTelemetriaSIAP | null = null;
let domObserverTelemetria: MutationObserver | null = null;
let timerPersistTelemetria: number | null = null;
let timerSnapshotPosMutacao: number | null = null;

function gerarSeletorElemento(el: Element | null): string {
    if (!el) return "(desconhecido)";
    const tag = el.tagName.toLowerCase();
    const id = el.id ? `#${el.id}` : "";
    const name = el.getAttribute("name") ? `[name="${el.getAttribute("name")}"]` : "";
    const cls = typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/).slice(0, 3).join(".") : "";
    return `${tag}${id}${name}${cls}`;
}

function extrairAtributosElemento(el: Element | null): Record<string, string> {
    const attrs: Record<string, string> = {};
    if (!el) return attrs;
    for (let i = 0; i < el.attributes.length; i++) {
        const attr = el.attributes[i];
        attrs[attr.name] = attr.value.slice(0, 500);
    }
    return attrs;
}

function persistirTelemetriaDebounced() {
    if (!sessaoTelemetria) return;
    if (timerPersistTelemetria !== null) return;
    timerPersistTelemetria = window.setTimeout(() => {
        timerPersistTelemetria = null;
        if (!sessaoTelemetria) return;
        chrome.storage.local.set({ [STORAGE_TELEMETRIA_KEY]: sessaoTelemetria }).catch(() => {});
    }, 450);
}

function persistirTelemetriaImediato(): Promise<void> {
    if (!sessaoTelemetria) return Promise.resolve();
    if (timerPersistTelemetria !== null) {
        window.clearTimeout(timerPersistTelemetria);
        timerPersistTelemetria = null;
    }
    return chrome.storage.local.set({ [STORAGE_TELEMETRIA_KEY]: sessaoTelemetria }).catch(() => {});
}

function capturarSnapshotHtml(motivo: string): SnapshotHtmlTelemetria | null {
    if (!sessaoTelemetria) return null;
    const htmlCompleto = "<!DOCTYPE html>\n" + document.documentElement.outerHTML;
    const snap: SnapshotHtmlTelemetria = {
        id: `snap_${sessaoTelemetria.snapshotsHtml.length + 1}_${Date.now()}`,
        timestamp: new Date().toISOString(),
        motivo,
        url: window.location.href,
        titulo: document.title,
        html: htmlCompleto,
    };
    sessaoTelemetria.snapshotsHtml.push(snap);
    registrarEventoTelemetria("SNAPSHOT_HTML", "document", {
        snapshotId: snap.id,
        motivo,
        url: snap.url,
        tamanhoBytes: htmlCompleto.length,
    });
    return snap;
}

function registrarEventoTelemetria(tipo: EventoTelemetriaSIAP["tipo"], alvo: string | undefined, detalhes: Record<string, any>, duracaoMs?: number) {
    if (!telemetriaAtiva || !sessaoTelemetria) return;
    const agoraPerf = performance.now();
    const deltaMs = Math.round(agoraPerf - ultimoEventoPerf);
    ultimoEventoPerf = agoraPerf;
    seqEventoId += 1;

    sessaoTelemetria.eventos.push({
        id: seqEventoId,
        timestamp: new Date().toISOString(),
        deltaMs,
        duracaoMs,
        tipo,
        alvo,
        detalhes,
    });

    persistirTelemetriaDebounced();
}

const onTelemetriaClick = (e: MouseEvent) => {
    if (!telemetriaAtiva) return;
    const target = e.target as HTMLElement | null;
    const clicavel = target?.closest("button, a, input, select, td, tr, label, [onclick], [data-matricula], [data-canonica]") || target;
    registrarEventoTelemetria("CLICK", gerarSeletorElemento(clicavel), {
        tagName: clicavel?.tagName || "",
        texto: (clicavel?.textContent || "").replace(/\s+/g, " ").trim().slice(0, 200),
        atributos: extrairAtributosElemento(clicavel),
        x: e.clientX,
        y: e.clientY,
    });
};

const onTelemetriaChange = (e: Event) => {
    if (!telemetriaAtiva) return;
    const target = e.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null;
    if (!target) return;
    const isSelect = target.tagName === "SELECT";
    const textoOpcao = isSelect ? (target as HTMLSelectElement).selectedOptions?.[0]?.text || "" : "";
    registrarEventoTelemetria("CHANGE", gerarSeletorElemento(target), {
        type: (target as HTMLInputElement).type || target.tagName.toLowerCase(),
        value: target.type === "password" ? "***" : target.value,
        checked: (target as HTMLInputElement).checked,
        textoOpcaoSelecionada: textoOpcao,
        atributos: extrairAtributosElemento(target),
    });
};

const onTelemetriaInput = (e: Event) => {
    if (!telemetriaAtiva) return;
    const target = e.target as HTMLInputElement | HTMLTextAreaElement | null;
    if (!target) return;
    registrarEventoTelemetria("INPUT", gerarSeletorElemento(target), {
        type: target.type || target.tagName.toLowerCase(),
        value: target.type === "password" ? "***" : target.value,
        atributos: extrairAtributosElemento(target),
    });
};

const onTelemetriaSubmit = (e: SubmitEvent) => {
    if (!telemetriaAtiva) return;
    const form = e.target as HTMLFormElement | null;
    const dadosForm: Record<string, string> = {};
    if (form) {
        const fd = new FormData(form);
        fd.forEach((val, key) => {
            if (/viewstate|eventvalidation/i.test(key)) {
                dadosForm[key] = `[oculto: ${String(val).length} chars]`;
            } else {
                dadosForm[key] = String(val).slice(0, 300);
            }
        });
    }
    registrarEventoTelemetria("SUBMIT", gerarSeletorElemento(form), {
        action: form?.action || "",
        method: form?.method || "",
        campos: dadosForm,
    });
    capturarSnapshotHtml("Antes de Submit de Formulário");
};

const onTelemetriaPageHide = () => {
    if (!telemetriaAtiva || !sessaoTelemetria) return;
    registrarEventoTelemetria("NAVEGACAO", window.location.href, {
        evento: "pagehide / unload (possível postback completo ou troca de tela)",
    });
    capturarSnapshotHtml("Saída/Recarregamento de Página (pagehide)");
    persistirTelemetriaImediato();
};

const onTelemetriaWindowMessage = (event: MessageEvent) => {
    if (!telemetriaAtiva) return;
    if (event.source !== window || event.data?.origem !== "SIAP_TELEMETRIA_MAIN") return;
    const { tipo, detalhes } = event.data;
    if (tipo === "FETCH" || tipo === "XHR") {
        registrarEventoTelemetria(tipo, detalhes?.url || "", detalhes, detalhes?.duracaoMs);
    } else if (tipo === "POSTBACK_ASPNET") {
        registrarEventoTelemetria("POSTBACK_ASPNET", detalhes?.eventTarget || "", detalhes);
    }
};

function instalarListenersTelemetria() {
    document.addEventListener("click", onTelemetriaClick, true);
    document.addEventListener("change", onTelemetriaChange, true);
    document.addEventListener("input", onTelemetriaInput, true);
    document.addEventListener("submit", onTelemetriaSubmit, true);
    window.addEventListener("pagehide", onTelemetriaPageHide, true);
    window.addEventListener("message", onTelemetriaWindowMessage);

    domObserverTelemetria = new MutationObserver((mutations) => {
        if (!telemetriaAtiva) return;
        const resumoMutacoes: any[] = [];
        let temMudancaEstruturalRelevante = false;

        for (const m of mutations) {
            const alvo = m.target instanceof Element ? m.target : m.target.parentElement;
            if (!alvo) continue;
            const seletor = gerarSeletorElemento(alvo);
            if (m.type === "childList" && (m.addedNodes.length > 0 || m.removedNodes.length > 0)) {
                temMudancaEstruturalRelevante = true;
                const htmlAdicionado = Array.from(m.addedNodes)
                    .filter((n): n is Element => n.nodeType === Node.ELEMENT_NODE)
                    .map((el) => el.outerHTML.slice(0, 1500))
                    .join("\n");

                resumoMutacoes.push({
                    tipo: "childList",
                    alvo: seletor,
                    adicionados: m.addedNodes.length,
                    removidos: m.removedNodes.length,
                    previewHtmlAdicionado: htmlAdicionado || undefined,
                });
            } else if (m.type === "attributes" && m.attributeName) {
                const novoValor = (alvo as HTMLElement).getAttribute(m.attributeName) || "";
                if (/data-ausente|class|style|disabled|value|data-planejado|data-executado/i.test(m.attributeName)) {
                    resumoMutacoes.push({
                        tipo: "attribute",
                        alvo: seletor,
                        atributo: m.attributeName,
                        novoValor: novoValor.slice(0, 200),
                    });
                }
            }
        }

        if (resumoMutacoes.length > 0) {
            registrarEventoTelemetria("DOM_MUTATION", resumoMutacoes[0]?.alvo || "document", {
                totalMutacoes: resumoMutacoes.length,
                amostra: resumoMutacoes.slice(0, 15),
            });

            if (temMudancaEstruturalRelevante) {
                if (timerSnapshotPosMutacao !== null) {
                    window.clearTimeout(timerSnapshotPosMutacao);
                }
                timerSnapshotPosMutacao = window.setTimeout(() => {
                    timerSnapshotPosMutacao = null;
                    capturarSnapshotHtml("Atualização dinâmica do DOM (AJAX / UpdatePanel)");
                }, 700);
            }
        }
    });

    if (document.body) {
        domObserverTelemetria.observe(document.body, {
            childList: true,
            attributes: true,
            subtree: true,
            attributeFilter: ["class", "style", "disabled", "data-ausente", "value", "data-planejado", "data-executado"],
        });
    }
}

function removerListenersTelemetria() {
    document.removeEventListener("click", onTelemetriaClick, true);
    document.removeEventListener("change", onTelemetriaChange, true);
    document.removeEventListener("input", onTelemetriaInput, true);
    document.removeEventListener("submit", onTelemetriaSubmit, true);
    window.removeEventListener("pagehide", onTelemetriaPageHide, true);
    window.removeEventListener("message", onTelemetriaWindowMessage);

    if (domObserverTelemetria) {
        domObserverTelemetria.disconnect();
        domObserverTelemetria = null;
    }
    if (timerSnapshotPosMutacao !== null) {
        window.clearTimeout(timerSnapshotPosMutacao);
        timerSnapshotPosMutacao = null;
    }
}

async function iniciarTelemetria(): Promise<SessaoTelemetriaSIAP> {
    if (telemetriaAtiva && sessaoTelemetria) {
        return sessaoTelemetria;
    }

    telemetriaInicioPerf = performance.now();
    ultimoEventoPerf = telemetriaInicioPerf;
    seqEventoId = 0;

    sessaoTelemetria = {
        ativa: true,
        iniciadaEm: new Date().toISOString(),
        urlInicial: window.location.href,
        tituloInicial: document.title,
        eventos: [],
        snapshotsHtml: [],
    };

    telemetriaAtiva = true;
    instalarListenersTelemetria();

    registrarEventoTelemetria("INICIO_GRAVACAO", window.location.href, {
        userAgent: navigator.userAgent,
        viewport: { width: window.innerWidth, height: window.innerHeight },
    });

    capturarSnapshotHtml("Estado Inicial ao Iniciar Gravação");
    await persistirTelemetriaImediato();
    return sessaoTelemetria;
}

async function pararTelemetria(): Promise<SessaoTelemetriaSIAP | null> {
    if (!sessaoTelemetria) {
        const stored = await chrome.storage.local.get(STORAGE_TELEMETRIA_KEY);
        sessaoTelemetria = (stored[STORAGE_TELEMETRIA_KEY] as SessaoTelemetriaSIAP) || null;
    }

    if (!sessaoTelemetria) {
        telemetriaAtiva = false;
        removerListenersTelemetria();
        return null;
    }

    if (telemetriaAtiva) {
        capturarSnapshotHtml("Estado Final ao Parar Gravação");
        const duracaoTotalMs = Math.round(performance.now() - telemetriaInicioPerf);
        registrarEventoTelemetria(
            "FIM_GRAVACAO",
            window.location.href,
            {
                duracaoTotalMs,
                totalEventos: sessaoTelemetria.eventos.length + 1,
                totalSnapshots: sessaoTelemetria.snapshotsHtml.length,
            },
            duracaoTotalMs,
        );
        sessaoTelemetria.ativa = false;
        sessaoTelemetria.finalizadaEm = new Date().toISOString();
        sessaoTelemetria.duracaoTotalMs = duracaoTotalMs;
    }

    telemetriaAtiva = false;
    removerListenersTelemetria();
    await persistirTelemetriaImediato();
    return sessaoTelemetria;
}

chrome.storage.local
    .get(STORAGE_TELEMETRIA_KEY)
    .then((stored) => {
        const salva = stored[STORAGE_TELEMETRIA_KEY] as SessaoTelemetriaSIAP | undefined;
        if (salva?.ativa) {
            sessaoTelemetria = salva;
            telemetriaAtiva = true;
            telemetriaInicioPerf = performance.now();
            ultimoEventoPerf = telemetriaInicioPerf;
            seqEventoId = salva.eventos.length;
            instalarListenersTelemetria();
            registrarEventoTelemetria("NAVEGACAO", window.location.href, {
                evento: "Página carregada após postback/navegação durante gravação ativa",
                titulo: document.title,
            });
            capturarSnapshotHtml("Após Postback / Carregamento de Nova Tela");
            persistirTelemetriaDebounced();
        }
    })
    .catch(() => {});

chrome.runtime.onMessage.addListener((msg: MensagemExtensao, _sender, sendResponse) => {
    try {
        const payload = (msg.payload || {}) as PayloadContentSiap;

        if (msg.acao === "LER_CONTEXTO_SIAP") {
            sendResponse({ ok: true, dados: lerContextoSIAP() });
            return;
        }

        if (msg.acao === "LER_CONTEXTO_CONTEUDO_SIAP") {
            sendResponse({ ok: true, dados: lerContextoConteudoSIAP() });
            return;
        }

        if (msg.acao === "INSPECIONAR_CALENDARIO_CONTEUDO_SIAP") {
            sendResponse({ ok: true, dados: inspecionarCalendarioConteudoSIAP() });
            return;
        }

        if (msg.acao === "SELECIONAR_DATA_CONTEUDO_SIAP") {
            selecionarDataConteudoSIAP(String(payload.data || ""))
                .then((res) => sendResponse({ ok: true, dados: res }))
                .catch((err: any) => sendResponse({ ok: false, erro: err?.message || "Erro ao selecionar data no conteúdo programático." }));
            return true;
        }

        if (msg.acao === "VALIDAR_AULA_CONTEUDO_SIAP") {
            validarDiaConteudoSIAP({
                dataAlvo: payload.dataAlvo,
                materialApoio: payload.materialApoio || "Nenhum material de apoio utilizado",
                textoMaterialOutros: payload.textoMaterialOutros || "",
            })
                .then((res) => sendResponse({ ok: true, dados: res }))
                .catch((err: any) => sendResponse({ ok: false, erro: err?.message || "Erro ao validar aula no SIAP." }));
            return true;
        }

        if (msg.acao === "INSPECIONAR_CALENDARIO_SIAP") {
            const status = inspecionarCalendarioSIAP(payload.datas || []);
            sendResponse({ ok: true, dados: status });
            return;
        }

        if (msg.acao === "SELECIONAR_TURMA_SIAP") {
            const trocou = selecionarTurmaNoSIAP(String(payload.turmaId || ""));
            sendResponse({ ok: trocou, erro: trocou ? undefined : "Seletor de turma não encontrado nesta tela." });
            return;
        }

        if (msg.acao === "SELECIONAR_MES_SIAP") {
            const resultado = dispararTrocaMesNoSIAP(Number(payload.mes));
            sendResponse({ ok: true, dados: resultado });
            return;
        }

        if (msg.acao === "SELECIONAR_DATA_SIAP") {
            const resultado = dispararTrocaDataNoSIAP(String(payload.data || ""));
            sendResponse({ ok: true, dados: resultado });
            return;
        }

        if (msg.acao === "PREENCHER_DIA_SIAP") {
            preencherFrequenciaNoDOM(payload.alunos || [], payload.data)
                .then((res) => sendResponse({ ok: true, dados: res }))
                .catch((err: any) => sendResponse({ ok: false, erro: err?.message || "Erro ao preencher células." }));
            return true;
        }

        if (msg.acao === "SALVAR_DIA_SIAP") {
            dispararSalvarNoSIAP();
            sendResponse({ ok: true });
            return;
        }

        if (msg.acao === "TELEMETRIA_INICIAR") {
            iniciarTelemetria()
                .then((sessao) => sendResponse({ ok: true, dados: sessao }))
                .catch((err: any) => sendResponse({ ok: false, erro: err?.message || "Erro ao iniciar telemetria." }));
            return true;
        }

        if (msg.acao === "TELEMETRIA_PARAR") {
            pararTelemetria()
                .then((sessao) => sendResponse({ ok: true, dados: sessao }))
                .catch((err: any) => sendResponse({ ok: false, erro: err?.message || "Erro ao parar telemetria." }));
            return true;
        }

        if (msg.acao === "TELEMETRIA_STATUS") {
            if (sessaoTelemetria) {
                sendResponse({ ok: true, dados: sessaoTelemetria });
                return;
            }
            chrome.storage.local
                .get(STORAGE_TELEMETRIA_KEY)
                .then((stored) => sendResponse({ ok: true, dados: stored[STORAGE_TELEMETRIA_KEY] || null }))
                .catch(() => sendResponse({ ok: true, dados: null }));
            return true;
        }
    } catch (err: any) {
        sendResponse({ ok: false, erro: err?.message || "Erro no script do SIAP." });
    }
});
