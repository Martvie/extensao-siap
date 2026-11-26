import { SheetsService } from "./sheets-service";
import { MensagemExtensao } from "./types";

chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch((err) => console.error(err));

chrome.runtime.onMessage.addListener((msg: MensagemExtensao, _sender, sendResponse) => {
    (async () => {
        try {
            if (msg.acao === "BUSCAR_DIAS_DISPONIVEIS") {
                const dias = await SheetsService.obterDiasDisponiveis(msg.payload.turmaId, msg.payload.forcarRefresh);
                sendResponse({ ok: true, dados: dias });
            } else if (msg.acao === "BUSCAR_LOTE_DIA") {
                const lote = await SheetsService.obterLoteDia(msg.payload.turmaId, msg.payload.data, msg.payload.forcarRefresh);
                sendResponse({ ok: true, dados: lote });
            }
        } catch (erro: any) {
            sendResponse({ ok: false, erro: erro.message || "Erro no Background Worker" });
        }
    })();

    return true;
});
