import { SheetsService } from "./sheets-service";
import { LoteFrequenciaDia, MensagemExtensao, TurmaPlanilhaResumo } from "./types";

interface PayloadBackground {
    forcarRefresh?: boolean;
    turmaId?: string;
    data?: string;
    alunosFallbackSIAP?: string[];
    tabId?: number;
}

function configurarAberturaSidePanel() {
    if (chrome.sidePanel?.setPanelBehavior) {
        chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
    }
}

configurarAberturaSidePanel();
chrome.runtime.onInstalled.addListener(() => configurarAberturaSidePanel());
chrome.runtime.onStartup.addListener(() => configurarAberturaSidePanel());

let cacheResumo: TurmaPlanilhaResumo[] | null = null;
const cacheDias = new Map<string, string[]>();
const cacheLotes = new Map<string, LoteFrequenciaDia>();

function limparCache() {
    cacheResumo = null;
    cacheDias.clear();
    cacheLotes.clear();
}

function injetarHookRedeMainWorld(tabId: number) {
    return chrome.scripting.executeScript({
        target: { tabId },
        world: "MAIN",
        func: () => {
            const win = window as any;
            if (win.__siapTelemetriaHookInstalado) {
                win.__siapTelemetriaAtiva = true;
                return;
            }
            win.__siapTelemetriaHookInstalado = true;
            win.__siapTelemetriaAtiva = true;

            const emitir = (tipo: string, detalhes: Record<string, any>) => {
                if (!win.__siapTelemetriaAtiva) return;
                window.postMessage(
                    {
                        origem: "SIAP_TELEMETRIA_MAIN",
                        tipo,
                        detalhes,
                    },
                    "*",
                );
            };

            // 1. Hook __doPostBack (ASP.NET WebForms)
            const origPostBack = win.__doPostBack;
            if (typeof origPostBack === "function") {
                win.__doPostBack = function (eventTarget: string, eventArgument: string) {
                    emitir("POSTBACK_ASPNET", {
                        eventTarget,
                        eventArgument,
                        urlAtual: window.location.href,
                    });
                    return origPostBack.apply(this, arguments);
                };
            }

            // 2. Hook fetch
            const origFetch = window.fetch;
            window.fetch = async function (input: RequestInfo | URL, init?: RequestInit) {
                const inicio = performance.now();
                const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
                const method = (init?.method || (typeof input !== "string" && !(input instanceof URL) ? input.method : "GET")).toUpperCase();
                let bodyPreview = "";
                try {
                    if (typeof init?.body === "string") {
                        bodyPreview = init.body.slice(0, 4000);
                    }
                } catch {}

                try {
                    const resp = await origFetch.apply(this, arguments as any);
                    const duracaoMs = Math.round(performance.now() - inicio);
                    let respPreview = "";
                    try {
                        const clone = resp.clone();
                        const txt = await clone.text();
                        respPreview = txt.slice(0, 4000);
                    } catch {}

                    emitir("FETCH", {
                        method,
                        url,
                        status: resp.status,
                        ok: resp.ok,
                        duracaoMs,
                        bodyPreview,
                        respPreview,
                    });
                    return resp;
                } catch (err: any) {
                    const duracaoMs = Math.round(performance.now() - inicio);
                    emitir("FETCH", {
                        method,
                        url,
                        erro: err?.message || String(err),
                        duracaoMs,
                        bodyPreview,
                    });
                    throw err;
                }
            };

            // 3. Hook XMLHttpRequest (ASP.NET UpdatePanel / jQuery AJAX)
            const OrigXHR = window.XMLHttpRequest;
            function InterceptedXHR(this: XMLHttpRequest) {
                const xhr = new OrigXHR();
                let method = "GET";
                let url = "";
                let inicio = 0;
                let reqBody = "";

                const origOpen = xhr.open;
                xhr.open = function (m: string, u: string | URL) {
                    method = String(m || "GET").toUpperCase();
                    url = String(u || "");
                    return origOpen.apply(this, arguments as any);
                };

                const origSend = xhr.send;
                xhr.send = function (body?: Document | XMLHttpRequestBodyInit | null) {
                    inicio = performance.now();
                    try {
                        if (typeof body === "string") {
                            reqBody = body.slice(0, 4000);
                        }
                    } catch {}

                    xhr.addEventListener("loadend", () => {
                        const duracaoMs = Math.round(performance.now() - inicio);
                        let respPreview = "";
                        try {
                            if (typeof xhr.responseText === "string") {
                                respPreview = xhr.responseText.slice(0, 4000);
                            }
                        } catch {}

                        emitir("XHR", {
                            method,
                            url,
                            status: xhr.status,
                            duracaoMs,
                            reqBodyPreview: reqBody,
                            respPreview,
                        });
                    });

                    return origSend.apply(this, arguments as any);
                };

                return xhr;
            }
            (window as any).XMLHttpRequest = InterceptedXHR;
        },
    });
}

function desativarHookRedeMainWorld(tabId: number) {
    return chrome.scripting.executeScript({
        target: { tabId },
        world: "MAIN",
        func: () => {
            (window as any).__siapTelemetriaAtiva = false;
        },
    });
}

chrome.runtime.onMessage.addListener((msg: MensagemExtensao, _sender, sendResponse) => {
    (async () => {
        try {
            const payload = (msg.payload || {}) as PayloadBackground;

            if (msg.acao === "LIMPAR_CACHE_PLANILHA") {
                limparCache();
                sendResponse({ ok: true });
                return;
            }

            if (msg.acao === "BUSCAR_RESUMO_PLANILHA") {
                const forcar = Boolean(payload.forcarRefresh);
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
                const turmaId = String(payload.turmaId || "").trim();
                const forcar = Boolean(payload.forcarRefresh);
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
                const turmaId = String(payload.turmaId || "").trim();
                const data = String(payload.data || "").trim();
                const forcar = Boolean(payload.forcarRefresh);
                const alunosFallbackSIAP = payload.alunosFallbackSIAP;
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

            if (msg.acao === "ATIVAR_HOOK_REDE_MAIN") {
                const tabId = Number(payload.tabId);
                if (tabId) {
                    await injetarHookRedeMainWorld(tabId);
                }
                sendResponse({ ok: true });
                return;
            }

            if (msg.acao === "DESATIVAR_HOOK_REDE_MAIN") {
                const tabId = Number(payload.tabId);
                if (tabId) {
                    await desativarHookRedeMainWorld(tabId);
                }
                sendResponse({ ok: true });
                return;
            }

            sendResponse({ ok: false, erro: `Ação desconhecida no background: ${msg.acao}` });
        } catch (err: any) {
            sendResponse({ ok: false, erro: err?.message || "Erro interno na extensão." });
        }
    })();

    return true;
});
