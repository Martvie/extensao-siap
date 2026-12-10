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

type StatusFrequencia = "P" | "F";
type OrientacaoPagina = "portrait" | "landscape";

interface RegistroAlunoPDF {
    ordem: number;
    nome: string;
    presencasPorData: Record<string, StatusFrequencia>;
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
    pageWidth: number;
    pageHeight: number;
    orientacao: OrientacaoPagina;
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
// 1. LEITURA, TRIAGEM E PARSER POSICIONAL (RETRATO E PAISAGEM)
// ============================================================================
async function lerItensPosicionadosPDF(caminhoArquivo: string): Promise<TextItemPos[]> {
    const buffer = new Uint8Array(fs.readFileSync(caminhoArquivo));
    const loadingTask = pdfjsLib.getDocument({ data: buffer, disableFontFace: true });
    const pdf = await loadingTask.promise;
    const itens: TextItemPos[] = [];

    for (let p = 1; p <= pdf.numPages; p++) {
        const page = await pdf.getPage(p);
        const viewport = page.getViewport({ scale: 1.0 });
        const pageWidth = Math.round(viewport.width);
        const pageHeight = Math.round(viewport.height);
        const orientacao: OrientacaoPagina = pageWidth > pageHeight ? "landscape" : "portrait";

        const content = await page.getTextContent();
        for (const item of content.items as any[]) {
            const texto = (item.str || "").trim();
            if (!texto) continue;
            itens.push({
                str: texto,
                x: Math.round(item.transform[4]),
                y: Math.round(item.transform[5]),
                page: p,
                pageWidth,
                pageHeight,
                orientacao,
            });
        }
    }
    return itens;
}

function normalizarTexto(texto: string): string {
    return texto
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
}

function validarEstruturaRelatorioFrequencia(textoPag1: string, itensPag1: TextItemPos[]): { ok: boolean; motivo?: string } {
    if (!textoPag1 || itensPag1.length < 10) {
        return {
            ok: false,
            motivo: "PDF vazio, escaneado como imagem ou sem camada de texto legível.",
        };
    }

    const textoNorm = normalizarTexto(textoPag1);
    const larguraRef = itensPag1[0]?.pageWidth || 600;

    const temTituloFrequencia = /frequencia\s+diaria|acompanhamento\s+da\s+frequencia|controle\s+de\s+frequencia/.test(textoNorm);
    const temPeriodoAnalise = /periodo\s+de\s+analise\s*:/.test(textoNorm);
    const temCampoTurma = /turma\s*:/.test(textoNorm);
    const temColunaEstudante = itensPag1.some((i) => /estudante|aluno/i.test(i.str)) || /\bestudante\b/.test(textoNorm);
    const temColunaChamada = itensPag1.some((i) => /^(ch\.?|ord\.?)$/i.test(i.str) && i.x < larguraRef * 0.35);

    const pontosAssinatura = [temTituloFrequencia, temPeriodoAnalise, temCampoTurma, temColunaEstudante, temColunaChamada].filter(Boolean).length;

    if (!temCampoTurma || pontosAssinatura < 3) {
        return {
            ok: false,
            motivo: "Estrutura incompatível com o Relatório de Frequência Diária do SIAP (cabeçalho/colunas esperadas não encontrados).",
        };
    }

    return { ok: true };
}

function extrairStatusNaColuna(itensLinha: TextItemPos[], xColuna: number, yReferencia: number, toleranciaX: number): StatusFrequencia {
    const temFaltaOuJustificada = itensLinha.some((i) => {
        const upper = i.str.toUpperCase();
        const dentroColunaX = Math.abs(i.x - xColuna) <= toleranciaX;
        const proximoLinhaY = Math.abs(i.y - yReferencia) <= 16;
        return dentroColunaX && proximoLinhaY && (upper === "F" || upper === "FJ");
    });

    return temFaltaOuJustificada ? "F" : "P";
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
    const matchCurso = textoPag1.match(/Técnico em\s+([A-Za-zÀ-ÿ\s]+?)(?=\s+Composição:|\s+Série:|\s+Turno:|$)/i);
    const cursoNome = matchCurso ? matchCurso[1].trim().toUpperCase() : "";

    const turmaIdentificada = cursoNome ? `${turmaBase} ${cursoNome}` : turmaBase;

    const matchPeriodo = textoPag1.match(/Período de Análise:\s*(\d{2}\/\d{2}\/(\d{4}))/i);
    const anoReferencia = matchPeriodo ? matchPeriodo[2] : String(new Date().getFullYear());

    const larguraPag1 = itensPag1[0]?.pageWidth || 600;
    const toleranciaDiaX = Math.max(20, Math.round(larguraPag1 * 0.035));
    const toleranciaDiaY = 30;

    const colunasDatas: { data: string; x: number }[] = [];

    for (const itemMes of itensPag1) {
        const mesUpper = normalizarTexto(itemMes.str).toUpperCase();
        if (MESES_MAP[mesUpper]) {
            const itemDia = itensPag1.find((i) => /^\d{1,2}$/.test(i.str) && Math.abs(i.x - itemMes.x) <= toleranciaDiaX && Math.abs(i.y - itemMes.y) <= toleranciaDiaY);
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
        colunasDatas.push({
            data: matchPeriodo[1],
            x: Math.round(larguraPag1 * 0.55),
        });
    }

    if (colunasDatas.length === 0) {
        return {
            valido: false,
            motivo: "Nenhuma coluna de data letiva válida foi encontrada no PDF.",
        };
    }

    const alunosMap = new Map<number, RegistroAlunoPDF>();
    const maxPaginas = itens.length > 0 ? Math.max(...itens.map((i) => i.page)) : 1;
    const diagnosticoPaginas: string[] = [];

    for (let p = 1; p <= maxPaginas; p++) {
        const itensPag = itens.filter((i) => i.page === p);
        if (itensPag.length === 0) continue;

        const w = itensPag[0].pageWidth;
        const h = itensPag[0].pageHeight;

        const headerOrd = itensPag.find((i) => /^ord\.?$/i.test(i.str));
        const headerCh = itensPag.find((i) => /^ch\.?$/i.test(i.str));
        const headerEst = itensPag.find((i) => /estudante/i.test(i.str));

        const xAncoraOrdem = headerOrd ? headerOrd.x : headerCh ? headerCh.x : Math.round(w * 0.08);

        const xMinOrdem = Math.max(0, xAncoraOrdem - 28);
        const xMaxOrdem = Math.min(headerEst ? headerEst.x - 3 : xAncoraOrdem + 28, xAncoraOrdem + 18);

        const xMinNome = xMaxOrdem + 1;
        const xMaxNome = colunasDatas.length > 0 ? Math.max(xMinNome + 50, colunasDatas[0].x - 6) : Math.round(w * 0.75);

        const yHeaderTabela = headerOrd ? headerOrd.y : headerCh ? headerCh.y : headerEst ? headerEst.y : Math.round(h * 0.8);

        const yLimiteSuperior = yHeaderTabela - 4;

        const legendaItem = itensPag.find((i) => /^legenda/i.test(i.str));
        const yLimiteRodape = legendaItem ? legendaItem.y + 4 : Math.round(h * 0.04);

        interface AncoraLinha {
            item: TextItemPos;
            ordem: number;
            nomeInline: string;
        }

        const ancorasOrdem: AncoraLinha[] = [];
        for (const item of itensPag) {
            if (item.x >= xMinOrdem && item.x <= xMaxOrdem && item.y < yLimiteSuperior && item.y > yLimiteRodape) {
                const matchOrdem = item.str.match(/^(\d{1,3})(?:\s+(.*))?$/);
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

        let descartadosPorNome = 0;
        const toleranciaColunaX = Math.max(24, Math.round(w * 0.045));

        for (let idx = 0; idx < ancorasOrdem.length; idx++) {
            const ancoraAtual = ancorasOrdem[idx];
            const yTopo = ancoraAtual.item.y + 14;
            const yBase = idx + 1 < ancorasOrdem.length ? Math.max(ancorasOrdem[idx + 1].item.y + 14, yLimiteRodape) : yLimiteRodape;

            const itensLinha = itensPag.filter((i) => i.y <= yTopo && i.y > yBase);

            const partesExtrasNome = itensLinha
                .filter((i) => i.x >= xMinNome && i.x <= xMaxNome && !i.str.startsWith("Legenda") && !i.str.startsWith("Frequência Diária") && !/^\d{1,2}$/.test(i.str) && !MESES_MAP[normalizarTexto(i.str).toUpperCase()])
                .sort((a, b) => b.y - a.y || a.x - b.x)
                .map((i) => i.str);

            const todasPartes = [...(ancoraAtual.nomeInline ? [ancoraAtual.nomeInline] : []), ...partesExtrasNome];

            const nomeCompleto = todasPartes.join(" ").replace(/\s+/g, " ").trim();
            if (!nomeCompleto || nomeCompleto.length < 3) {
                descartadosPorNome++;
                continue;
            }

            const presencasPorData: Record<string, StatusFrequencia> = {};
            for (const col of colunasDatas) {
                presencasPorData[col.data] = extrairStatusNaColuna(itensLinha, col.x, ancoraAtual.item.y, toleranciaColunaX);
            }

            alunosMap.set(ancoraAtual.ordem, {
                ordem: ancoraAtual.ordem,
                nome: nomeCompleto,
                presencasPorData,
            });
        }

        if (alunosMap.size === 0) {
            const amostraEsquerda = itensPag
                .filter((i) => i.x < w * 0.35 && i.y < yLimiteSuperior && i.y > yLimiteRodape)
                .slice(0, 6)
                .map((i) => `"${i.str}"(x:${i.x},y:${i.y})`)
                .join(", ");
            diagnosticoPaginas.push(`p${p}[${itensPag[0].orientacao} ${w}x${h}, ancoraOrdX:${xAncoraOrdem}, ySup:${yLimiteSuperior}, xNome:${xMinNome}..${xMaxNome}, achados:${ancorasOrdem.length}, semNome:${descartadosPorNome}]: ${amostraEsquerda || "sem itens"}`);
        }
    }

    const alunosExtraidos = Array.from(alunosMap.values()).sort((a, b) => a.ordem - b.ordem);
    if (alunosExtraidos.length === 0) {
        const detalhe = diagnosticoPaginas.length > 0 ? ` | Detalhes: ${diagnosticoPaginas.join(" ; ")}` : "";
        return {
            valido: false,
            motivo: `Nenhum estudante foi extraído da grade do PDF (layout fora do padrão de chamada)${detalhe}.`,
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
