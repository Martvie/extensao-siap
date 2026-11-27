import { AlunoFrequencia, LoteFrequenciaDia, TurmaPlanilhaResumo } from "./types";

const STORAGE_KEY_URL = "sheets_api_url";
const STORAGE_KEY_MOCK = "sheets_modo_simulado";

export class SheetsService {
    static getUrlPadraoBuild(): string {
        return (import.meta.env.VITE_APPS_SCRIPT_WEBAPP_URL || "").trim();
    }

    static async getApiUrl(): Promise<string> {
        const stored = await chrome.storage.local.get(STORAGE_KEY_URL);
        const urlSalva = String(stored[STORAGE_KEY_URL] || "").trim();
        return urlSalva || this.getUrlPadraoBuild();
    }

    static async isModoSimulado(): Promise<boolean> {
        const stored = await chrome.storage.local.get(STORAGE_KEY_MOCK);
        return Boolean(stored[STORAGE_KEY_MOCK]);
    }

    static async setModoSimulado(ativo: boolean): Promise<void> {
        await chrome.storage.local.set({ [STORAGE_KEY_MOCK]: ativo });
    }

    private static async requestGET<T>(params: Record<string, string>): Promise<T> {
        const baseUrl = await this.getApiUrl();
        if (!baseUrl) {
            throw new Error("URL do Google Apps Script não configurada.");
        }

        const url = new URL(baseUrl);
        Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));

        const response = await fetch(url.toString(), {
            method: "GET",
            redirect: "follow",
            credentials: "omit",
            cache: "no-store",
        });

        const texto = await response.text();
        const trimmed = texto.trim();

        if (trimmed.startsWith("<") || trimmed.toLowerCase().startsWith("<!doctype")) {
            const matchTitle = trimmed.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
            const tituloHtml = matchTitle ? matchTitle[1].replace(/\s+/g, " ").trim() : "Página HTML";
            throw new Error(`Apps Script retornou HTML ("${tituloHtml}"). Verifique a implantação ou ative o Modo Simulação na aba Presenças.`);
        }

        try {
            return JSON.parse(trimmed) as T;
        } catch {
            throw new Error(`Resposta inválida do Apps Script (Status ${response.status}).`);
        }
    }

    static async buscarResumo(): Promise<TurmaPlanilhaResumo[]> {
        if (await this.isModoSimulado()) {
            return this.gerarResumoSimulado();
        }

        const data = await this.requestGET<{ ok: boolean; turmas?: TurmaPlanilhaResumo[]; erro?: string }>({
            action: "resumo",
        });

        if (!data.ok) {
            throw new Error(data.erro || "Falha ao ler resumo da planilha.");
        }
        return data.turmas || [];
    }

    static async buscarDias(turmaId: string): Promise<string[]> {
        if (await this.isModoSimulado()) {
            const resumo = this.gerarResumoSimulado();
            const encontrada = resumo.find((t) => t.turma.toUpperCase() === turmaId.toUpperCase()) || resumo[0];
            return encontrada ? encontrada.dias : [];
        }

        const data = await this.requestGET<{ ok: boolean; dias?: string[]; erro?: string }>({
            action: "dias",
            turma: turmaId,
        });

        if (!data.ok) {
            throw new Error(data.erro || "Falha ao buscar dias da turma.");
        }
        return data.dias || [];
    }

    static async buscarLote(turmaId: string, dataAlvo: string, alunosFallbackSIAP?: string[]): Promise<LoteFrequenciaDia> {
        if (await this.isModoSimulado()) {
            return this.gerarLoteSimulado(turmaId, dataAlvo, alunosFallbackSIAP);
        }

        const res = await this.requestGET<{
            ok?: boolean;
            turmaId?: string;
            data?: string;
            alunos?: AlunoFrequencia[];
            erro?: string;
        }>({
            action: "lote",
            turma: turmaId,
            data: dataAlvo,
        });

        if (res.ok === false || res.erro) {
            throw new Error(res.erro || "Erro ao buscar lote de frequência.");
        }

        const alunosLimpos = (res.alunos || []).filter((a) => a.nome && !a.nome.toLowerCase().startsWith("calculada com base") && !a.nome.toLowerCase().startsWith("faltas justificadas") && !a.nome.toLowerCase().startsWith("legenda"));

        return {
            turmaId: res.turmaId || turmaId,
            data: res.data || dataAlvo,
            alunos: alunosLimpos,
            simulado: false,
        };
    }

    static gerarResumoSimulado(): TurmaPlanilhaResumo[] {
        const hoje = new Date();
        const fmt = (diasAtras: number) => {
            const d = new Date(hoje);
            d.setDate(d.getDate() - diasAtras);
            const dd = String(d.getDate()).padStart(2, "0");
            const mm = String(d.getMonth() + 1).padStart(2, "0");
            const yyyy = d.getFullYear();
            return `${dd}/${mm}/${yyyy}`;
        };

        return [
            { turma: "1A AGRO (Simulado)", totalAlunos: 8, dias: [fmt(3), fmt(2), fmt(1)] },
            { turma: "2B MKT (Simulado)", totalAlunos: 8, dias: [fmt(2), fmt(1)] },
            { turma: "3A INFO (Simulado)", totalAlunos: 8, dias: [fmt(1)] },
        ];
    }

    static gerarLoteSimulado(turmaId: string, dataAlvo: string, nomesReaisSIAP?: string[]): LoteFrequenciaDia {
        const baseAlunos =
            nomesReaisSIAP && nomesReaisSIAP.length > 0
                ? nomesReaisSIAP.map((nome, idx) => ({ ordem: idx + 1, nome }))
                : [
                      { ordem: 1, nome: "ANA CLARA SOUZA MENDES" },
                      { ordem: 2, nome: "BRUNO HENRIQUE OLIVEIRA" },
                      { ordem: 3, nome: "CAMILA FERREIRA COSTA" },
                      { ordem: 4, nome: "DANIEL ALVES PEREIRA" },
                      { ordem: 5, nome: "EDUARDA LIMA RODRIGUES" },
                      { ordem: 6, nome: "FELIPE SANTOS MARTINS" },
                      { ordem: 7, nome: "GABRIELA ROCHA ALMEIDA" },
                      { ordem: 8, nome: "HENRIQUE CASTRO BARBOSA" },
                  ];

        const seedDia = Number(dataAlvo.slice(0, 2)) || 1;
        const alunos: AlunoFrequencia[] = baseAlunos.map((a, idx) => ({
            ordem: a.ordem,
            nome: a.nome,
            status: (idx + seedDia) % 4 === 2 ? "FALTA" : "PRESENTE",
        }));

        return {
            turmaId: turmaId || "TURMA SIMULADA",
            data: dataAlvo,
            alunos,
            simulado: true,
        };
    }
}
