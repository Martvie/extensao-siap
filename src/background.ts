import { SheetsService } from "./sheets-service";
import { LoteFrequenciaDia, MensagemExtensao, TurmaPlanilhaResumo } from "./types";

let cacheResumo: TurmaPlanilhaResumo[] | null = null;
const cacheDias = new Map<string, string[]>();
const cacheLotes = new Map<string, LoteFrequenciaDia>();

function limparCache() {
    cacheResumo = null;
    cacheDias.clear();
    cacheLotes.clear();
}

chrome.runtime.onMessage.addListener((msg: MensagemExtensao, _sender, sendResponse) => {
    (async () => {
        try {
            if (msg.acao === "LIMPAR_CACHE_PLANILHA") {
                limparCache();
                sendResponse({ ok: true });
                return;
            }

            if (msg.acao === "BUSCAR_RESUMO_PLANILHA") {
                const forcar = Boolean(msg.payload?.forcarRefresh);
                if (!forcar && cacheResumo) {
                    sendResponse({ ok: true, dados: cacheResumo });
                    return;
                }
                const resumo = await SheetsService.buscarResumo();
                cacheResumo = resumo;
                sendResponse({ ok: true, dados: resumo });
                return;
            }

            if (msg.acao === "BUSCAR_DIAS_DISPONIVEIS") {
                const turmaId = String(msg.payload?.turmaId || "").trim();
                const forcar = Boolean(msg.payload?.forcarRefresh);
                const chave = turmaId.toUpperCase();

                if (!forcar && cacheDias.has(chave)) {
                    sendResponse({ ok: true, dados: cacheDias.get(chave) });
                    return;
                }
                const dias = await SheetsService.buscarDias(turmaId);
                cacheDias.set(chave, dias);
                sendResponse({ ok: true, dados: dias });
                return;
            }

            if (msg.acao === "BUSCAR_LOTE_DIA") {
                const turmaId = String(msg.payload?.turmaId || "").trim();
                const data = String(msg.payload?.data || "").trim();
                const forcar = Boolean(msg.payload?.forcarRefresh);
                const alunosFallbackSIAP = msg.payload?.alunosFallbackSIAP;
                const chave = `${turmaId.toUpperCase()}::${data}`;

                if (!forcar && cacheLotes.has(chave)) {
                    sendResponse({ ok: true, dados: cacheLotes.get(chave) });
                    return;
                }
                const lote = await SheetsService.buscarLote(turmaId, data, alunosFallbackSIAP);
                cacheLotes.set(chave, lote);
                sendResponse({ ok: true, dados: lote });
                return;
            }

            sendResponse({ ok: false, erro: `Ação desconhecida no background: ${msg.acao}` });
        } catch (err: any) {
            sendResponse({ ok: false, erro: err?.message || "Erro interno na extensão." });
        }
    })();

    return true; // Mantém canal assíncrono aberto
});
