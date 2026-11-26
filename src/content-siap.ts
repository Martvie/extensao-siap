import { AlunoFrequencia, ContextoPaginaSIAP, MensagemExtensao, normalizarTexto, validarDataNaoFutura } from "./types";

function extrairPorLabel(label: string): string {
    const els = Array.from(document.querySelectorAll("td, th, label, span, div, strong"));
    for (const el of els) {
        const txt = el.textContent?.trim() || "";
        if (txt.toLowerCase().includes(label.toLowerCase()) && txt.length < 120) {
            if (txt.includes(":")) {
                const val = txt.split(":").slice(1).join(":").trim();
                if (val) return val;
            }
            const next = el.nextElementSibling?.textContent?.trim();
            if (next) return next;
        }
    }
    return "";
}

function lerContextoSIAP(): ContextoPaginaSIAP {
    const textoPagina = document.body.innerText || "";
    const emTelaFrequencia = textoPagina.includes("Controle de Frequência") || textoPagina.includes("Componente Curricular");

    const turma = extrairPorLabel("Turma") || "1A";
    const componenteCurricular = extrairPorLabel("Componente Curricular") || "Não identificado";

    const inputData = document.querySelector<HTMLInputElement>('input[type="date"], input[name*="data" i], input[id*="data" i]');
    let dataSelecionada = new Date().toLocaleDateString("pt-BR");

    if (inputData?.value) {
        dataSelecionada = inputData.value.includes("-") ? inputData.value.split("-").reverse().join("/") : inputData.value;
    }

    const alunosNaTela: string[] = [];
    document.querySelectorAll("table tbody tr").forEach((tr) => {
        const celulaNome = Array.from(tr.querySelectorAll("td")).find((td) => {
            const t = td.textContent?.trim() || "";
            return t.length > 5 && /^[A-Za-zÀ-ÿ\s]+$/.test(t);
        });
        if (celulaNome?.textContent) alunosNaTela.push(celulaNome.textContent.trim());
    });

    return {
        emTelaFrequencia,
        turma,
        componenteCurricular,
        dataSelecionada,
        dataFuturaBloqueada: !validarDataNaoFutura(dataSelecionada),
        alunosNaTela,
    };
}

async function preencherFrequenciaNoDOM(alunosPlanilha: AlunoFrequencia[], autoSave: boolean): Promise<{ preenchidos: number; naoEncontrados: string[] }> {
    const mapa = new Map<string, AlunoFrequencia>();
    alunosPlanilha.forEach((a) => mapa.set(normalizarTexto(a.nome), a));

    const encontrados = new Set<string>();
    let preenchidos = 0;

    for (const tr of Array.from(document.querySelectorAll("table tbody tr"))) {
        const textoLinha = normalizarTexto(tr.textContent || "");
        let match: AlunoFrequencia | undefined;
        let chave = "";

        for (const [nomeNorm, aluno] of mapa.entries()) {
            if (textoLinha.includes(nomeNorm)) {
                match = aluno;
                chave = nomeNorm;
                break;
            }
        }

        if (!match) continue;
        encontrados.add(chave);

        const marcarFalta = match.status === "FALTA";
        tr.querySelectorAll<HTMLInputElement>('input[type="checkbox"]').forEach((cb) => {
            if (cb.checked !== marcarFalta) {
                cb.click();
                cb.checked = marcarFalta;
                cb.dispatchEvent(new Event("change", { bubbles: true }));
            }
        });

        preenchidos++;
    }

    const naoEncontrados = alunosPlanilha.filter((a) => !encontrados.has(normalizarTexto(a.nome))).map((a) => a.nome);

    if (autoSave) {
        const btnSalvar = Array.from(document.querySelectorAll<HTMLElement>('button, input[type="submit"], a.btn')).find((b) => (b.textContent || (b as HTMLInputElement).value || "").trim().toLowerCase() === "salvar");
        btnSalvar?.click();
    }

    return { preenchidos, naoEncontrados };
}

chrome.runtime.onMessage.addListener((msg: MensagemExtensao, _sender, sendResponse) => {
    if (msg.acao === "LER_CONTEXTO_SIAP") {
        sendResponse({ ok: true, dados: lerContextoSIAP() });
    } else if (msg.acao === "PREENCHER_DIA_SIAP") {
        preencherFrequenciaNoDOM(msg.payload.alunos, msg.payload.autoSave)
            .then((res) => sendResponse({ ok: true, dados: res }))
            .catch((err) => sendResponse({ ok: false, erro: err.message }));
        return true;
    }
});
