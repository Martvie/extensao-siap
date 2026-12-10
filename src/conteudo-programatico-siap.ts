import { ContextoConteudoSIAP, DIA_NAO_PLANEJADO_MOTIVO, LIMITE_TEXTO_OUTROS_MATERIAL, MATERIAIS_APOIO_SIAP, MaterialApoioOpcao, normalizarTexto, ResultadoValidacaoAulaSIAP, StatusCalendarioConteudoSIAP } from "./types";

interface OpcaoAula {
    value: string;
    label: string;
}

interface ResultadoEtapaConteudos {
    ok: boolean;
    motivo?: string;
    executados: number;
}

interface ResultadoAulaIndividual {
    ok: boolean;
    motivo?: string;
    executados: number;
    materialAplicado?: string;
}

function getInputVal(seletor: string): string {
    const el = document.querySelector<HTMLInputElement>(seletor);
    return (el?.value || "").trim();
}

function formatarCanonicaConteudoSIAP(dataStr: string): string {
    const partes = String(dataStr || "")
        .trim()
        .split("/")
        .map(Number);
    if (partes.length !== 3) return "";
    const [dia, mes, ano] = partes;
    if (!dia || !mes || !ano) return "";
    return `${ano}/${mes}/${dia}`;
}

function converterCanonicaConteudoParaBR(canonica: string): string {
    const partes = String(canonica || "")
        .trim()
        .split("/")
        .map(Number);
    if (partes.length !== 3) return "";
    const [ano, mes, dia] = partes;
    if (!dia || !mes || !ano) return "";
    return `${String(dia).padStart(2, "0")}/${String(mes).padStart(2, "0")}/${ano}`;
}

function isElementoVisivel(el: HTMLElement | null): boolean {
    if (!el) return false;
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity || "1") === 0) {
        return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 || rect.height > 0 || el.offsetParent !== null;
}

function parseBoolAtributo(valor: string | null): boolean | null {
    if (valor === null) return null;
    const v = valor.trim().toLowerCase();
    if (v === "true" || v === "1" || v === "sim") return true;
    if (v === "false" || v === "0" || v === "nao" || v === "não") return false;
    return null;
}

function isCelulaConteudoPlanejado(td: HTMLElement): boolean {
    const parsed = parseBoolAtributo(td.getAttribute("data-planejado"));
    if (parsed !== null) return parsed;
    const cls = (td.className || "").toLowerCase();
    return cls.includes("letivo");
}

function isCelulaConteudoExecutado(td: HTMLElement): boolean {
    const parsed = parseBoolAtributo(td.getAttribute("data-executado"));
    return parsed === true;
}

function obterMesAnoCalendarioConteudo(): { mes: string; ano: string; rotulo: string } {
    const selMes = document.querySelector<HTMLSelectElement>("#selectMesCalendarioMensal");
    const tabelaMes = document.querySelector<HTMLElement>("#cphFuncionalidade_cphCampos_CalendarioMensal table.mes");
    const mes = (tabelaMes?.getAttribute("mes") || selMes?.value || "").trim();
    const ano = (tabelaMes?.getAttribute("anocorrente") || tabelaMes?.getAttribute("ano") || "").trim();
    const rotulo = selMes?.selectedOptions?.[0]?.text?.trim() || (mes && ano ? `${mes.padStart(2, "0")}/${ano}` : mes);
    return { mes, ano, rotulo };
}

function lerMensagemPainelSIAP(): string {
    const painel = document.querySelector<HTMLElement>("#painelMensagem");
    if (!painel) return "";
    return (painel.textContent || "").replace(/\s+/g, " ").trim();
}

function lerModalDialogoSIAP(): string {
    const dialogos = Array.from(document.querySelectorAll<HTMLElement>(".ui-dialog"));
    for (const dlg of dialogos) {
        if (isElementoVisivel(dlg)) {
            const msg = (dlg.querySelector(".ui-dialog-content")?.textContent || dlg.textContent || "").replace(/\s+/g, " ").trim();
            if (msg) return msg;
        }
    }
    return "";
}

function esperarMs(ms: number): Promise<void> {
    return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function temPostbackAspNetEmAndamento(): boolean {
    try {
        const win = window as unknown as {
            Sys?: {
                WebForms?: {
                    PageRequestManager?: {
                        getInstance?: () => { get_isInAsyncPostBack?: () => boolean };
                    };
                };
            };
        };
        const prm = win.Sys?.WebForms?.PageRequestManager?.getInstance?.();
        if (prm && typeof prm.get_isInAsyncPostBack === "function" && prm.get_isInAsyncPostBack()) {
            return true;
        }
    } catch {
        // Ignora erro caso Sys não esteja inicializado
    }
    return false;
}

function marcarPainelObsoletoAntesDoPostback(): void {
    const painelGeral = document.querySelector<HTMLElement>("#cphFuncionalidade_cphCampos_updPnlGeral");
    painelGeral?.setAttribute("data-obsoleta", "true");
}

function dispararCliqueControleSIAP(el: HTMLElement): void {
    marcarPainelObsoletoAntesDoPostback();
    el.scrollIntoView({ behavior: "instant", block: "center" } as ScrollIntoViewOptions);
    el.focus();
    el.click();
}

export async function aguardarFimPostbackConteudoSIAP(timeoutMs = 15000): Promise<void> {
    await esperarMs(300);
    const inicio = Date.now();

    while (Date.now() - inicio < timeoutMs) {
        const blockOverlayVisivel = Array.from(document.querySelectorAll<HTMLElement>(".blockUI.blockOverlay, .blockOverlay")).some((el) => isElementoVisivel(el));
        const painelGeral = document.querySelector<HTMLElement>("#cphFuncionalidade_cphCampos_updPnlGeral");
        const asyncPostbackAtivo = temPostbackAspNetEmAndamento();
        const readyOk = document.readyState === "complete" || document.readyState === "interactive";

        if (!blockOverlayVisivel && !asyncPostbackAtivo && readyOk) {
            if (painelGeral?.getAttribute("data-obsoleta") === "true") {
                painelGeral.removeAttribute("data-obsoleta");
            }
            await esperarMs(400);
            if (!temPostbackAspNetEmAndamento()) {
                return;
            }
        }

        await esperarMs(250);
    }

    const painelGeralFinal = document.querySelector<HTMLElement>("#cphFuncionalidade_cphCampos_updPnlGeral");
    painelGeralFinal?.removeAttribute("data-obsoleta");
    throw new Error("Tempo esgotado aguardando conclusão do postback ASP.NET na tela de Conteúdo Programático.");
}

async function aguardarPainelConteudoProntoParaDia(dataEsperada?: string, timeoutMs = 10000): Promise<void> {
    const inicio = Date.now();
    while (Date.now() - inicio < timeoutMs) {
        if (temPostbackAspNetEmAndamento()) {
            await aguardarFimPostbackConteudoSIAP(15000);
        }
        const ctx = lerContextoConteudoSIAP();
        const dataAtualCampo = getInputVal("#cphFuncionalidade_cphCampos_txtDataSelecionada") || getInputVal("#cphFuncionalidade_cphCampos_txtDataAula") || ctx.dataSelecionada;
        const dataOk = !dataEsperada || !dataAtualCampo || dataAtualCampo === dataEsperada;
        if (ctx.emTelaConteudo && ctx.painelPronto && dataOk && !temPostbackAspNetEmAndamento()) {
            await esperarMs(350);
            return;
        }
        await esperarMs(250);
    }
}

function obterBotoesExecutarPlanejados(): HTMLInputElement[] {
    return Array.from(document.querySelectorAll<HTMLInputElement>('#cphFuncionalidade_cphCampos_grdPlanejado input[type="submit"], #cphFuncionalidade_cphCampos_grdPlanejado input[type="button"], #cphFuncionalidade_cphCampos_grdPlanejado button')).filter((btn) => {
        const rotulo = normalizarTexto(btn.value || btn.textContent || "");
        const ehExecutar = rotulo.includes("EXECUTAR");
        const linhaOculta = Boolean(btn.closest("tr")?.classList.contains("hide"));
        return ehExecutar && !btn.disabled && !linhaOculta && isElementoVisivel(btn);
    });
}

function obterPainelConteudoMinistrado(): HTMLElement | null {
    const gradeExplicita = document.querySelector<HTMLElement>("#cphFuncionalidade_cphCampos_GrdConteudoRealizado");
    if (gradeExplicita) return gradeExplicita;

    const paineisRealizados = Array.from(document.querySelectorAll<HTMLElement>(".painel-realizado"));
    const painelMinistrado = paineisRealizados.find((p) => normalizarTexto(p.textContent || "").includes("CONTEUDO MINISTRADO"));
    return painelMinistrado || paineisRealizados[0] || null;
}

function obterQtdItensConteudoMinistrado(): number {
    const painel = obterPainelConteudoMinistrado();
    if (!painel) return 0;

    const linhasTabela = Array.from(painel.querySelectorAll<HTMLElement>("table tr")).filter((tr) => tr.querySelector("td") !== null);
    if (linhasTabela.length > 0) {
        return linhasTabela.length;
    }

    const itens = Array.from(painel.querySelectorAll<HTMLElement>("li, p.item-realizado, [id*='ConteudoRealizado'], [id*='LblDescricao']"));
    return itens.filter((el) => {
        const texto = normalizarTexto(el.textContent || "");
        return texto.length > 0 && texto !== "CONTEUDO MINISTRADO";
    }).length;
}

function conteudoJaConstaEmMinistrado(chaveConteudo: string): boolean {
    if (!chaveConteudo) return false;
    const painelMinistrado = obterPainelConteudoMinistrado();
    if (!painelMinistrado) return false;

    const textoMinistradoNorm = normalizarTexto(painelMinistrado.textContent || "");
    if (!textoMinistradoNorm) return false;

    const trechoComparacao = chaveConteudo.slice(0, 80);
    return trechoComparacao.length > 0 && textoMinistradoNorm.includes(trechoComparacao);
}

function obterAssinaturaEstadoGradePlanejada(): string {
    const tabela = document.querySelector<HTMLElement>("#cphFuncionalidade_cphCampos_grdPlanejado");
    const painelMinistrado = obterPainelConteudoMinistrado();
    const textoGrade = normalizarTexto(tabela?.textContent || "");
    const textoRealizado = normalizarTexto(painelMinistrado?.textContent || "");
    const qtdBotoes = obterBotoesExecutarPlanejados().length;
    const qtdRealizados = obterQtdItensConteudoMinistrado();
    return `${qtdBotoes}|${qtdRealizados}|${textoGrade}|${textoRealizado}`;
}

function obterChaveIdentificacaoConteudo(btn: HTMLElement): string {
    const linha = btn.closest("tr");
    const descSpan = linha?.querySelector<HTMLElement>('span[id*="LblDescricaoItemPlanejadoAula"], span.descricao-item-grade');
    const descricaoNormalizada = normalizarTexto(descSpan?.textContent || linha?.querySelector("td")?.textContent || "");
    if (descricaoNormalizada) {
        return descricaoNormalizada.slice(0, 120);
    }
    const id = (btn.getAttribute("id") || "").trim();
    const name = (btn.getAttribute("name") || "").trim();
    return `${id}|${name}`;
}

function obterAssinaturaListaPlanejados(): string {
    const botoes = obterBotoesExecutarPlanejados();
    return botoes.map((btn, idx) => `${idx}:${obterChaveIdentificacaoConteudo(btn)}:${btn.id || btn.name || ""}`).join("||");
}

function obterOpcoesAulaDoDia(): OpcaoAula[] {
    const selectAulas = document.querySelector<HTMLSelectElement>("#cphFuncionalidade_cphCampos_LstAulasDiaSelecionado");
    if (!selectAulas) return [];
    return Array.from(selectAulas.options)
        .map((o) => ({
            value: (o.value || "").trim(),
            label: (o.text || "").trim() || `Aula ${(o.value || "").trim()}`,
        }))
        .filter((o) => Boolean(o.value));
}

async function selecionarAulaDoDiaESincronizar(opcao: OpcaoAula): Promise<void> {
    const selectAulas = document.querySelector<HTMLSelectElement>("#cphFuncionalidade_cphCampos_LstAulasDiaSelecionado");
    if (!selectAulas) return;

    const selecionadoAtual = selectAulas.selectedOptions?.[0]?.value || selectAulas.value;
    if (selecionadoAtual === opcao.value) {
        return;
    }

    const assinaturaAntes = obterAssinaturaEstadoGradePlanejada();
    marcarPainelObsoletoAntesDoPostback();

    selectAulas.value = opcao.value;
    Array.from(selectAulas.options).forEach((opt) => {
        opt.selected = opt.value === opcao.value;
    });

    selectAulas.dispatchEvent(new Event("change", { bubbles: true }));

    await esperarMs(140);
    await aguardarFimPostbackConteudoSIAP();

    if (obterAssinaturaEstadoGradePlanejada() === assinaturaAntes) {
        await esperarMs(280);
    }
}

export function lerContextoConteudoSIAP(): ContextoConteudoSIAP {
    const urlAtual = window.location.href || "";
    const pathname = window.location.pathname || "";
    const temControlesConteudo = Boolean(document.querySelector("#cphFuncionalidade_cphCampos_grdPlanejado") || document.querySelector("#cphFuncionalidade_cphCampos_GrdConteudoRealizado") || document.querySelector("#cphFuncionalidade_cphCampos_LstAulasDiaSelecionado") || document.querySelector("#cphFuncionalidade_btnAlterar"));

    const emTelaConteudo = /ConteudoProgramaticoEdicao\.aspx/i.test(urlAtual) || /ConteudoProgramaticoEdicao\.aspx/i.test(pathname) || temControlesConteudo;

    const turmaRaw = getInputVal("#cphFuncionalidade_cphCampos_txtTurma");
    const composicaoRaw = getInputVal("#cphFuncionalidade_cphCampos_txtComposicao");
    const disciplinaRaw = getInputVal("#cphFuncionalidade_cphCampos_txtDisciplina");
    const dataSelecionada = getInputVal("#cphFuncionalidade_cphCampos_txtDataSelecionada") || getInputVal("#cphFuncionalidade_cphCampos_txtDataAula");

    let turma = turmaRaw;
    if (!turma && composicaoRaw) {
        const matchTurma = composicaoRaw.match(/\b([1-3][ªº]?\s*[A-Za-zÀ-ÿ0-9\s-]{1,25})\b/);
        turma = matchTurma ? matchTurma[1].trim() : composicaoRaw;
    }
    if (!turma) {
        const headerTurma = document.querySelector<HTMLElement>('[id*="lblTurma"], [id*="Turma"]');
        if (headerTurma?.textContent?.trim()) {
            turma = headerTurma.textContent.trim();
        }
    }
    turma = turma || "Não identificada";

    const componenteCurricular = disciplinaRaw || composicaoRaw || "Não identificado";
    const infoMes = obterMesAnoCalendarioConteudo();
    const opcoesAula = obterOpcoesAulaDoDia();

    const botoesPlanejados = obterBotoesExecutarPlanejados();
    const qtdRealizados = obterQtdItensConteudoMinistrado();

    let dataSelecionadaPlanejada = botoesPlanejados.length > 0 || qtdRealizados > 0;
    let dataSelecionadaExecutada = false;

    if (dataSelecionada) {
        const canonicaSel = formatarCanonicaConteudoSIAP(dataSelecionada);
        const tdSel = canonicaSel ? document.querySelector<HTMLElement>(`#cphFuncionalidade_cphCampos_CalendarioMensal td[data-canonica="${canonicaSel}"]`) : null;
        if (tdSel) {
            dataSelecionadaPlanejada = isCelulaConteudoPlanejado(tdSel);
            dataSelecionadaExecutada = isCelulaConteudoExecutado(tdSel);
        }
    }

    const painelPronto = Boolean(document.querySelector("#cphFuncionalidade_cphCampos_updPnlGeral") || document.querySelector("#cphFuncionalidade_cphCampos_CalendarioMensal") || temControlesConteudo);

    return {
        emTelaConteudo,
        painelPronto,
        turma,
        componenteCurricular,
        dataSelecionada,
        mesCalendarioVisivel: infoMes.rotulo,
        dataSelecionadaPlanejada,
        dataSelecionadaExecutada,
        quantidadeAulasDia: opcoesAula.length > 0 ? opcoesAula.length : 1,
        aulasDoDia: opcoesAula,
        qtdPlanejadosPendentes: botoesPlanejados.length,
        qtdConteudosRealizados: qtdRealizados,
    };
}

export function inspecionarCalendarioConteudoSIAP(): StatusCalendarioConteudoSIAP {
    const infoMes = obterMesAnoCalendarioConteudo();
    const diasPlanejadosPendentes: string[] = [];
    const diasJaExecutados: string[] = [];
    const diasSemPlanejamento: string[] = [];

    const celulasCalendario = Array.from(document.querySelectorAll<HTMLElement>("#cphFuncionalidade_cphCampos_CalendarioMensal td[data-canonica]"));

    for (const td of celulasCalendario) {
        const canonica = (td.getAttribute("data-canonica") || "").trim();
        const dataBR = converterCanonicaConteudoParaBR(canonica);
        if (!dataBR) continue;

        const cls = (td.className || "").toLowerCase();
        const temAtributoEstado = td.hasAttribute("data-planejado") || td.hasAttribute("data-executado");
        if (!temAtributoEstado && !cls.includes("letivo")) {
            continue;
        }

        const planejado = isCelulaConteudoPlanejado(td);
        const executado = isCelulaConteudoExecutado(td);

        if (planejado && !executado) {
            diasPlanejadosPendentes.push(dataBR);
        } else if (executado) {
            diasJaExecutados.push(dataBR);
        } else {
            diasSemPlanejamento.push(dataBR);
        }
    }

    const ordenarDatasBR = (lista: string[]) =>
        Array.from(new Set(lista)).sort((a, b) => {
            const [da, ma, aa] = a.split("/").map(Number);
            const [db, mb, ab] = b.split("/").map(Number);
            return new Date(aa, ma - 1, da).getTime() - new Date(ab, mb - 1, db).getTime();
        });

    return {
        mesVisivel: infoMes.rotulo,
        diasPlanejadosPendentes: ordenarDatasBR(diasPlanejadosPendentes),
        diasJaExecutados: ordenarDatasBR(diasJaExecutados),
        diasSemPlanejamento: ordenarDatasBR(diasSemPlanejamento),
    };
}

export async function selecionarDataConteudoSIAP(dataAlvo: string): Promise<{ jaEstavaNaData: boolean; clicou: boolean }> {
    const dataAtual = getInputVal("#cphFuncionalidade_cphCampos_txtDataSelecionada") || getInputVal("#cphFuncionalidade_cphCampos_txtDataAula");
    if (dataAtual && dataAtual === dataAlvo) {
        await aguardarPainelConteudoProntoParaDia(dataAlvo, 6000);
        return { jaEstavaNaData: true, clicou: false };
    }

    const canonica = formatarCanonicaConteudoSIAP(dataAlvo);
    if (!canonica) {
        throw new Error(`Data inválida para o calendário: "${dataAlvo}".`);
    }

    const celulaDia = document.querySelector<HTMLElement>(`#cphFuncionalidade_cphCampos_CalendarioMensal td[data-canonica="${canonica}"]`);
    if (!celulaDia) {
        throw new Error(`Data ${dataAlvo} fora do mês visível do calendário de conteúdos.`);
    }

    await esperarMs(150);
    dispararCliqueControleSIAP(celulaDia);
    await aguardarFimPostbackConteudoSIAP(20000);
    await aguardarPainelConteudoProntoParaDia(dataAlvo, 9000);

    return { jaEstavaNaData: false, clicou: true };
}

async function executarConteudosPlanejadosDaAulaAtual(): Promise<ResultadoEtapaConteudos> {
    const botoesIniciais = obterBotoesExecutarPlanejados();
    const realizadosIniciais = obterQtdItensConteudoMinistrado();

    if (botoesIniciais.length === 0 && realizadosIniciais === 0) {
        return { ok: false, motivo: DIA_NAO_PLANEJADO_MOTIVO, executados: 0 };
    }

    const totalInicial = botoesIniciais.length;
    const chavesJaConsideradas = new Set<string>();
    const maxTentativasFor = Math.max(totalInicial * 4 + 6, 10);

    let totalExecutados = 0;

    for (let passo = 0; passo < maxTentativasFor; passo++) {
        const todosBotoesAtuais = obterBotoesExecutarPlanejados();
        if (todosBotoesAtuais.length === 0) {
            break;
        }

        const botaoPendenteReal = todosBotoesAtuais.find((btn) => {
            const chave = obterChaveIdentificacaoConteudo(btn);
            if (conteudoJaConstaEmMinistrado(chave)) {
                chavesJaConsideradas.add(chave);
                return false;
            }
            return true;
        });

        if (!botaoPendenteReal) {
            break;
        }

        const chaveAlvo = obterChaveIdentificacaoConteudo(botaoPendenteReal);
        const pendentesAntes = todosBotoesAtuais.length;
        const realizadosAntes = obterQtdItensConteudoMinistrado();
        const listaAntes = obterAssinaturaListaPlanejados();

        dispararCliqueControleSIAP(botaoPendenteReal);
        await aguardarFimPostbackConteudoSIAP();

        let pendentesDepois = obterBotoesExecutarPlanejados().length;
        let realizadosDepois = obterQtdItensConteudoMinistrado();
        let listaDepois = obterAssinaturaListaPlanejados();
        let jaApareceuEmMinistrado = conteudoJaConstaEmMinistrado(chaveAlvo);

        for (let espera = 0; espera < 10; espera++) {
            if (jaApareceuEmMinistrado || pendentesDepois < pendentesAntes || realizadosDepois > realizadosAntes || listaDepois !== listaAntes) {
                break;
            }
            await esperarMs(250);
            pendentesDepois = obterBotoesExecutarPlanejados().length;
            realizadosDepois = obterQtdItensConteudoMinistrado();
            listaDepois = obterAssinaturaListaPlanejados();
            jaApareceuEmMinistrado = conteudoJaConstaEmMinistrado(chaveAlvo);
        }

        if (jaApareceuEmMinistrado) {
            chavesJaConsideradas.add(chaveAlvo);
            totalExecutados += 1;
            continue;
        }

        if (pendentesDepois < pendentesAntes || realizadosDepois > realizadosAntes || listaDepois !== listaAntes) {
            totalExecutados += 1;
            continue;
        }
    }

    const pendentesFinais = obterBotoesExecutarPlanejados().filter((btn) => {
        const chave = obterChaveIdentificacaoConteudo(btn);
        if (conteudoJaConstaEmMinistrado(chave)) {
            chavesJaConsideradas.add(chave);
            return false;
        }
        return true;
    });

    if (pendentesFinais.length > 0) {
        const chaveTravada = obterChaveIdentificacaoConteudo(pendentesFinais[0]);
        throw new Error(`Item "${chaveTravada}" não apareceu em Conteúdo Ministrado após ${maxTentativasFor} tentativas do laço.`);
    }

    const realizadosFinais = obterQtdItensConteudoMinistrado();
    const executadosCalculados = Math.max(totalExecutados, realizadosFinais - realizadosIniciais, chavesJaConsideradas.size);

    return {
        ok: true,
        executados: executadosCalculados,
    };
}

function encontrarLinhaMaterialApoio(materialEscolhido: MaterialApoioOpcao): HTMLTableRowElement | null {
    const tabela = document.querySelector<HTMLElement>("#cphFuncionalidade_cphCampos_GrdMaterialApoio");
    if (!tabela) return null;

    const alvoNorm = normalizarTexto(materialEscolhido);
    const linhas = Array.from(tabela.querySelectorAll<HTMLTableRowElement>("tr"));

    for (const tr of linhas) {
        const descSpan = tr.querySelector<HTMLElement>('span[id*="LblDescricaoMaterialApoio"]');
        const textoLinha = normalizarTexto(descSpan?.textContent || "");
        if (!textoLinha) continue;

        if (textoLinha === alvoNorm) {
            return tr;
        }
    }

    for (const tr of linhas) {
        const descSpan = tr.querySelector<HTMLElement>('span[id*="LblDescricaoMaterialApoio"]');
        const textoLinha = normalizarTexto(descSpan?.textContent || tr.textContent || "");
        if (!textoLinha) continue;

        if (materialEscolhido === "Outros" && textoLinha === "OUTROS") {
            return tr;
        }
        if (materialEscolhido === "Nenhum material de apoio utilizado" && (textoLinha.includes("NENHUM MATERIAL") || textoLinha.includes("SEM MATERIAL"))) {
            return tr;
        }
        if (textoLinha.startsWith(alvoNorm) || alvoNorm.startsWith(textoLinha)) {
            return tr;
        }
    }

    return null;
}

function obterQtdMateriaisRealizados(): number {
    const linhasTabelaRealizada = Array.from(document.querySelectorAll<HTMLElement>("#cphFuncionalidade_cphCampos_GrdMaterialApoioRealizado tr")).filter((tr) => tr.querySelector("td") !== null);
    if (linhasTabelaRealizada.length > 0) {
        return linhasTabelaRealizada.length;
    }

    const painelRealizado = document.querySelector<HTMLElement>(".painel-realizado-material-apoio");
    if (!painelRealizado) return 0;

    const itens = painelRealizado.querySelectorAll<HTMLElement>("tr, li, .item, [id*='MaterialApoio']");
    return Array.from(itens).filter((el) => {
        if (el.tagName === "TR" && !el.querySelector("td")) return false;
        return Boolean((el.textContent || "").trim());
    }).length;
}

function materialJaConstaComoAplicado(materialEscolhido: MaterialApoioOpcao): boolean {
    const painelRealizado = document.querySelector<HTMLElement>(".painel-realizado-material-apoio");
    if (!painelRealizado) return false;
    const textoPainel = normalizarTexto(painelRealizado.textContent || "");
    const alvoNorm = normalizarTexto(materialEscolhido);
    return Boolean(alvoNorm && textoPainel.includes(alvoNorm));
}

function localizarCampoTextoMaterialOutros(): HTMLInputElement | HTMLTextAreaElement | null {
    const candidatos = Array.from(document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input[id*="TxtConteudoLivreMaterialApoioExecutado"], textarea[id*="TxtConteudoLivreMaterialApoioExecutado"], input[id*="ConteudoLivreMaterialApoio"], textarea[id*="ConteudoLivreMaterialApoio"]'));
    return candidatos.find((el) => !el.disabled && isElementoVisivel(el)) || null;
}

async function aplicarMaterialApoioNaAulaAtual(materialEscolhido: MaterialApoioOpcao, textoOutros: string): Promise<string | undefined> {
    if (!materialEscolhido) return undefined;

    if (materialJaConstaComoAplicado(materialEscolhido) && materialEscolhido !== "Outros") {
        return materialEscolhido;
    }

    let painelMaterial = document.querySelector<HTMLElement>("#cphFuncionalidade_cphCampos_pnlMaterialApoio");
    let tabelaMaterial = document.querySelector<HTMLElement>("#cphFuncionalidade_cphCampos_GrdMaterialApoio");

    if (!tabelaMaterial || !isElementoVisivel(tabelaMaterial) || (painelMaterial && !isElementoVisivel(painelMaterial))) {
        const btnAbrirMaterial = document.querySelector<HTMLElement>("#cphFuncionalidade_cphCampos_BtnMaterialApoio");
        if (btnAbrirMaterial && isElementoVisivel(btnAbrirMaterial)) {
            dispararCliqueControleSIAP(btnAbrirMaterial);
            await aguardarFimPostbackConteudoSIAP();
            painelMaterial = document.querySelector<HTMLElement>("#cphFuncionalidade_cphCampos_pnlMaterialApoio");
            tabelaMaterial = document.querySelector<HTMLElement>("#cphFuncionalidade_cphCampos_GrdMaterialApoio");
        }
    }

    const linhaAlvo = encontrarLinhaMaterialApoio(materialEscolhido);
    if (!linhaAlvo) {
        const opcoesValidas = MATERIAIS_APOIO_SIAP.join(", ");
        throw new Error(`Material de apoio "${materialEscolhido}" não encontrado na grade do SIAP (opções: ${opcoesValidas}).`);
    }

    const btnExecutarMaterial = linhaAlvo.querySelector<HTMLInputElement | HTMLButtonElement>('input[id*="BtnMarcarRealizadoMaterialApoio"], input[type="submit"][value="Executar"], input[type="button"][value="Executar"], button');

    if (!btnExecutarMaterial) {
        throw new Error(`Botão de ação do material de apoio "${materialEscolhido}" não encontrado na linha da grade.`);
    }

    if (btnExecutarMaterial.disabled) {
        throw new Error(`Botão de ação do material de apoio "${materialEscolhido}" está desabilitado no SIAP.`);
    }

    const qtdRealizadosAntes = obterQtdMateriaisRealizados();
    const painelRealizadoAntes = normalizarTexto(document.querySelector<HTMLElement>(".painel-realizado-material-apoio")?.textContent || "");
    const campoOutrosAntes = Boolean(localizarCampoTextoMaterialOutros());

    dispararCliqueControleSIAP(btnExecutarMaterial);
    await aguardarFimPostbackConteudoSIAP();

    const qtdRealizadosDepois = obterQtdMateriaisRealizados();
    const painelRealizadoDepois = normalizarTexto(document.querySelector<HTMLElement>(".painel-realizado-material-apoio")?.textContent || "");
    const campoOutrosVisivel = localizarCampoTextoMaterialOutros();

    const aplicouComSucesso = qtdRealizadosDepois > qtdRealizadosAntes || painelRealizadoDepois !== painelRealizadoAntes || materialJaConstaComoAplicado(materialEscolhido) || (!campoOutrosAntes && Boolean(campoOutrosVisivel));

    if (!aplicouComSucesso) {
        throw new Error(`O clique em "${materialEscolhido}" foi disparado, mas o SIAP não confirmou o registro do material de apoio na tela.`);
    }

    if (materialEscolhido === "Outros") {
        const textoLimitado = String(textoOutros || "").slice(0, LIMITE_TEXTO_OUTROS_MATERIAL);
        const campoOutros = campoOutrosVisivel || localizarCampoTextoMaterialOutros();
        if (!campoOutros) {
            throw new Error("Campo de texto livre para 'Outros' não foi exibido pelo SIAP após selecionar o material.");
        }
        campoOutros.focus();
        campoOutros.value = textoLimitado;
        campoOutros.dispatchEvent(new Event("input", { bubbles: true }));
        campoOutros.dispatchEvent(new Event("change", { bubbles: true }));
        campoOutros.dispatchEvent(new Event("blur", { bubbles: true }));
        await esperarMs(300);
    }

    return materialEscolhido;
}

function mensagemIndicaSucessoSIAP(textoNorm: string): boolean {
    if (!textoNorm) return false;
    return textoNorm.includes("OPERACAO REALIZADA COM SUCESSO") || textoNorm.includes("SALVO COM SUCESSO") || textoNorm.includes("GRAVADO COM SUCESSO") || textoNorm.includes("REGISTRADO COM SUCESSO");
}

function mensagemIndicaErroSIAP(textoNorm: string): boolean {
    if (!textoNorm) return false;
    return textoNorm.includes("ERRO") || textoNorm.includes("FALHA") || textoNorm.includes("OBRIGATORIO") || textoNorm.includes("NAO PERMITIDO") || textoNorm.includes("INVALID");
}

async function salvarEConfirmarAulaAtual(rotuloAula: string): Promise<void> {
    const btnSalvar = document.querySelector<HTMLInputElement>("#cphFuncionalidade_btnAlterar");
    if (!btnSalvar || btnSalvar.disabled) {
        throw new Error(`Botão Salvar (#cphFuncionalidade_btnAlterar) indisponível na ${rotuloAula}.`);
    }

    dispararCliqueControleSIAP(btnSalvar);
    await aguardarFimPostbackConteudoSIAP();

    const modalErro = lerModalDialogoSIAP();
    const msgPainel = lerMensagemPainelSIAP();
    const msgNorm = normalizarTexto(msgPainel);
    const modalNorm = normalizarTexto(modalErro);

    if (modalErro && !mensagemIndicaSucessoSIAP(modalNorm) && mensagemIndicaErroSIAP(modalNorm)) {
        throw new Error(`SIAP bloqueou o salvamento na ${rotuloAula}: ${modalErro}`);
    }

    if (msgPainel && !mensagemIndicaSucessoSIAP(msgNorm) && mensagemIndicaErroSIAP(msgNorm)) {
        throw new Error(`Aviso do SIAP na ${rotuloAula}: ${msgPainel}`);
    }
}

async function validarUmaAulaEspecifica(rotuloAula: string, materialEscolhido: MaterialApoioOpcao, textoOutros: string): Promise<ResultadoAulaIndividual> {
    const etapaConteudo = await executarConteudosPlanejadosDaAulaAtual();
    if (!etapaConteudo.ok) {
        return {
            ok: false,
            motivo: etapaConteudo.motivo || DIA_NAO_PLANEJADO_MOTIVO,
            executados: 0,
        };
    }

    const materialAplicado = await aplicarMaterialApoioNaAulaAtual(materialEscolhido, textoOutros);
    await salvarEConfirmarAulaAtual(rotuloAula);

    return {
        ok: true,
        executados: etapaConteudo.executados,
        materialAplicado,
    };
}

export async function validarDiaConteudoSIAP(params: { dataAlvo?: string; materialApoio: MaterialApoioOpcao; textoMaterialOutros: string }): Promise<ResultadoValidacaoAulaSIAP> {
    const materialApoio = params.materialApoio || "Nenhum material de apoio utilizado";
    const textoMaterialOutros = String(params.textoMaterialOutros || "").slice(0, LIMITE_TEXTO_OUTROS_MATERIAL);

    if (params.dataAlvo) {
        await selecionarDataConteudoSIAP(params.dataAlvo);
    }

    await aguardarPainelConteudoProntoParaDia(params.dataAlvo, 9000);

    const ctxAntes = lerContextoConteudoSIAP();
    const dataEfetiva = params.dataAlvo || ctxAntes.dataSelecionada || "";
    const opcoesValidas = obterOpcoesAulaDoDia();

    let aulasValidadas = 0;
    let itensConteudoExecutados = 0;
    let materialAplicado: string | undefined;
    let pulouPorFaltaPlano = false;

    if (opcoesValidas.length > 1) {
        for (const opt of opcoesValidas) {
            await selecionarAulaDoDiaESincronizar(opt);

            const resAula = await validarUmaAulaEspecifica(`${opt.label} (${dataEfetiva})`, materialApoio, textoMaterialOutros);

            if (!resAula.ok && resAula.motivo === DIA_NAO_PLANEJADO_MOTIVO) {
                pulouPorFaltaPlano = true;
                continue;
            }
            if (!resAula.ok) {
                throw new Error(resAula.motivo || `Falha ao validar ${opt.label} em ${dataEfetiva}.`);
            }

            aulasValidadas += 1;
            itensConteudoExecutados += resAula.executados;
            materialAplicado = resAula.materialAplicado;
        }

        if (aulasValidadas === 0 && pulouPorFaltaPlano) {
            return {
                ok: false,
                pulado: true,
                motivo: DIA_NAO_PLANEJADO_MOTIVO,
                data: dataEfetiva,
                aulasValidadas: 0,
                itensConteudoExecutados: 0,
                mensagemSIAP: lerMensagemPainelSIAP(),
            };
        }
    } else {
        const rotuloUnico = opcoesValidas[0]?.label ? `${opcoesValidas[0].label} (${dataEfetiva})` : `Dia ${dataEfetiva}`;
        const resAula = await validarUmaAulaEspecifica(rotuloUnico, materialApoio, textoMaterialOutros);
        if (!resAula.ok) {
            return {
                ok: false,
                pulado: resAula.motivo === DIA_NAO_PLANEJADO_MOTIVO,
                motivo: resAula.motivo || DIA_NAO_PLANEJADO_MOTIVO,
                data: dataEfetiva,
                aulasValidadas: 0,
                itensConteudoExecutados: 0,
                mensagemSIAP: lerMensagemPainelSIAP(),
            };
        }
        aulasValidadas = 1;
        itensConteudoExecutados = resAula.executados;
        materialAplicado = resAula.materialAplicado;
    }

    return {
        ok: true,
        data: dataEfetiva,
        aulasValidadas,
        itensConteudoExecutados,
        materialAplicado,
        mensagemSIAP: lerMensagemPainelSIAP() || "Operação realizada com sucesso.",
    };
}
