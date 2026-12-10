export interface AlunoFrequencia {
    ordem: number;
    nome: string;
    status: "PRESENTE" | "FALTA";
}

export interface LoteFrequenciaDia {
    turmaId: string;
    data: string;
    alunos: AlunoFrequencia[];
    simulado?: boolean;
}

export interface TurmaPlanilhaResumo {
    turma: string;
    totalAlunos: number;
    dias: string[];
}

export interface TurmaSIAPItem {
    id: string;
    nome: string;
    ativa: boolean;
}

export interface ContextoPaginaSIAP {
    turma: string;
    turmaBrutaSIAP?: string;
    dataSelecionada: string;
    dataFuturaBloqueada: boolean;
    emTelaFrequencia?: boolean;
    colunaFrequenciaPronta?: boolean;
    componenteCurricular?: string;
    mesCalendarioVisivel?: string;
    quantidadeAulasDia?: number;
    alunosNaTela: string[];
    turmasDisponiveisNoSIAP: TurmaSIAPItem[];
    [key: string]: unknown;
}

export const MATERIAIS_APOIO_SIAP = ["Revisa Goiás", "Ser Goiás/Desafio Crescer", "Goiás TEC", "Goiás English", "Conectando Palavras/Letrus", "Redação Nota 1000", "Outros", "Nenhum material de apoio utilizado"] as const;

export type MaterialApoioOpcao = (typeof MATERIAIS_APOIO_SIAP)[number];

export const LIMITE_TEXTO_OUTROS_MATERIAL = 50;
export const TEXTO_PADRAO_OUTROS_MATERIAL = "Material desenvolvido pelo docente";
export const DIA_NAO_PLANEJADO_MOTIVO = "DIA_NAO_PLANEJADO";

export interface OpcaoAulaDiaSIAP {
    value: string;
    label: string;
}

export interface ContextoConteudoSIAP {
    emTelaConteudo: boolean;
    painelPronto: boolean;
    turma: string;
    componenteCurricular: string;
    dataSelecionada: string;
    mesCalendarioVisivel: string;
    dataSelecionadaPlanejada: boolean;
    dataSelecionadaExecutada: boolean;
    quantidadeAulasDia: number;
    aulasDoDia: OpcaoAulaDiaSIAP[];
    qtdPlanejadosPendentes: number;
    qtdConteudosRealizados: number;
}

export interface StatusCalendarioConteudoSIAP {
    mesVisivel: string;
    diasPlanejadosPendentes: string[];
    diasJaExecutados: string[];
    diasSemPlanejamento: string[];
}

export interface ResultadoValidacaoAulaSIAP {
    ok: boolean;
    pulado?: boolean;
    motivo?: string;
    data: string;
    aulasValidadas: number;
    itensConteudoExecutados: number;
    materialAplicado?: string;
    mensagemSIAP?: string;
}

export interface MensagemExtensao {
    acao: string;
    payload?: unknown;
}

export interface EventoTelemetriaSIAP {
    id: number;
    timestamp: string;
    deltaMs: number;
    duracaoMs?: number;
    tipo: "INICIO_GRAVACAO" | "CLICK" | "CHANGE" | "INPUT" | "SUBMIT" | "FETCH" | "XHR" | "POSTBACK_ASPNET" | "DOM_MUTATION" | "NAVEGACAO" | "SNAPSHOT_HTML" | "FIM_GRAVACAO";
    alvo?: string;
    detalhes: Record<string, unknown>;
}

export interface SnapshotHtmlTelemetria {
    id: string;
    timestamp: string;
    motivo: string;
    url: string;
    titulo: string;
    html: string;
}

export interface SessaoTelemetriaSIAP {
    ativa: boolean;
    iniciadaEm: string;
    finalizadaEm?: string;
    duracaoTotalMs?: number;
    urlInicial: string;
    tituloInicial: string;
    eventos: EventoTelemetriaSIAP[];
    snapshotsHtml: SnapshotHtmlTelemetria[];
}

export function normalizarTexto(texto: string): string {
    return String(texto || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toUpperCase()
        .replace(/[^A-Z0-9\s]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

export function normalizarTurma(nome: string): string {
    return String(nome || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toUpperCase()
        .replace(/[ªº°\-_.]/g, " ")
        .replace(/\b(TURMA|SALA|SERIE|ENSINO|MEDIO|TECNICO|INTEGRADO|EM)\b/g, " ")
        .replace(/\bAGRONEGOCIO\b/g, "AGRO")
        .replace(/\bMARKETING\b/g, "MKT")
        .replace(/\bADMINISTRACAO\b/g, "ADM")
        .replace(/\bINFORMATICA\b/g, "INFO")
        .replace(/\s+/g, "")
        .trim();
}

export function encontrarTurmaNaPlanilha<T extends { turma: string }>(turmaCandidata: string, listaPlanilha: T[]): T | undefined {
    const alvoNorm = normalizarTurma(turmaCandidata);
    if (!alvoNorm) return undefined;

    // 1. Correspondência exata normalizada
    const exata = listaPlanilha.find((item) => normalizarTurma(item.turma) === alvoNorm);
    if (exata) return exata;

    // 2. Correspondência segura por limite de palavra/token no texto normalizado (evita "1A" casar com "10A")
    const tokensAlvo = normalizarTexto(turmaCandidata).split(" ").filter(Boolean);
    if (tokensAlvo.length === 0) return undefined;

    const candidatasPorToken = listaPlanilha.filter((item) => {
        const tokensItem = new Set(normalizarTexto(item.turma).split(" ").filter(Boolean));
        return tokensAlvo.every((tok) => tokensItem.has(tok));
    });

    if (candidatasPorToken.length === 1) {
        return candidatasPorToken[0];
    }

    return undefined;
}

export function validarDataNaoFutura(dataStr: string): boolean {
    const match = String(dataStr || "")
        .trim()
        .match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!match) return false;

    const dia = Number(match[1]);
    const mes = Number(match[2]) - 1;
    const ano = Number(match[3]);

    const dataAlvo = new Date(ano, mes, dia, 0, 0, 0, 0);
    const hoje = new Date();
    hoje.setHours(23, 59, 59, 999);

    return dataAlvo.getTime() <= hoje.getTime();
}
