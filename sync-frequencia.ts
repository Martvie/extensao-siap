import dotenv from "dotenv";
import fs from "fs";
import path from "path";
// @ts-ignore - compatibilidade ESM com build legacy do pdfjs-dist
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";

dotenv.config();

// ============================================================================
// CONFIGURAÇÕES E TIPOS
// ============================================================================
const PASTA_PDF = path.resolve(process.cwd(), "pdf");
const WEBAPP_URL = (process.env.APPS_SCRIPT_WEBAPP_URL || "").trim();
const SYNC_TOKEN = (process.env.APPS_SCRIPT_SYNC_TOKEN || "").trim();

interface RegistroAlunoPDF {
    ordem: number;
    nome: string;
    presencasPorData: Record<string, "P" | "F">; // Ex: { "17/11/2026": "P" }
}

interface RelatorioPDFExtraido {
    arquivo: string;
    turmaIdentificada: string;
    datas: string[];
    alunos: RegistroAlunoPDF[];
}

type ResultadoExtracaoPDF = { valido: true; dados: RelatorioPDFExtraido } | { valido: false; motivo: string };

interface TextItemPos {
    str: string;
    x: number;
    y: number;
    page: number;
}

interface RespostaWebApp {
    ok: boolean;
    erro?: string;
    abaUtilizada?: string;
    resultados?: {
        data: string;
        preenchidos: number;
        divergencias: string[];
    }[];
}

const MESES_MAP: Record<string, string> = {
    JAN: "01",
    FEV: "02",
    MAR: "03",
    ABR: "04",
    MAI: "05",
    JUN: "06",
    JUL: "07",
    AGO: "08",
    SET: "09",
    OUT: "10",
    NOV: "11",
    DEZ: "12",
};

// ============================================================================
// 1. LEITURA, TRIAGEM E PARSER POSICIONAL (X/Y) DOS PDFs DO SIAP
// ============================================================================
async function lerItensPosicionadosPDF(caminhoArquivo: string): Promise<TextItemPos[]> {
    const buffer = new Uint8Array(fs.readFileSync(caminhoArquivo));
    const loadingTask = pdfjsLib.getDocument({ data: buffer, disableFontFace: true });
    const pdf = await loadingTask.promise;
    const itens: TextItemPos[] = [];

    for (let p = 1; p <= pdf.numPages; p++) {
        const page = await pdf.getPage(p);
        const content = await page.getTextContent();
        for (const item of content.items as any[]) {
            const texto = (item.str || "").trim();
            if (!texto) continue;
            itens.push({
                str: texto,
                x: Math.round(item.transform[4]),
                y: Math.round(item.transform[5]),
                page: p,
            });
        }
    }
    return itens;
}

function validarEstruturaRelatorioFrequencia(textoPag1: string, itensPag1: TextItemPos[]): { ok: boolean; motivo?: string } {
    if (!textoPag1 || itensPag1.length < 10) {
        return { ok: false, motivo: "PDF vazio, escaneado como imagem ou sem camada de texto legível." };
    }

    const textoNorm = textoPag1
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();

    // Verifica assinaturas semânticas flexíveis do Relatório de Frequência do SIAP
    const temTituloFrequencia = /frequencia\s+diaria|acompanhamento\s+da\s+frequencia|controle\s+de\s+frequencia/.test(textoNorm);
    const temPeriodoAnalise = /periodo\s+de\s+analise\s*:/.test(textoNorm);
    const temCampoTurma = /turma\s*:/.test(textoNorm);
    const temColunaEstudante = itensPag1.some((i) => /estudante|aluno/i.test(i.str)) || /\bestudante\b/.test(textoNorm);
    const temColunaChamada = itensPag1.some((i) => i.str === "Ch." && i.x < 90);

    const pontosAssinatura = [temTituloFrequencia, temPeriodoAnalise, temCampoTurma, temColunaEstudante, temColunaChamada].filter(Boolean).length;

    if (!temCampoTurma || pontosAssinatura < 3) {
        return {
            ok: false,
            motivo: "Estrutura incompatível com o Relatório de Frequência Diária do SIAP (cabeçalho/colunas esperadas não encontrados).",
        };
    }

    return { ok: true };
}

async function extrairDadosPDF(caminhoArquivo: string): Promise<ResultadoExtracaoPDF> {
    const nomeArquivo = path.basename(caminhoArquivo);
    let itens: TextItemPos[];

    try {
        itens = await lerItensPosicionadosPDF(caminhoArquivo);
    } catch (err: any) {
        return {
            valido: false,
            motivo: `Falha ao abrir/decodificar PDF (${err?.message || "arquivo inválido ou protegido"}).`,
        };
    }

    const itensPag1 = itens.filter((i) => i.page === 1);
    const textoPag1 = itensPag1
        .sort((a, b) => b.y - a.y || a.x - b.x)
        .map((i) => i.str)
        .join(" ");

    const triagem = validarEstruturaRelatorioFrequencia(textoPag1, itensPag1);
    if (!triagem.ok) {
        return {
            valido: false,
            motivo: triagem.motivo || "Arquivo não identificado como relatório de frequência.",
        };
    }

    const matchTurma = textoPag1.match(/Turma:\s*([A-Za-z0-9ªº\-]+)/i);
    if (!matchTurma || !matchTurma[1]) {
        return {
            valido: false,
            motivo: 'Não foi possível identificar o código da "Turma:" no cabeçalho do PDF.',
        };
    }

    const turmaBase = matchTurma[1].toUpperCase();
    const matchCurso = textoPag1.match(/Técnico em\s+([A-Za-zÀ-ÿ\s]+?)(?=\s+Composição:|\s+Série:|$)/i);
    const cursoNome = matchCurso ? matchCurso[1].trim().toUpperCase() : "";

    const turmaIdentificada = cursoNome ? `${turmaBase} ${cursoNome}` : turmaBase;

    const matchPeriodo = textoPag1.match(/Período de Análise:\s*(\d{2}\/\d{2}\/(\d{4}))/i);
    const anoReferencia = matchPeriodo ? matchPeriodo[2] : String(new Date().getFullYear());

    const colunasDatas: { data: string; x: number }[] = [];

    for (const itemMes of itensPag1) {
        const mesUpper = itemMes.str.toUpperCase();
        if (MESES_MAP[mesUpper]) {
            const itemDia = itensPag1.find((i) => /^\d{1,2}$/.test(i.str) && Math.abs(i.x - itemMes.x) <= 15 && i.y > itemMes.y && i.y - itemMes.y <= 25);
            if (itemDia) {
                const diaPad = itemDia.str.padStart(2, "0");
                const dataCompleta = `${diaPad}/${MESES_MAP[mesUpper]}/${anoReferencia}`;
                if (!colunasDatas.some((c) => c.data === dataCompleta)) {
                    colunasDatas.push({ data: dataCompleta, x: itemMes.x });
                }
            }
        }
    }

    colunasDatas.sort((a, b) => a.x - b.x);
    if (colunasDatas.length === 0 && matchPeriodo) {
        colunasDatas.push({ data: matchPeriodo[1], x: 344 });
    }

    if (colunasDatas.length === 0) {
        return {
            valido: false,
            motivo: "Nenhuma coluna de data letiva válida foi encontrada no PDF.",
        };
    }

    const xMaxOrdem = 68;
    const xMinNome = 70;
    const xMaxNome = colunasDatas.length > 0 ? colunasDatas[0].x - 15 : 315;

    const alunosMap = new Map<number, RegistroAlunoPDF>();
    const maxPaginas = itens.length > 0 ? Math.max(...itens.map((i) => i.page)) : 1;

    for (let p = 1; p <= maxPaginas; p++) {
        const itensPag = itens.filter((i) => i.page === p);

        const headerCh = itensPag.find((i) => i.str === "Ch." && i.x < 80);
        const headerEst = itensPag.find((i) => i.str.includes("Estudante"));
        const yLimiteSuperior = headerCh ? headerCh.y - 8 : headerEst ? headerEst.y - 14 : 800;

        const legendaItem = itensPag.find((i) => i.str.startsWith("Legenda"));
        const yLimiteRodape = legendaItem ? legendaItem.y + 4 : 20;

        interface AncoraLinha {
            item: TextItemPos;
            ordem: number;
            nomeInline: string;
        }

        const ancorasOrdem: AncoraLinha[] = [];
        for (const item of itensPag) {
            if (item.x >= 50 && item.x <= xMaxOrdem && item.y < yLimiteSuperior && item.y > yLimiteRodape) {
                const matchOrdem = item.str.match(/^(\d{1,2})(?:\s+(.*))?$/);
                if (matchOrdem) {
                    ancorasOrdem.push({
                        item,
                        ordem: Number(matchOrdem[1]),
                        nomeInline: (matchOrdem[2] || "").trim(),
                    });
                }
            }
        }

        ancorasOrdem.sort((a, b) => b.item.y - a.item.y);

        for (let idx = 0; idx < ancorasOrdem.length; idx++) {
            const ancoraAtual = ancorasOrdem[idx];
            const yTopo = ancoraAtual.item.y + 12;
            const yBase = idx + 1 < ancorasOrdem.length ? Math.max(ancorasOrdem[idx + 1].item.y + 12, yLimiteRodape) : yLimiteRodape;

            const itensLinha = itensPag.filter((i) => i.y <= yTopo && i.y > yBase);

            const partesExtrasNome = itensLinha
                .filter((i) => i.x >= xMinNome && i.x <= xMaxNome && !i.str.startsWith("Legenda") && !i.str.startsWith("Frequência Diária"))
                .sort((a, b) => b.y - a.y || a.x - b.x)
                .map((i) => i.str);

            const todasPartes = [...(ancoraAtual.nomeInline ? [ancoraAtual.nomeInline] : []), ...partesExtrasNome];

            const nomeCompleto = todasPartes.join(" ").replace(/\s+/g, " ").trim();
            if (!nomeCompleto || nomeCompleto.length < 3) continue;

            const presencasPorData: Record<string, "P" | "F"> = {};
            for (const col of colunasDatas) {
                const temFalta = itensLinha.some((i) => i.str.toUpperCase() === "F" && Math.abs(i.x - col.x) <= 20);
                presencasPorData[col.data] = temFalta ? "F" : "P";
            }

            alunosMap.set(ancoraAtual.ordem, {
                ordem: ancoraAtual.ordem,
                nome: nomeCompleto,
                presencasPorData,
            });
        }
    }

    const alunosExtraidos = Array.from(alunosMap.values()).sort((a, b) => a.ordem - b.ordem);
    if (alunosExtraidos.length === 0) {
        return {
            valido: false,
            motivo: "Nenhum estudante foi extraído da grade do PDF (layout fora do padrão de chamada).",
        };
    }

    return {
        valido: true,
        dados: {
            arquivo: nomeArquivo,
            turmaIdentificada,
            datas: colunasDatas.map((c) => c.data),
            alunos: alunosExtraidos,
        },
    };
}

// ============================================================================
// 2. ENVIO PARA O GOOGLE APPS SCRIPT (WEB APP PROTEGIDO POR SYNC_TOKEN)
// ============================================================================
async function enviarParaWebApp(dados: RelatorioPDFExtraido): Promise<RespostaWebApp> {
    if (!WEBAPP_URL) {
        throw new Error("A variável APPS_SCRIPT_WEBAPP_URL não está definida no arquivo .env");
    }
    if (!SYNC_TOKEN) {
        throw new Error("A variável APPS_SCRIPT_SYNC_TOKEN não está definida no arquivo .env");
    }

    const payloadComToken = {
        ...dados,
        token: SYNC_TOKEN,
    };

    const response = await fetch(WEBAPP_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify(payloadComToken),
        redirect: "follow",
    });

    const textoResposta = await response.text();
    try {
        return JSON.parse(textoResposta) as RespostaWebApp;
    } catch {
        throw new Error(`Resposta inválida do Apps Script (Status ${response.status}). Verifique se o Web App está publicado com acesso para "Qualquer pessoa". Trecho: ${textoResposta.slice(0, 200)}`);
    }
}

// ============================================================================
// 3. EXECUÇÃO PRINCIPAL
// ============================================================================
async function main() {
    console.log("🚀 Iniciando sincronizador local de PDFs -> Google Apps Script Web App...");

    if (!fs.existsSync(PASTA_PDF)) {
        fs.mkdirSync(PASTA_PDF, { recursive: true });
        console.log(`📁 Pasta "/pdf" criada na raiz. Coloque os relatórios PDF lá dentro e rode novamente.`);
        return;
    }

    const arquivosPDF = fs.readdirSync(PASTA_PDF).filter((f) => f.toLowerCase().endsWith(".pdf"));
    if (arquivosPDF.length === 0) {
        console.log("⚠️ Nenhum arquivo .pdf encontrado na pasta ./pdf");
        return;
    }

    for (const arquivo of arquivosPDF) {
        console.log(`\n📄 Lendo: ${arquivo}`);
        const resultado = await extrairDadosPDF(path.join(PASTA_PDF, arquivo));

        if (!resultado.valido) {
            console.warn(`   ⏭️ Arquivo ignorado (não é relatório de frequência válido): ${resultado.motivo}`);
            continue;
        }

        const dadosPDF = resultado.dados;
        console.log(`   🏫 Turma extraída: "${dadosPDF.turmaIdentificada}" | Datas: ${dadosPDF.datas.join(", ")} | Alunos: ${dadosPDF.alunos.length}`);

        const res = await enviarParaWebApp(dadosPDF);

        if (!res.ok) {
            console.error(`   ❌ Erro na planilha: ${res.erro}`);
            continue;
        }

        console.log(`   📑 Aba sincronizada na planilha: "${res.abaUtilizada}"`);
        for (const r of res.resultados || []) {
            console.log(`   ✅ ${r.data}: ${r.preenchidos} célula(s) nova(s) preenchida(s)`);
            for (const div of r.divergencias) {
                console.warn(`   ⚠️ [DIVERGÊNCIA PRESERVADA] ${div}`);
            }
        }
    }

    console.log("\n🎉 Sincronização concluída!");
}

main().catch((err) => {
    console.error("❌ Erro fatal:", err.message);
    process.exit(1);
});
