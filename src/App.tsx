import { Calendar, CheckCircle2, ClipboardList, Database, FlaskConical, GraduationCap, Play, RefreshCw, Settings, ShieldAlert, Sparkles } from "lucide-react";
import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import { SheetsService } from "./sheets-service";
import { ContextoPaginaSIAP, LoteFrequenciaDia, normalizarTurma, TurmaPlanilhaResumo, validarDataNaoFutura } from "./types";

const estilos = `
  :root { font-family: Inter, system-ui, sans-serif; font-size: 14px; color: #1e293b; background: #f8fafc; }
  body { margin: 0; padding: 0; min-width: 390px; }
  .container { padding: 12px; display: flex; flex-direction: column; gap: 10px; }
  .header { display: flex; justify-content: space-between; align-items: center; background: #0f172a; color: #fff; padding: 12px; border-radius: 8px; }
  .header h1 { font-size: 15px; margin: 0 0 2px 0; }
  .badge { font-size: 11px; color: #4ade80; }
  .badge-sim { font-size: 11px; color: #c084fc; font-weight: 600; }
  .badge-warn { font-size: 11px; color: #fbbf24; }
  .actions { display: flex; gap: 6px; }
  .btn-icon { background: #1e293b; border: 1px solid #334155; color: #e2e8f0; padding: 6px; border-radius: 6px; cursor: pointer; display: flex; }
  .btn-icon:hover { background: #334155; }
  .tabs { display: grid; grid-template-columns: repeat(4, 1fr); gap: 3px; background: #e2e8f0; padding: 4px; border-radius: 8px; }
  .tab { border: none; background: transparent; padding: 7px 3px; border-radius: 6px; font-size: 11px; font-weight: 600; color: #475569; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 4px; white-space: nowrap; }
  .tab.active { background: #fff; color: #0f172a; box-shadow: 0 1px 2px rgba(0,0,0,0.08); }
  .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; box-shadow: 0 1px 2px rgba(0,0,0,0.04); }
  .card-title { font-size: 12px; font-weight: 700; color: #334155; margin: 0 0 8px 0; display: flex; align-items: center; justify-content: space-between; gap: 6px; }
  .row { display: flex; justify-content: space-between; align-items: center; padding: 4px 0; font-size: 13px; }
  .alert { display: flex; gap: 10px; background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; padding: 10px; border-radius: 8px; font-size: 12px; }
  .alert p { margin: 2px 0 0 0; }
  .sim-banner { display: flex; justify-content: space-between; align-items: center; background: #f3e8ff; border: 1px solid #d8b4fe; color: #6b21a8; padding: 8px 10px; border-radius: 8px; font-size: 12px; }
  .controls { display: flex; flex-direction: column; gap: 10px; }
  .label { display: flex; align-items: center; gap: 6px; font-weight: 600; font-size: 12px; }
  select, input[type="url"], input[type="number"] { padding: 7px; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 13px; width: 100%; box-sizing: border-box; }
  .switch { display: flex; align-items: center; gap: 8px; font-size: 13px; cursor: pointer; }
  .hint-auto { font-size: 11px; color: #0369a1; background: #e0f2fe; padding: 6px 8px; border-radius: 6px; }
  .btn-primary { margin-top: 4px; background: #2563eb; color: #fff; border: none; padding: 10px; border-radius: 6px; font-weight: 600; cursor: pointer; display: flex; justify-content: center; align-items: center; gap: 8px; }
  .btn-primary:hover:not(:disabled) { background: #1d4ed8; }
  .btn-primary:disabled { background: #94a3b8; cursor: not-allowed; }
  .btn-sec { margin-top: 8px; background: #0f172a; color: #fff; border: none; padding: 8px; border-radius: 6px; cursor: pointer; width: 100%; font-weight: 600; }
  .btn-outline { background: #f1f5f9; color: #0f172a; border: 1px solid #cbd5e1; padding: 5px 8px; border-radius: 6px; font-size: 11px; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; }
  .btn-outline:hover { background: #e2e8f0; }
  .btn-sim { background: #7e22ce; color: #fff; border: none; padding: 5px 9px; border-radius: 6px; font-size: 11px; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; }
  .btn-sim:hover { background: #6b21a8; }
  .turma-item { border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 10px; margin-bottom: 8px; display: flex; flex-direction: column; gap: 6px; }
  .turma-item.ativa { border-color: #2563eb; background: #eff6ff; }
  .turma-header { display: flex; justify-content: space-between; align-items: center; }
  .pill-ok { background: #dcfce7; color: #166534; font-size: 10px; font-weight: 700; padding: 2px 6px; border-radius: 99px; }
  .pill-miss { background: #f1f5f9; color: #64748b; font-size: 10px; font-weight: 600; padding: 2px 6px; border-radius: 99px; }
  .dias-grid { display: flex; flex-wrap: wrap; gap: 4px; }
  .dia-chip { background: #e0e7ff; color: #1e40af; border: 1px solid #c7d2fe; font-size: 11px; font-weight: 600; padding: 3px 7px; border-radius: 5px; cursor: pointer; }
  .dia-chip:hover { background: #2563eb; color: #fff; }
  .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 10px; }
  .preview-stats { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; font-size: 11px; }
  .stat-p { background: #dcfce7; color: #166534; padding: 2px 8px; border-radius: 99px; font-weight: 700; }
  .stat-f { background: #fee2e2; color: #991b1b; padding: 2px 8px; border-radius: 99px; font-weight: 700; }
  .chamada-list { max-height: 220px; overflow-y: auto; border: 1px solid #e2e8f0; border-radius: 6px; }
  .chamada-row { display: flex; justify-content: space-between; align-items: center; padding: 5px 8px; font-size: 11px; border-bottom: 1px solid #f1f5f9; }
  .chamada-row:last-child { border-bottom: none; }
  .chamada-row.falta { background: #fef2f2; }
  .status-p { color: #16a34a; font-weight: 700; }
  .status-f { color: #dc2626; font-weight: 700; background: #fee2e2; padding: 1px 6px; border-radius: 4px; }
  .log-box { background: #0f172a; color: #e2e8f0; }
  .log-head { display: flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; color: #94a3b8; margin-bottom: 8px; }
  .log-list { max-height: 120px; overflow-y: auto; display: flex; flex-direction: column; gap: 4px; font-family: monospace; font-size: 11px; }
  .log-item { border-bottom: 1px solid #1e293b; padding-bottom: 3px; }
`;

type AbaAtiva = "LANCAR" | "TURMAS_SIAP" | "PLANILHA" | "PRESENCAS";

function App() {
    const [aba, setAba] = useState<AbaAtiva>("LANCAR");
    const [contexto, setContexto] = useState<ContextoPaginaSIAP | null>(null);
    const [diasDisponiveis, setDiasDisponiveis] = useState<string[]>([]);
    const [resumoPlanilha, setResumoPlanilha] = useState<TurmaPlanilhaResumo[]>([]);
    const [dataAlvo, setDataAlvo] = useState("");
    const [autoSave, setAutoSave] = useState(false);
    const [modoSequencial, setModoSequencial] = useState(false);
    const [delaySegundos, setDelaySegundos] = useState(3);
    const [executando, setExecutando] = useState(false);
    const [carregandoPlanilha, setCarregandoPlanilha] = useState(false);
    const [logs, setLogs] = useState<string[]>([]);
    const [apiUrl, setApiUrl] = useState("");
    const [mostrarConfig, setMostrarConfig] = useState(false);
    const [modoSimulado, setModoSimulado] = useState(false);

    const [turmaPresencaSel, setTurmaPresencaSel] = useState("");
    const [diaPresencaSel, setDiaPresencaSel] = useState("");
    const [loteVisualizado, setLoteVisualizado] = useState<LoteFrequenciaDia | null>(null);
    const [carregandoLote, setCarregandoLote] = useState(false);

    const urlBuildPadrao = SheetsService.getUrlPadraoBuild();

    const addLog = (msg: string) => {
        const hora = new Date().toLocaleTimeString("pt-BR");
        setLogs((prev) => [`[${hora}] ${msg}`, ...prev]);
    };

    async function enviarAbaAtiva<T>(acao: string, payload?: any): Promise<T> {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tab?.id) throw new Error("Nenhuma aba ativa encontrada.");
        const res = await chrome.tabs.sendMessage(tab.id, { acao, payload });
        if (!res?.ok) throw new Error(res?.erro || "Erro ao comunicar com o SIAP.");
        return res.dados;
    }

    // Aguarda a página do SIAP estabilizar após um postback (troca de data ou salvamento)
    async function aguardarSIAPEstabilizar(diaEsperado?: string): Promise<void> {
        await new Promise((r) => setTimeout(r, 700));
        for (let tentativa = 0; tentativa < 50; tentativa++) {
            try {
                const ctxAtual = await enviarAbaAtiva<ContextoPaginaSIAP>("LER_CONTEXTO_SIAP");
                const dataOk = !diaEsperado || ctxAtual.dataSelecionada === diaEsperado;
                if (dataOk && ctxAtual.colunaFrequenciaPronta && ctxAtual.alunosNaTela.length > 0) {
                    setContexto(ctxAtual);
                    await new Promise((r) => setTimeout(r, 250));
                    return;
                }
            } catch {
                // Durante postback/reload do ASP.NET, o script está recarregando — aguarda
            }
            await new Promise((r) => setTimeout(r, 500));
        }
        throw new Error(diaEsperado ? `Tempo esgotado aguardando SIAP carregar ${diaEsperado}.` : "Tempo esgotado aguardando SIAP concluir o salvamento.");
    }

    async function selecionarEAguardarDataNoSIAP(dia: string): Promise<void> {
        const resp = await enviarAbaAtiva<{ jaEstavaNaData: boolean; clicou: boolean }>("SELECIONAR_DATA_SIAP", { data: dia });
        if (resp.jaEstavaNaData) return;

        addLog(`Aguardando SIAP carregar a data ${dia}...`);
        await aguardarSIAPEstabilizar(dia);
    }

    async function salvarEAguardarNoSIAP(dia: string): Promise<void> {
        addLog(`Salvando ${dia} no SIAP...`);
        await enviarAbaAtiva("SALVAR_DIA_SIAP");
        await aguardarSIAPEstabilizar();
        addLog(`${dia} salvo no SIAP!`);
    }

    const carregarChamada = async (turma: string, dia: string, forcarRefresh = false) => {
        if (!turma || !dia) return;
        setTurmaPresencaSel(turma);
        setDiaPresencaSel(dia);
        setCarregandoLote(true);
        try {
            const res = await chrome.runtime.sendMessage({
                acao: "BUSCAR_LOTE_DIA",
                payload: {
                    turmaId: turma,
                    data: dia,
                    forcarRefresh,
                    alunosFallbackSIAP: contexto?.alunosNaTela,
                },
            });
            if (res?.ok) {
                setLoteVisualizado(res.dados as LoteFrequenciaDia);
            } else if (res?.erro) {
                addLog(`Presenças (${turma} - ${dia}): ${res.erro}`);
            }
        } catch (err: any) {
            addLog(`Erro ao carregar chamada: ${err.message}`);
        } finally {
            setCarregandoLote(false);
        }
    };

    const carregarResumoPlanilha = async (forcarRefresh = false) => {
        setCarregandoPlanilha(true);
        try {
            const res = await chrome.runtime.sendMessage({
                acao: "BUSCAR_RESUMO_PLANILHA",
                payload: { forcarRefresh },
            });
            if (res?.ok) {
                const lista = res.dados as TurmaPlanilhaResumo[];
                setResumoPlanilha(lista);
                if (lista.length > 0 && lista[0].dias.length > 0) {
                    const tInicial = lista[0].turma;
                    const dInicial = lista[0].dias[lista[0].dias.length - 1];
                    if (!turmaPresencaSel || forcarRefresh) {
                        carregarChamada(tInicial, dInicial, forcarRefresh);
                    }
                }
            } else if (res?.erro) {
                addLog(`Planilha: ${res.erro}`);
            }
        } catch (err: any) {
            addLog(`Erro resumo planilha: ${err.message}`);
        } finally {
            setCarregandoPlanilha(false);
        }
    };

    const buscarDiasDaTurma = async (turmaId: string, forcarRefresh = false, isSim = modoSimulado) => {
        if (!isSim && (!turmaId || turmaId === "Não identificada")) {
            setDiasDisponiveis([]);
            return;
        }
        const alvo = isSim && (!turmaId || turmaId === "Não identificada") ? "1A AGRO (Simulado)" : turmaId;
        const resDias = await chrome.runtime.sendMessage({
            acao: "BUSCAR_DIAS_DISPONIVEIS",
            payload: { turmaId: alvo, forcarRefresh },
        });

        if (resDias?.ok) {
            const validos = (resDias.dados as string[]).filter(validarDataNaoFutura);
            setDiasDisponiveis(validos);
            if (validos.length > 0) {
                setDataAlvo(validos[validos.length - 1]);
            }
            addLog(`Busca "${alvo}": ${validos.length} dia(s) disponível(is).`);
        }
    };

    const sincronizarTudo = async (forcarRefresh = false) => {
        const simAtivo = await SheetsService.isModoSimulado();
        setModoSimulado(simAtivo);
        await carregarResumoPlanilha(forcarRefresh);

        let turmaDetectada = "";
        try {
            const ctx = await enviarAbaAtiva<ContextoPaginaSIAP>("LER_CONTEXTO_SIAP");
            setContexto(ctx);
            if (ctx.dataSelecionada) setDataAlvo(ctx.dataSelecionada);
            turmaDetectada = ctx.turma;
            addLog(`SIAP detectado: ${ctx.turma} (${ctx.alunosNaTela.length} ativos na tela).`);
        } catch (err: any) {
            addLog(`SIAP: ${err.message}`);
        }

        await buscarDiasDaTurma(turmaDetectada, forcarRefresh, simAtivo);
    };

    useEffect(() => {
        SheetsService.getApiUrl().then((url) => setApiUrl(url));
        sincronizarTudo(false);
    }, []);

    const alternarModoSequencial = (marcado: boolean) => {
        setModoSequencial(marcado);
        if (marcado) {
            // No modo sequencial, salvar cada dia é obrigatório para não perder ao trocar de data
            setAutoSave(true);
        }
    };

    const alternarModoSimulado = async () => {
        const novoEstado = !modoSimulado;
        await SheetsService.setModoSimulado(novoEstado);
        await chrome.runtime.sendMessage({ acao: "LIMPAR_CACHE_PLANILHA" });
        setModoSimulado(novoEstado);
        setTurmaPresencaSel("");
        setDiaPresencaSel("");
        setLoteVisualizado(null);
        addLog(novoEstado ? "🧪 Modo Simulação ATIVADO." : "🌐 Modo Real ATIVADO.");
        await sincronizarTudo(true);
    };

    const salvarConfig = async () => {
        await chrome.storage.local.set({ sheets_api_url: apiUrl.trim() });
        await chrome.runtime.sendMessage({ acao: "LIMPAR_CACHE_PLANILHA" });
        setMostrarConfig(false);
        addLog("Conexão com Google Sheets atualizada.");
        sincronizarTudo(true);
    };

    const restaurarUrlBuild = async () => {
        await chrome.storage.local.remove("sheets_api_url");
        await chrome.runtime.sendMessage({ acao: "LIMPAR_CACHE_PLANILHA" });
        setApiUrl(urlBuildPadrao);
        addLog("Conexão padrão do .env restaurada.");
        sincronizarTudo(true);
    };

    const trocarTurmaNoSIAP = async (turmaId: string) => {
        try {
            await enviarAbaAtiva("SELECIONAR_TURMA_SIAP", { turmaId });
            addLog(`Selecionando turma "${turmaId}" no SIAP...`);
            setAba("LANCAR");
        } catch (err: any) {
            addLog(`Aviso: ${err.message}`);
        }
    };

    const abrirNaAbaPresencas = (turma: string, dia: string) => {
        setAba("PRESENCAS");
        carregarChamada(turma, dia, false);
    };

    const aplicarDiaNoLancamento = (turmaPlanilha: string, dia: string) => {
        setDataAlvo(dia);
        if (!diasDisponiveis.includes(dia)) {
            setDiasDisponiveis((prev) => [...prev, dia]);
        }
        setModoSequencial(false);
        setAba("LANCAR");
        addLog(`Dia ${dia} (${turmaPlanilha}) pronto para lançamento.`);
    };

    const executar = async () => {
        if (!contexto && !modoSimulado) {
            addLog("ERRO: Abra a tela de chamada do SIAP antes de preencher.");
            return;
        }
        if (contexto?.dataFuturaBloqueada || !validarDataNaoFutura(dataAlvo)) {
            addLog("BLOQUEADO: Data futura não permitida pelo SIAP.");
            return;
        }

        setExecutando(true);
        const fila = modoSequencial ? diasDisponiveis : [dataAlvo];
        const deveSalvarCadaDia = modoSequencial || autoSave;
        const turmaAlvo = contexto?.turma || turmaPresencaSel || "1A AGRO (Simulado)";

        try {
            for (let i = 0; i < fila.length; i++) {
                const dia = fila[i];
                addLog(`Processando ${dia} (${i + 1}/${fila.length})...`);

                // 1. Busca o lote da planilha/cache
                const resLote = await chrome.runtime.sendMessage({
                    acao: "BUSCAR_LOTE_DIA",
                    payload: {
                        turmaId: turmaAlvo,
                        data: dia,
                        alunosFallbackSIAP: contexto?.alunosNaTela,
                    },
                });
                if (!resLote?.ok) throw new Error(resLote?.erro || `Erro no lote de ${dia}`);

                // 2. Seleciona a data no calendário do SIAP e aguarda carregar
                await selecionarEAguardarDataNoSIAP(dia);

                // 3. Marca presenças e faltas na tela
                const lote: LoteFrequenciaDia = resLote.dados;
                const res = await enviarAbaAtiva<{ preenchidos: number; naoEncontrados: string[] }>("PREENCHER_DIA_SIAP", {
                    alunos: lote.alunos,
                    data: dia,
                });

                addLog(`${dia}: ${res.preenchidos} aluno(s) conferido(s) por nome.`);
                if (res.naoEncontrados.length > 0) {
                    addLog(`Ignorados/Não ativos no SIAP: ${res.naoEncontrados.join(", ")}`);
                }

                // 4. Salva antes de ir para o próximo dia (obrigatório no modo sequencial)
                if (deveSalvarCadaDia) {
                    await salvarEAguardarNoSIAP(dia);
                }

                if (i < fila.length - 1) {
                    addLog(`Aguardando ${delaySegundos}s...`);
                    await new Promise((r) => setTimeout(r, delaySegundos * 1000));
                }
            }
            addLog(deveSalvarCadaDia ? "Concluído e todos os dias salvos!" : "Preenchido! Confira e clique em Salvar.");
        } catch (err: any) {
            addLog(`ERRO: ${err.message}`);
        } finally {
            setExecutando(false);
        }
    };

    const bloqueado = contexto?.dataFuturaBloqueada || (dataAlvo && !validarDataNaoFutura(dataAlvo));
    const conectada = Boolean(apiUrl);
    const turmaObjAtual = resumoPlanilha.find((t) => t.turma === turmaPresencaSel);
    const diasDaTurmaSel = turmaObjAtual?.dias || [];
    const totalPresentes = loteVisualizado?.alunos.filter((a) => a.status === "PRESENTE").length ?? 0;
    const totalFaltas = loteVisualizado?.alunos.filter((a) => a.status === "FALTA").length ?? 0;

    return (
        <div className="container">
            <style>{estilos}</style>

            <header className="header">
                <div>
                    <h1>SIAP Frequência</h1>
                    {modoSimulado ? <span className="badge-sim">● Modo Simulação Ativo</span> : conectada ? <span className="badge">● Planilha Conectada {urlBuildPadrao ? "(Build .env)" : ""}</span> : <span className="badge-warn">● Configure a URL da Planilha</span>}
                </div>
                <div className="actions">
                    <button className="btn-icon" title={modoSimulado ? "Desativar Simulação" : "Ativar Modo Simulação"} onClick={alternarModoSimulado}>
                        <FlaskConical size={16} color={modoSimulado ? "#c084fc" : "#e2e8f0"} />
                    </button>
                    <button className="btn-icon" title="Sincronizar Planilha e SIAP" onClick={() => sincronizarTudo(true)}>
                        <RefreshCw size={16} />
                    </button>
                    <button className="btn-icon" title="Conexão Google Sheets" onClick={() => setMostrarConfig(!mostrarConfig)}>
                        <Settings size={16} />
                    </button>
                </div>
            </header>

            {modoSimulado && (
                <div className="sim-banner">
                    <span>
                        <strong>Simulador ativo:</strong> dados fictícios para teste.
                    </span>
                    <button className="btn-outline" onClick={alternarModoSimulado}>
                        Usar Real
                    </button>
                </div>
            )}

            {mostrarConfig && (
                <div className="card">
                    <label className="label">URL Web App (Google Apps Script /exec):</label>
                    <input type="url" placeholder="https://script.google.com/macros/s/.../exec" value={apiUrl} onChange={(e) => setApiUrl(e.target.value)} style={{ marginTop: 6 }} />
                    <button className="btn-sec" onClick={salvarConfig}>
                        Salvar Conexão
                    </button>
                    {urlBuildPadrao && apiUrl !== urlBuildPadrao && (
                        <button className="btn-outline" style={{ width: "100%", marginTop: 6 }} onClick={restaurarUrlBuild}>
                            Restaurar URL Padrão da Compilação (.env)
                        </button>
                    )}
                </div>
            )}

            <nav className="tabs">
                <button className={`tab ${aba === "LANCAR" ? "active" : ""}`} onClick={() => setAba("LANCAR")}>
                    <Sparkles size={12} /> Lançar
                </button>
                <button className={`tab ${aba === "TURMAS_SIAP" ? "active" : ""}`} onClick={() => setAba("TURMAS_SIAP")}>
                    <GraduationCap size={12} /> SIAP
                </button>
                <button className={`tab ${aba === "PLANILHA" ? "active" : ""}`} onClick={() => setAba("PLANILHA")}>
                    <Database size={12} /> Planilha ({resumoPlanilha.length})
                </button>
                <button className={`tab ${aba === "PRESENCAS" ? "active" : ""}`} onClick={() => setAba("PRESENCAS")}>
                    <ClipboardList size={12} /> Presenças
                </button>
            </nav>

            {aba === "LANCAR" && (
                <>
                    <div className="card">
                        <div className="row">
                            <span>Turma no SIAP:</span>
                            <strong>{contexto?.turma || "Aguardando..."}</strong>
                        </div>
                        <div className="row">
                            <span>Data no SIAP:</span>
                            <strong>{contexto?.dataSelecionada || "--/--/----"}</strong>
                        </div>
                        <div className="row">
                            <span>Alunos ativos na tela:</span>
                            <strong>{contexto?.alunosNaTela.length ?? 0}</strong>
                        </div>
                    </div>

                    {bloqueado && (
                        <div className="alert">
                            <ShieldAlert size={20} />
                            <div>
                                <strong>Bloqueio de Segurança</strong>
                                <p>Não é permitido lançar frequência em data futura.</p>
                            </div>
                        </div>
                    )}

                    <div className="card controls">
                        <label className="label">
                            <Calendar size={14} /> Data Alvo:
                        </label>
                        <select value={dataAlvo} onChange={(e) => setDataAlvo(e.target.value)} disabled={modoSequencial || executando}>
                            {contexto?.dataSelecionada && <option value={contexto.dataSelecionada}>{contexto.dataSelecionada} (Tela atual)</option>}
                            {diasDisponiveis.map((d) => (
                                <option key={d} value={d}>
                                    {d} ({modoSimulado ? "Simulado" : "Planilha"})
                                </option>
                            ))}
                        </select>

                        <label className="switch">
                            <input type="checkbox" checked={modoSequencial ? true : autoSave} onChange={(e) => setAutoSave(e.target.checked)} disabled={executando || modoSequencial} />
                            <span>Salvar automaticamente no SIAP</span>
                        </label>

                        <label className="switch">
                            <input type="checkbox" checked={modoSequencial} onChange={(e) => alternarModoSequencial(e.target.checked)} disabled={executando || diasDisponiveis.length === 0} />
                            <span>Modo Sequencial ({diasDisponiveis.length} dia(s) na lista)</span>
                        </label>

                        {modoSequencial && (
                            <>
                                <div className="hint-auto">No Modo Sequencial, cada dia é salvo automaticamente antes de avançar para o próximo.</div>
                                <div className="row">
                                    <span>Intervalo (seg):</span>
                                    <input type="number" min={1} max={30} value={delaySegundos} onChange={(e) => setDelaySegundos(Number(e.target.value))} style={{ width: 65 }} />
                                </div>
                            </>
                        )}

                        <button className="btn-primary" disabled={executando || Boolean(bloqueado)} onClick={executar}>
                            <Play size={16} />
                            {executando ? "Sincronizando..." : "Validar e Preencher"}
                        </button>
                    </div>
                </>
            )}

            {aba === "TURMAS_SIAP" && (
                <div className="card">
                    <div className="card-title">
                        <span>Turmas Identificadas no SIAP</span>
                        <button className="btn-outline" onClick={() => sincronizarTudo(false)}>
                            Reler Tela
                        </button>
                    </div>

                    {!contexto || contexto.turmasDisponiveisNoSIAP.length === 0 ? (
                        <p style={{ fontSize: 12, color: "#64748b", margin: 0 }}>
                            Nenhuma turma detectada na aba atual. Abra a tela de Frequência ou Diário no SIAP e clique em <strong>Reler Tela</strong>.
                        </p>
                    ) : (
                        contexto.turmasDisponiveisNoSIAP.map((t) => {
                            const naPlanilha = resumoPlanilha.find((p) => normalizarTurma(p.turma) === normalizarTurma(t.nome));
                            return (
                                <div key={t.id} className={`turma-item ${t.ativa ? "ativa" : ""}`}>
                                    <div className="turma-header">
                                        <strong>{t.nome}</strong>
                                        {naPlanilha ? <span className="pill-ok">{naPlanilha.dias.length} dia(s) na planilha</span> : <span className="pill-miss">Sem aba na planilha</span>}
                                    </div>
                                    <div className="row" style={{ padding: 0 }}>
                                        <span style={{ fontSize: 11, color: "#64748b" }}>{t.ativa ? "Aberta agora no SIAP" : "Disponível no seletor"}</span>
                                        {!t.ativa && (
                                            <button className="btn-outline" onClick={() => trocarTurmaNoSIAP(t.id)}>
                                                Abrir no SIAP
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            )}

            {aba === "PLANILHA" && (
                <div className="card">
                    <div className="card-title">
                        <span>Abas e Dias na Planilha</span>
                        <button className="btn-outline" onClick={() => carregarResumoPlanilha(true)} disabled={carregandoPlanilha}>
                            {carregandoPlanilha ? "Lendo..." : "Atualizar"}
                        </button>
                    </div>

                    {resumoPlanilha.length === 0 ? (
                        <p style={{ fontSize: 12, color: "#64748b", margin: 0 }}>Nenhuma turma sincronizada encontrada na planilha ainda.</p>
                    ) : (
                        resumoPlanilha.map((item) => {
                            const mesmaTurmaAberta = contexto && normalizarTurma(contexto.turma) === normalizarTurma(item.turma);
                            return (
                                <div key={item.turma} className={`turma-item ${mesmaTurmaAberta ? "ativa" : ""}`}>
                                    <div className="turma-header">
                                        <strong>{item.turma}</strong>
                                        <span style={{ fontSize: 11, color: "#64748b" }}>{item.totalAlunos} alunos</span>
                                    </div>
                                    {item.dias.length === 0 ? (
                                        <span style={{ fontSize: 11, color: "#94a3b8" }}>Nenhuma data registrada</span>
                                    ) : (
                                        <div className="dias-grid">
                                            {item.dias.map((dia) => (
                                                <button key={dia} className="dia-chip" title="Abrir chamada deste dia na aba Presenças" onClick={() => abrirNaAbaPresencas(item.turma, dia)}>
                                                    {dia}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            );
                        })
                    )}
                </div>
            )}

            {aba === "PRESENCAS" && (
                <div className="card">
                    <div className="card-title">
                        <span>Turmas & Chamada ({modoSimulado ? "Simulação" : "Planilha"})</span>
                        <button className="btn-sim" onClick={alternarModoSimulado}>
                            <FlaskConical size={12} /> {modoSimulado ? "Sair Simulação" : "Simular Dados"}
                        </button>
                    </div>

                    {resumoPlanilha.length === 0 ? (
                        <p style={{ fontSize: 12, color: "#64748b", margin: 0 }}>
                            Nenhuma turma carregada. Clique em <strong>Simular Dados</strong> acima para testar com turmas e chamadas fictícias.
                        </p>
                    ) : (
                        <>
                            <div className="grid-2">
                                <div>
                                    <label className="label" style={{ marginBottom: 4 }}>
                                        Turma:
                                    </label>
                                    <select
                                        value={turmaPresencaSel}
                                        onChange={(e) => {
                                            const novaTurma = e.target.value;
                                            const obj = resumoPlanilha.find((t) => t.turma === novaTurma);
                                            const primeiroDia = obj?.dias[obj.dias.length - 1] || "";
                                            carregarChamada(novaTurma, primeiroDia, false);
                                        }}
                                    >
                                        {resumoPlanilha.map((t) => (
                                            <option key={t.turma} value={t.turma}>
                                                {t.turma}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="label" style={{ marginBottom: 4 }}>
                                        Data:
                                    </label>
                                    <select value={diaPresencaSel} onChange={(e) => carregarChamada(turmaPresencaSel, e.target.value, false)} disabled={diasDaTurmaSel.length === 0}>
                                        {diasDaTurmaSel.map((d) => (
                                            <option key={d} value={d}>
                                                {d}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {carregandoLote && <p style={{ fontSize: 12, color: "#475569", textAlign: "center", margin: "10px 0" }}>Carregando lista de chamada...</p>}

                            {!carregandoLote && loteVisualizado && (
                                <>
                                    <div className="preview-stats">
                                        <div style={{ display: "flex", gap: 6 }}>
                                            <span className="stat-p">P: {totalPresentes}</span>
                                            <span className="stat-f">F: {totalFaltas}</span>
                                        </div>
                                        <button className="btn-outline" onClick={() => aplicarDiaNoLancamento(loteVisualizado.turmaId, loteVisualizado.data)}>
                                            Usar no Lançamento
                                        </button>
                                    </div>

                                    <div className="chamada-list">
                                        {loteVisualizado.alunos.length === 0 ? (
                                            <div style={{ padding: 10, fontSize: 11, color: "#64748b" }}>Nenhum aluno encontrado nesta data.</div>
                                        ) : (
                                            loteVisualizado.alunos.map((aluno) => (
                                                <div key={`${aluno.ordem}-${aluno.nome}`} className={`chamada-row ${aluno.status === "FALTA" ? "falta" : ""}`}>
                                                    <span>
                                                        <strong>{String(aluno.ordem).padStart(2, "0")}.</strong> {aluno.nome}
                                                    </span>
                                                    <span className={aluno.status === "FALTA" ? "status-f" : "status-p"}>{aluno.status === "FALTA" ? "FALTA (F)" : "PRESENTE"}</span>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </>
                            )}
                        </>
                    )}
                </div>
            )}

            <div className="card log-box">
                <div className="log-head">
                    <CheckCircle2 size={14} /> Log de Execução
                </div>
                <div className="log-list">
                    {logs.length === 0 && <span style={{ color: "#64748b" }}>Aguardando execução...</span>}
                    {logs.map((l, i) => (
                        <div key={i} className="log-item">
                            {l}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
        <App />
    </React.StrictMode>,
);
