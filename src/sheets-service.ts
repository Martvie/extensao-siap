import { LoteFrequenciaDia, normalizarTurma } from "./types";

const QUATRO_HORAS_MS = 4 * 60 * 60 * 1000;

interface ItemCache<T> {
    timestamp: number;
    dados: T;
}

async function lerCache<T>(chave: string, forcarRefresh = false): Promise<T | null> {
    if (forcarRefresh) return null;
    const res = await chrome.storage.local.get(chave);
    const item = res[chave] as ItemCache<T> | undefined;
    if (!item) return null;

    if (Date.now() - item.timestamp > QUATRO_HORAS_MS) {
        await chrome.storage.local.remove(chave);
        return null;
    }
    return item.dados;
}

async function salvarCache<T>(chave: string, dados: T): Promise<void> {
    await chrome.storage.local.set({
        [chave]: { timestamp: Date.now(), dados },
    });
}

export class SheetsService {
    private static async getApiUrl(): Promise<string> {
        const res = await chrome.storage.local.get("sheets_api_url");
        return res.sheets_api_url || "";
    }

    static async obterDiasDisponiveis(turmaId: string, forcarRefresh = false): Promise<string[]> {
        const chave = `dias_disponiveis_${normalizarTurma(turmaId)}`;
        const cached = await lerCache<string[]>(chave, forcarRefresh);
        if (cached) return cached;

        const url = await this.getApiUrl();
        if (!url) {
            // Modo demonstração caso a URL ainda não esteja configurada
            const hoje = new Date();
            const ontem = new Date(hoje);
            ontem.setDate(hoje.getDate() - 1);
            const mock = [ontem.toLocaleDateString("pt-BR"), hoje.toLocaleDateString("pt-BR")];
            await salvarCache(chave, mock);
            return mock;
        }

        const resp = await fetch(`${url}?action=dias&turma=${encodeURIComponent(turmaId)}`);
        const json = await resp.json();
        const dias: string[] = json.dias || [];
        await salvarCache(chave, dias);
        return dias;
    }

    static async obterLoteDia(turmaId: string, data: string, forcarRefresh = false): Promise<LoteFrequenciaDia> {
        const chave = `freq_lote_${normalizarTurma(turmaId)}_${data}`;
        const cached = await lerCache<LoteFrequenciaDia>(chave, forcarRefresh);
        if (cached) return cached;

        const url = await this.getApiUrl();
        if (!url) {
            throw new Error("Configure a URL do Google Apps Script no ícone de engrenagem.");
        }

        const resp = await fetch(`${url}?action=lote&turma=${encodeURIComponent(turmaId)}&data=${encodeURIComponent(data)}`);
        const lote: LoteFrequenciaDia = await resp.json();
        await salvarCache(chave, lote);
        return lote;
    }
}
