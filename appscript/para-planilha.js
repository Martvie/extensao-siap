// ============================================================================
// 1. LEITURA PÚBLICA PARA A EXTENSÃO DO CHROME (GET - SOMENTE LEITURA)
// ============================================================================
function doGet(e) {
    try {
        const params = e && e.parameter ? e.parameter : {};
        const action = String(params.action || "")
            .toLowerCase()
            .trim();
        const ss = SpreadsheetApp.getActiveSpreadsheet();

        // ROTA 1: Resumo geral de todas as turmas e dias sincronizados na planilha
        if (action === "resumo") {
            const abasIgnoradas = ["Página1", "Pagina1", "Sheet1", "Config", "Resumo"];
            const turmas = [];

            ss.getSheets().forEach(function (sheet) {
                const nomeAba = sheet.getName();
                if (abasIgnoradas.indexOf(nomeAba) !== -1) return;

                const dias = extrairDiasDaAba_(sheet);
                const totalAlunos = Math.max(0, sheet.getLastRow() - 1);

                // Ignora abas completamente vazias
                if (dias.length === 0 && totalAlunos === 0) return;

                turmas.push({
                    turma: nomeAba,
                    totalAlunos: totalAlunos,
                    dias: dias,
                });
            });

            return respostaJSON({ ok: true, turmas: turmas });
        }

        // ROTA 2: Lista de datas disponíveis para uma turma específica
        if (action === "dias") {
            const turmaParam = String(params.turma || "").trim();
            if (!turmaParam) {
                return respostaJSON({ ok: false, erro: "Parâmetro 'turma' ausente.", dias: [] });
            }

            const sheet = encontrarAbaTurmaExistente_(ss, turmaParam);
            if (!sheet) {
                return respostaJSON({ ok: true, turmaEncontrada: null, dias: [] });
            }

            return respostaJSON({
                ok: true,
                turmaEncontrada: sheet.getName(),
                dias: extrairDiasDaAba_(sheet),
            });
        }

        // ROTA 3: Lote de presenças/faltas de uma turma em uma data específica
        if (action === "lote") {
            const turmaParam = String(params.turma || "").trim();
            const dataParam = String(params.data || "").trim();

            if (!turmaParam || !dataParam) {
                return respostaJSON({ ok: false, erro: "Parâmetros 'turma' e 'data' são obrigatórios." });
            }

            const sheet = encontrarAbaTurmaExistente_(ss, turmaParam);
            if (!sheet) {
                return respostaJSON({
                    ok: false,
                    erro: "Aba não encontrada na planilha para a turma: " + turmaParam,
                });
            }

            const lastCol = sheet.getLastColumn();
            const lastRow = sheet.getLastRow();
            if (lastCol < 3 || lastRow < 2) {
                return respostaJSON({
                    turmaId: sheet.getName(),
                    data: dataParam,
                    alunos: [],
                });
            }

            const cabecalho = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
            let colIndex0Based = -1;

            for (let c = 2; c < cabecalho.length; c++) {
                const valorCelula = formatarDataCabecalho_(cabecalho[c]);
                if (valorCelula === dataParam) {
                    colIndex0Based = c;
                    break;
                }
            }

            if (colIndex0Based === -1) {
                return respostaJSON({
                    turmaId: sheet.getName(),
                    data: dataParam,
                    alunos: [],
                });
            }

            const dados = sheet.getRange(2, 1, lastRow - 1, colIndex0Based + 1).getValues();
            const alunos = [];

            for (let r = 0; r < dados.length; r++) {
                const ordem = Number(dados[r][0]) || r + 1;
                const nome = String(dados[r][1] || "").trim();
                const marca = String(dados[r][colIndex0Based] || "")
                    .trim()
                    .toUpperCase();

                if (!nome) continue;

                alunos.push({
                    ordem: ordem,
                    nome: nome,
                    status: marca === "F" ? "FALTA" : "PRESENTE",
                });
            }

            return respostaJSON({
                turmaId: sheet.getName(),
                data: dataParam,
                alunos: alunos,
            });
        }

        return respostaJSON({
            ok: false,
            erro: "Ação inválida no GET. Use action=resumo, action=dias ou action=lote.",
        });
    } catch (err) {
        return respostaJSON({ ok: false, erro: err.message });
    }
}

// ============================================================================
// 2. GRAVAÇÃO PROTEGIDA VIA SCRIPT LOCAL DE PDFs (POST + SYNC_TOKEN)
// ============================================================================
function doPost(e) {
    try {
        const payload = JSON.parse(e.postData.contents || "{}");

        // Validação de segurança: exige SYNC_TOKEN configurado nas Propriedades do Script
        const tokenConfigurado = String(PropertiesService.getScriptProperties().getProperty("SYNC_TOKEN") || "").trim();
        const tokenRecebido = String(payload.token || (e.parameter && e.parameter.token) || "").trim();

        if (!tokenConfigurado) {
            return respostaJSON({
                ok: false,
                erro: "SYNC_TOKEN não configurado nas Propriedades do Script no Apps Script.",
            });
        }

        if (!tokenRecebido || tokenRecebido !== tokenConfigurado) {
            return respostaJSON({
                ok: false,
                erro: "Acesso negado: SYNC_TOKEN inválido ou ausente.",
            });
        }

        const turmaIdentificada = String(payload.turmaIdentificada || "").trim();
        const datas = payload.datas || []; // Array de strings "DD/MM/AAAA"
        const alunos = payload.alunos || []; // Array de { ordem, nome, presencasPorData }

        if (!turmaIdentificada) {
            return respostaJSON({ ok: false, erro: "turmaIdentificada ausente no payload." });
        }

        const ss = SpreadsheetApp.getActiveSpreadsheet();
        const sheet = garantirAbaTurma_(ss, turmaIdentificada);
        const nomeAba = sheet.getName();

        const logs = [];

        for (let d = 0; d < datas.length; d++) {
            const dataAlvo = String(datas[d]).trim();
            const resultadoDia = sincronizarDiaNaAba_(sheet, nomeAba, dataAlvo, alunos);
            logs.push(resultadoDia);
        }

        return respostaJSON({
            ok: true,
            abaUtilizada: nomeAba,
            resultados: logs,
        });
    } catch (err) {
        return respostaJSON({ ok: false, erro: err.message });
    }
}

function respostaJSON(obj) {
    return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// ============================================================================
// 3. AUXILIARES DE LEITURA DE DATAS E BUSCA DE ABAS
// ============================================================================
function formatarDataCabecalho_(valor) {
    if (valor instanceof Date) {
        return Utilities.formatDate(valor, Session.getScriptTimeZone(), "dd/MM/yyyy");
    }
    return String(valor || "").trim();
}

function extrairDiasDaAba_(sheet) {
    const ultimaCol = sheet.getLastColumn();
    const dias = [];
    if (ultimaCol >= 3) {
        const cabecalhos = sheet.getRange(1, 3, 1, ultimaCol - 2).getValues()[0];
        for (let c = 0; c < cabecalhos.length; c++) {
            const val = formatarDataCabecalho_(cabecalhos[c]);
            if (/^\d{2}\/\d{2}\/\d{4}$/.test(val)) {
                dias.push(val);
            }
        }
    }
    return dias;
}

function encontrarAbaTurmaExistente_(ss, turmaAlvo) {
    const abas = ss.getSheets();
    const alvoNorm = normalizarNomeTurma_(turmaAlvo);

    // 1. Equivalência canônica exata
    for (let i = 0; i < abas.length; i++) {
        if (normalizarNomeTurma_(abas[i].getName()) === alvoNorm) {
            return abas[i];
        }
    }

    // 2. Similaridade >= 85%
    let melhorAba = null;
    let melhorScore = 0;

    for (let i = 0; i < abas.length; i++) {
        const score = calcularSimilaridade_(alvoNorm, normalizarNomeTurma_(abas[i].getName()));
        if (score > melhorScore) {
            melhorScore = score;
            melhorAba = abas[i];
        }
    }

    return melhorAba && melhorScore >= 0.85 ? melhorAba : null;
}

// ============================================================================
// 4. NORMALIZAÇÃO E MATCHING INTELIGENTE DE ABAS E NOMES
// ============================================================================
function normalizarBasico_(texto) {
    return String(texto || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toUpperCase()
        .replace(/[^A-Z0-9\s]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

function normalizarNomeTurma_(nome) {
    let s = String(nome || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toUpperCase()
        .replace(/[ªº°\-_.]/g, " ")
        .replace(/\b(TURMA|SALA|SERIE|ENSINO|MEDIO|TECNICO|INTEGRADO|EM)\b/g, " ");

    s = s
        .replace(/\bAGRONEGOCIO\b/g, "AGRO")
        .replace(/\bMARKETING\b/g, "MKT")
        .replace(/\bADMINISTRACAO\b/g, "ADM")
        .replace(/\bINFORMATICA\b/g, "INFO")
        .replace(/\s+/g, "");

    return s;
}

function calcularSimilaridade_(a, b) {
    if (a === b) return 1;
    if (!a.length || !b.length) return 0;

    const matriz = [];
    for (let i = 0; i <= a.length; i++) {
        matriz[i] = [i];
    }
    for (let j = 0; j <= b.length; j++) {
        matriz[0][j] = j;
    }

    for (let i = 1; i <= a.length; i++) {
        for (let j = 1; j <= b.length; j++) {
            const custo = a[i - 1] === b[j - 1] ? 0 : 1;
            matriz[i][j] = Math.min(matriz[i - 1][j] + 1, matriz[i][j - 1] + 1, matriz[i - 1][j - 1] + custo);
        }
    }
    const maxLen = Math.max(a.length, b.length);
    return (maxLen - matriz[a.length][b.length]) / maxLen;
}

function garantirAbaTurma_(ss, turmaAlvo) {
    const existente = encontrarAbaTurmaExistente_(ss, turmaAlvo);
    if (existente) return existente;

    const nomeNovaAba = turmaAlvo.toUpperCase().trim();
    const novaSheet = ss.insertSheet(nomeNovaAba);
    novaSheet.getRange(1, 1, 1, 2).setValues([["Ord. Ch.", "Estudante"]]);
    novaSheet.getRange(1, 1, 1, 2).setFontWeight("bold");
    return novaSheet;
}

// ============================================================================
// 5. ORDENAÇÃO CRONOLÓGICA DE COLUNAS E SINCRONIZAÇÃO DE PRESENÇAS
// ============================================================================
function dataParaNumeroComparavel_(dataStr) {
    const match = String(dataStr || "")
        .trim()
        .match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!match) return Number.MAX_SAFE_INTEGER;
    return Number(match[3] + match[2] + match[1]);
}

function garantirColunaDataOrdenada_(sheet, dataAlvo) {
    const lastCol = Math.max(sheet.getLastColumn(), 2);
    const cabecalho = sheet.getRange(1, 1, 1, lastCol).getValues()[0];

    if (!cabecalho[0]) sheet.getRange(1, 1).setValue("Ord. Ch.");
    if (!cabecalho[1]) sheet.getRange(1, 2).setValue("Estudante");

    for (let c = 2; c < cabecalho.length; c++) {
        const valorCelula = formatarDataCabecalho_(cabecalho[c]);
        if (valorCelula === dataAlvo) {
            return c + 1; // 1-based
        }
    }

    const numAlvo = dataParaNumeroComparavel_(dataAlvo);
    let colInsercao1Based = cabecalho.length + 1;

    for (let c = 2; c < cabecalho.length; c++) {
        const textoCol = formatarDataCabecalho_(cabecalho[c]);

        if (!textoCol) {
            colInsercao1Based = c + 1;
            break;
        }

        const numColAtual = dataParaNumeroComparavel_(textoCol);
        if (numAlvo < numColAtual) {
            colInsercao1Based = c + 1;
            break;
        }
    }

    if (colInsercao1Based <= cabecalho.length) {
        sheet.insertColumnBefore(colInsercao1Based);
    }

    const celulaHeader = sheet.getRange(1, colInsercao1Based);
    celulaHeader.setNumberFormat("@");
    celulaHeader.setValue(dataAlvo);
    celulaHeader.setFontWeight("bold");

    return colInsercao1Based;
}

function sincronizarDiaNaAba_(sheet, nomeAba, dataAlvo, alunosPDF) {
    const colIndex1Based = garantirColunaDataOrdenada_(sheet, dataAlvo);
    const lastRow = sheet.getLastRow();

    const linhasAlunos = lastRow >= 2 ? sheet.getRange(2, 1, lastRow - 1, 2).getValues() : [];

    const mapaLinhaPorNome = {};
    for (let i = 0; i < linhasAlunos.length; i++) {
        const nomePlanilha = String(linhasAlunos[i][1] || "").trim();
        if (nomePlanilha) {
            mapaLinhaPorNome[normalizarBasico_(nomePlanilha)] = i;
        }
    }

    const novosAlunos = [];
    for (let i = 0; i < alunosPDF.length; i++) {
        const aluno = alunosPDF[i];
        const nomeNorm = normalizarBasico_(aluno.nome);
        if (mapaLinhaPorNome[nomeNorm] === undefined) {
            const novoIdx = linhasAlunos.length + novosAlunos.length;
            mapaLinhaPorNome[nomeNorm] = novoIdx;
            novosAlunos.push([aluno.ordem, aluno.nome]);
        }
    }

    if (novosAlunos.length > 0) {
        const linhaInicial = linhasAlunos.length + 2;
        sheet.getRange(linhaInicial, 1, novosAlunos.length, 2).setValues(novosAlunos);
    }

    const totalLinhas = linhasAlunos.length + novosAlunos.length;
    if (totalLinhas === 0) {
        return { data: dataAlvo, preenchidos: 0, divergencias: [] };
    }

    const rangeColuna = sheet.getRange(2, colIndex1Based, totalLinhas, 1);
    const valoresAtuais = rangeColuna.getValues();

    let preenchidos = 0;
    const divergencias = [];

    for (let i = 0; i < alunosPDF.length; i++) {
        const aluno = alunosPDF[i];
        const idxLinha = mapaLinhaPorNome[normalizarBasico_(aluno.nome)];
        if (idxLinha === undefined) continue;

        const statusPDF = String(aluno.presencasPorData[dataAlvo] || "").trim();
        const statusPlanilha = String(valoresAtuais[idxLinha][0] || "").trim();

        if (!statusPlanilha) {
            valoresAtuais[idxLinha][0] = statusPDF;
            preenchidos++;
        } else if (statusPlanilha !== statusPDF) {
            divergencias.push(nomeAba + " (" + dataAlvo + ") - " + aluno.nome + ': Planilha="' + statusPlanilha + '" vs PDF="' + statusPDF + '"');
        }
    }

    rangeColuna.setValues(valoresAtuais);

    return {
        data: dataAlvo,
        preenchidos: preenchidos,
        divergencias: divergencias,
    };
}
