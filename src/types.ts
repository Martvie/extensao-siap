export type StatusPresenca = "PRESENTE" | "FALTA";

export interface AlunoFrequencia {
    ordem?: number;
    nome: string;
    status: StatusPresenca;
}

export interface LoteFrequenciaDia {
    turmaId: string;
    data: string; // DD/MM/AAAA
    alunos: AlunoFrequencia[];
}

export interface ContextoPaginaSIAP {
    emTelaFrequencia: boolean;
    turma: string;
    componenteCurricular: string;
    dataSelecionada: string; // DD/MM/AAAA
    dataFuturaBloqueada: boolean;
    alunosNaTela: string[];
}

export interface MensagemExtensao {
    acao: "LER_CONTEXTO_SIAP" | "PREENCHER_DIA_SIAP" | "BUSCAR_DIAS_DISPONIVEIS" | "BUSCAR_LOTE_DIA";
    payload?: any;
}

export function normalizarTexto(texto: string): string {
    return texto
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[ª°\-_.\s]+/g, " ")
        .trim();
}

export function normalizarTurma(turma: string): string {
    return normalizarTexto(turma)
        .replace(/\s+/g, "")
        .replace(/turma|sala/g, "");
}

export function validarDataNaoFutura(dataStr: string): boolean {
    const partes = dataStr.split("/").map(Number);
    if (partes.length !== 3) return false;

    const [dia, mes, ano] = partes;
    const dataAlvo = new Date(ano, mes - 1, dia);
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);

    return dataAlvo <= hoje;
}
