import { ContextoConteudoSIAP, DIA_NAO_PLANEJADO_MOTIVO, LIMITE_TEXTO_OUTROS_MATERIAL, MATERIAIS_APOIO_SIAP, MaterialApoioOpcao, normalizarTexto, ResultadoValidacaoAulaSIAP, StatusCalendarioConteudoSIAP } from "./types";

function getInputVal(seletor: string): string {
    const el = document.querySelector<HTMLInputElement>(seletor);
    return (el?.value || "").trim();
}

function formatarCanonicaConteudoSIAP(dataStr: string): string {
    const partes = dataStr.split("/").map(Number);
    if (partes.length !== 3) return "";
    const [dia, mes, ano] = partes;
    if (!dia || !mes || !ano) return "";
    return `${ano}/${mes}/${dia}`;
}

function converterCanonicaConteudoParaBR(canonica: string): string {
    const partes = canonica.split("/").map(Number);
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

function isCelulaConteudoPlanejado(td: HTMLElement): boolean {
    const planejado = (td.getAttribute("data-planejado") || "").trim().toLowerCase();
    return planejado === "true" || planejado === "1";
}

function isCelulaConteudoExecutado(td: HTMLElement): boolean {
    const executado = (td.getAttribute("data-executado") || "").trim().toLowerCase();
    return executado === "true" || executado === "1";
}

function obterMesAnoCalendarioConteudo(): { mes: string; ano: string; rotulo: string } {
    const selMes = document.querySelector<HTMLSelectElement>("#selectMesCalendarioMensal");
    const tabelaMes = document.querySelector<HTMLElement>("#cphFuncionalidade_cphCampos_CalendarioMensal table.mes");
    const mes = (tabelaMes?.getAttribute("mes") || selMes?.value || "").trim();
    const ano = (tabelaMes?.getAttribute("ano") || "").trim();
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
        const win = window as any;
        const prm = win.Sys?.WebForms?.PageRequestManager?.getInstance?.();
        if (prm && typeof prm.get_isInAsyncPostBack === "function" && prm.get_isInAsyncPostBack()) {
            return true;
        }
    } catch {
        // Ignora erro caso Sys não esteja inicializado
    }
    return false;
}

export async function aguardarFimPostbackConteudoSIAP(timeoutMs = 15000): Promise<void> {
    await esperarMs(200);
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
            await esperarMs(200);
            return;
        }

        await esperarMs(200);
    }

    const painelGeralFinal = document.querySelector<HTMLElement>("#cphFuncionalidade_cphCampos_updPnlGeral");
    painelGeralFinal?.removeAttribute("data-obsoleta");
    throw new Error("Tempo esgotado aguardando conclusão do postback ASP.NET na tela de Conteúdo Programático.");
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

    const selectAulas = document.querySelector<HTMLSelectElement>("#cphFuncionalidade_cphCampos_LstAulasDiaSelecionado");
    const opcoesAula = selectAulas
        ? Array.from(selectAulas.options)
              .map((o) => ({ value: o.value, label: (o.text || "").trim() }))
              .filter((o) => Boolean(o.value))
        : [];

    const botoesPlanejados = Array.from(document.querySelectorAll<HTMLInputElement>('#cphFuncionalidade_cphCampos_grdPlanejado input[value="Executar"]')).filter((btn) => !btn.disabled && isElementoVisivel(btn));
    const linhasRealizadas = Array.from(document.querySelectorAll<HTMLElement>("#cphFuncionalidade_cphCampos_GrdConteudoRealizado tr")).filter((tr) => tr.querySelector("td") !== null);

    let dataSelecionadaPlanejada = botoesPlanejados.length > 0 || linhasRealizadas.length > 0;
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
        qtdConteudosRealizados: linhasRealizadas.length,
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
        return { jaEstavaNaData: true, clicou: false };
    }

    const canonica = formatarCanonicaConteudoSIAP(dataAlvo);
    if (!canonica) {
        throw new Error(`Data inválida para o calendário: "${dataAlvo}".`);
    }

    const celulaDia = document.querySelector<HTMLElement>(`#cphFuncionalidade_cphCampos_CalendarioMensal td[data-canonica="${canonica}"]`);
    if (!celulaDia) {
        throw new Error(`Data ${dataAlvo} não encontrada no mês visível do calendário de conteúdos.`);
    }

    await esperarMs(50);
    dispararCliqueControleSIAP(celulaDia);
    await aguardarFimPostbackConteudoSIAP();

    return { jaEstavaNaData: false, clicou: true };
}

function obterBotoesExecutarPlanejados(): HTMLInputElement[] {
    return Array.from(document.querySelectorAll<HTMLInputElement>('#cphFuncionalidade_cphCampos_grdPlanejado input[value="Executar"]')).filter((btn) => !btn.disabled && isElementoVisivel(btn));
}

function obterQtdLinhasRealizadas(): number {
    return Array.from(document.querySelectorAll<HTMLElement>("#cphFuncionalidade_cphCampos_GrdConteudoRealizado tr")).filter((tr) => tr.querySelector("td") !== null).length;
}

async function executarConteudosPlanejadosDaAulaAtual(): Promise<{ ok: boolean; motivo?: string; executados: number }> {
    const botoesIniciais = obterBotoesExecutarPlanejados();
    const realizadosIniciais = obterQtdLinhasRealizadas();

    if (botoesIniciais.length === 0 && realizadosIniciais === 0) {
        return { ok: false, motivo: DIA_NAO_PLANEJADO_MOTIVO, executados: 0 };
    }

    const maxIteracoes = botoesIniciais.length + 2;
    let iteracoes = 0;
    let executadosNestaPassada = 0;
    let falhasSemMudancaConsecutivas = 0;

    while (iteracoes < maxIteracoes) {
        const botoesAtuais = obterBotoesExecutarPlanejados();
        if (botoesAtuais.length === 0) {
            break;
        }

        iteracoes += 1;
        const qtdPendentesAntes = botoesAtuais.length;
        const qtdRealizadosAntes = obterQtdLinhasRealizadas();
        const primeiroBotao = botoesAtuais[0];

        dispararCliqueControleSIAP(primeiroBotao);
        await aguardarFimPostbackConteudoSIAP();

        const qtdPendentesDepois = obterBotoesExecutarPlanejados().length;
        const qtdRealizadosDepois = obterQtdLinhasRealizadas();

        if (qtdRealizadosDepois > qtdRealizadosAntes || qtdPendentesDepois < qtdPendentesAntes) {
            executadosNestaPassada += 1;
            falhasSemMudancaConsecutivas = 0;
        } else {
            falhasSemMudancaConsecutivas += 1;
            if (falhasSemMudancaConsecutivas >= 2) {
                throw new Error("A grade de conteúdo planejado não alterou após clicar em Executar (proteção contra loop infinito ativada).");
            }
        }
    }

    return { ok: true, executados: executadosNestaPassada };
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
        await esperarMs(180);
    }

    return materialEscolhido;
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

    if (modalErro && !modalNorm.includes("OPERACAO REALIZADA COM SUCESSO")) {
        throw new Error(`SIAP bloqueou o salvamento na ${rotuloAula}: ${modalErro}`);
    }

    if (msgPainel && !msgNorm.includes("OPERACAO REALIZADA COM SUCESSO")) {
        throw new Error(`Aviso do SIAP na ${rotuloAula}: ${msgPainel}`);
    }
}

async function validarUmaAulaEspecifica(rotuloAula: string, materialEscolhido: MaterialApoioOpcao, textoOutros: string): Promise<{ ok: boolean; motivo?: string; executados: number; materialAplicado?: string }> {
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

    const ctxAntes = lerContextoConteudoSIAP();
    const dataEfetiva = params.dataAlvo || ctxAntes.dataSelecionada || "";

    const selectAulas = document.querySelector<HTMLSelectElement>("#cphFuncionalidade_cphCampos_LstAulasDiaSelecionado");
    const opcoesValidas = selectAulas
        ? Array.from(selectAulas.options)
              .map((o) => ({ value: o.value, label: (o.text || "").trim() || `Aula ${o.value}` }))
              .filter((o) => Boolean(o.value))
        : [];

    let aulasValidadas = 0;
    let itensConteudoExecutados = 0;
    let materialAplicado: string | undefined;

    if (opcoesValidas.length > 1 && selectAulas) {
        for (let i = 0; i < opcoesValidas.length; i++) {
            const opt = opcoesValidas[i];
            if (selectAulas.value !== opt.value) {
                marcarPainelObsoletoAntesDoPostback();
                selectAulas.value = opt.value;
                selectAulas.dispatchEvent(new Event("change", { bubbles: true }));
                await aguardarFimPostbackConteudoSIAP();
            }

            const resAula = await validarUmaAulaEspecifica(`${opt.label} (${dataEfetiva})`, materialApoio, textoMaterialOutros);
            if (!resAula.ok && i === 0 && resAula.motivo === DIA_NAO_PLANEJADO_MOTIVO) {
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
            if (resAula.ok) {
                aulasValidadas += 1;
                itensConteudoExecutados += resAula.executados;
                materialAplicado = resAula.materialAplicado;
            }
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
