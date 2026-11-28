import { AlertCircle, Calendar, CheckCircle2, ClipboardList, Database, Download, FlaskConical, GraduationCap, Layers, Play, RefreshCw, Settings, ShieldAlert, Sparkles } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import ReactDOM from "react-dom/client";
import { SheetsService } from "./sheets-service";
import { ContextoPaginaSIAP, LoteFrequenciaDia, normalizarTurma, TurmaPlanilhaResumo, validarDataNaoFutura } from "./types";
import { InfoAtualizacao, verificarAtualizacaoGitHub } from "./update-checker";

const estilos = `
  :root { font-family: Inter, system-ui, sans-serif; font-size: 13.5px; color: #1e293b; background: #f8fafc; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 0; min-width: 320px; overflow-x: hidden; }
  .container { padding: 10px; display: flex; flex-direction: column; gap: 8px; max-width: 100%; }
  .header { display: flex; justify-content: space-between; align-items: center; gap: 6px; background: #0f172a; color: #fff; padding: 10px; border-radius: 9px; }
  .header h1 { font-size: 14px; margin: 0 0 2px 0; white-space: nowrap; }
  .badge { font-size: 10.5px; color: #4ade80; display: block; }
  .badge-sim { font-size: 10.5px; color: #c084fc; font-weight: 600; display: block; }
  .badge-warn { font-size: 10.5px; color: #fbbf24; display: block; }
  .actions { display: flex; gap: 4px; flex-shrink: 0; }
  .btn-icon { background: #1e293b; border: 1px solid #334155; color: #e2e8f0; padding: 5px; border-radius: 6px; cursor: pointer; display: flex; align-items: center; justify-content: center; }
  .btn-icon:hover { background: #334155; }
  .update-banner { display: flex; justify-content: space-between; align-items: center; gap: 6px; background: #dcfce7; border: 1px solid #86efac; color: #166534; padding: 7px 9px; border-radius: 8px; font-size: 11.5px; }
  .tabs { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 3px; background: #e2e8f0; padding: 3px; border-radius: 8px; }
  .tab { border: none; background: transparent; padding: 6px 2px; border-radius: 6px; font-size: 10.5px; font-weight: 600; color: #475569; cursor: pointer; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; line-height: 1.15; text-align: center; min-width: 0; overflow: hidden; }
  .tab.active { background: #fff; color: #0f172a; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
  .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px; box-shadow: 0 1px 2px rgba(0,0,0,0.04); }
  .card-title { font-size: 12px; font-weight: 700; color: #334155; margin: 0 0 8px 0; display: flex; align-items: center; justify-content: space-between; gap: 6px; }
  .status-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
  .status-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 7px; padding: 7px; display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .status-box.ok { border-color: #bbf7d0; background: #f0fdf4; }
  .status-box.warn { border-color: #fde68a; background: #fffbeb; }
  .status-label { font-size: 9.5px; font-weight: 700; text-transform: uppercase; color: #64748b; }
  .status-val { font-size: 11.5px; font-weight: 700; color: #0f172a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .status-sub { font-size: 10.5px; color: #475569; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .mode-selector { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
  .mode-btn { border: 1.5px solid #cbd5e1; background: #fff; border-radius: 8px; padding: 8px 7px; text-align: left; cursor: pointer; display: flex; flex-direction: column; gap: 3px; transition: all 0.15s; min-width: 0; }
  .mode-btn:hover:not(:disabled) { border-color: #93c5fd; background: #f8fafc; }
  .mode-btn.selected { border-color: #2563eb; background: #eff6ff; }
  .mode-btn:disabled { opacity: 0.5; cursor: not-allowed; }
  .mode-title { font-size: 11.5px; font-weight: 700; color: #0f172a; display: flex; align-items: center; gap: 4px; }
  .mode-desc { font-size: 10px; color: #475569; line-height: 1.25; }
  .row { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 3px 0; font-size: 12.5px; }
  .alert { display: flex; gap: 8px; background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; padding: 9px; border-radius: 8px; font-size: 11.5px; }
  .alert p { margin: 2px 0 0 0; }
  .warn-inline { display: flex; gap: 7px; align-items: flex-start; background: #fff7ed; border: 1px solid #fed7aa; color: #9a3412; padding: 8px; border-radius: 7px; font-size: 11px; line-height: 1.3; }
  .guide-box { display: flex; gap: 7px; align-items: flex-start; background: #fffbeb; border: 1px solid #fde68a; color: #92400e; padding: 8px 9px; border-radius: 8px; font-size: 11px; line-height: 1.35; }
  .sim-banner { display: flex; justify-content: space-between; align-items: center; gap: 6px; background: #f3e8ff; border: 1px solid #d8b4fe; color: #6b21a8; padding: 7px 9px; border-radius: 8px; font-size: 11.5px; }
  .controls { display: flex; flex-direction: column; gap: 9px; }
  .label { display: flex; align-items: center; gap: 5px; font-weight: 600; font-size: 11.5px; color: #334155; }
  select, input[type="url"], input[type="number"] { padding: 7px; border: 1px solid #cbd5e1; border-radius: 7px; font-size: 12.5px; width: 100%; background: #fff; }
  .switch { display: flex; align-items: center; gap: 7px; font-size: 12px; cursor: pointer; background: #f8fafc; padding: 7px 8px; border-radius: 7px; border: 1px solid #e2e8f0; }
  .hint-auto { font-size: 11px; color: #0369a1; background: #e0f2fe; border: 1px solid #bae6fd; padding: 8px 9px; border-radius: 7px; line-height: 1.35; display: flex; flex-direction: column; gap: 6px; }
  .hint-auto.running { color: #1e40af; background: #eff6ff; border-color: #93c5fd; }
  .hint-auto.done { color: #166534; background: #dcfce7; border-color: #86efac; }
  .progress-wrap { width: 100%; height: 8px; background: #cbd5e1; border-radius: 99px; overflow: hidden; }
  .progress-fill { height: 100%; background: #2563eb; border-radius: 99px; transition: width 0.35s ease; }
  .progress-fill.done { background: #16a34a; }
  .progress-meta { display: flex; justify-content: space-between; align-items: center; font-size: 10.5px; font-weight: 700; }
  .btn-primary { margin-top: 2px; background: #2563eb; color: #fff; border: none; padding: 10px; border-radius: 8px; font-size: 12.5px; font-weight: 700; cursor: pointer; display: flex; justify-content: center; align-items: center; gap: 7px; box-shadow: 0 2px 4px rgba(37, 99, 235, 0.25); }
  .btn-primary:hover:not(:disabled) { background: #1d4ed8; }
  .btn-primary:disabled { background: #94a3b8; box-shadow: none; cursor: not-allowed; }
  .btn-sec { margin-top: 8px; background: #0f172a; color: #fff; border: none; padding: 8px; border-radius: 6px; cursor: pointer; width: 100%; font-weight: 600; }
  .btn-outline { background: #f1f5f9; color: #0f172a; border: 1px solid #cbd5e1; padding: 4px 7px; border-radius: 6px; font-size: 10.5px; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
  .btn-outline:hover { background: #e2e8f0; }
  .btn-sim { background: #7e22ce; color: #fff; border: none; padding: 4px 8px; border-radius: 6px; font-size: 10.5px; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
  .btn-sim:hover { background: #6b21a8; }
  .turma-item { border: 1px solid #e2e8f0; border-radius: 7px; padding: 7px 9px; margin-bottom: 7px; display: flex; flex-direction: column; gap: 5px; }
  .turma-item.ativa { border-color: #2563eb; background: #eff6ff; }
  .turma-header { display: flex; justify-content: space-between; align-items: center; gap: 6px; font-size: 12px; }
  .pill-ok { background: #dcfce7; color: #166534; font-size: 9.5px; font-weight: 700; padding: 2px 6px; border-radius: 99px; white-space: nowrap; }
  .pill-miss { background: #f1f5f9; color: #64748b; font-size: 9.5px; font-weight: 600; padding: 2px 6px; border-radius: 99px; white-space: nowrap; }
  .dias-grid { display: flex; flex-wrap: wrap; gap: 4px; }
  .dia-chip { background: #e0e7ff; color: #1e40af; border: 1px solid #c7d2fe; font-size: 10.5px; font-weight: 600; padding: 3px 6px; border-radius: 5px; cursor: pointer; }
  .dia-chip:hover { background: #2563eb; color: #fff; }
  .grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; margin-bottom: 8px; }
  .preview-stats { display: flex; justify-content: space-between; align-items: center; gap: 6px; margin-bottom: 8px; font-size: 10.5px; }
  .stat-p { background: #dcfce7; color: #166534; padding: 2px 7px; border-radius: 99px; font-weight: 700; }
  .stat-f { background: #fee2e2; color: #991b1b; padding: 2px 7px; border-radius: 99px; font-weight: 700; }
  .chamada-list { max-height: 210px; overflow-y: auto; border: 1px solid #e2e8f0; border-radius: 6px; }
  .chamada-row { display: flex; justify-content: space-between; align-items: center; gap: 6px; padding: 5px 7px; font-size: 11px; border-bottom: 1px solid #f1f5f9; }
  .chamada-row:last-child { border-bottom: none; }
  .chamada-row.falta { background: #fef2f2; }
  .status-p { color: #16a34a; font-weight: 700; white-space: nowrap; }
  .status-f { color: #dc2626; font-weight: 700; background: #fee2e2; padding: 1px 5px; border-radius: 4px; white-space: nowrap; }
  .log-box { background: #0f172a; color: #e2e8f0; }
  .log-head { display: flex; align-items: center; justify-content: space-between; font-size: 11px; font-weight: 600; color: #94a3b8; margin-bottom: 6px; }
  .log-list { max-height: 110px; overflow-y: auto; display: flex; flex-direction: column; gap: 4px; font-family: monospace; font-size: 10.5px; }
  .log-item { border-bottom: 1px solid #1e293b; padding-bottom: 3px; word-break: break-word; }
`;

type AbaAtiva = "LANCAR" | "TURMAS_SIAP" | "PLANILHA" | "PRESENCAS";

interface ProgressoLote {
    atual: number;
    total: number;
    diaAtual: string;
    concluido: boolean;
}

interface StatusCalendarioSIAP {
    diasComAulaNoMes: string[];
    diasJaLancados: string[];
    diasSemAulaNaPlanilha: string[];
}

function App() {
    const [aba, setAba] = useState<AbaAtiva>("LANCAR");
    const [contexto, setContexto] = useState<ContextoPaginaSIAP | null>(null);
    const [diasDisponiveis, setDiasDisponiveis] = useState<string[]>([]);
    const [diasJaLancadosSIAP, setDiasJaLancadosSIAP] = useState<string[]>([]);
    const [diasSemAulaSIAP, setDiasSemAulaSIAP] = useState<string[]>([]);
    const [resumoPlanilha, setResumoPlanilha] = useState<TurmaPlanilhaResumo[]>([]);
    const [dataAlvo, setDataAlvo] = useState("");
    const [autoSave, setAutoSave] = useState(false);
    const [modoSequencial, setModoSequencial] = useState(false);
    const [delaySegundos, setDelaySegundos] = useState(2);
    const [executando, setExecutando] = useState(false);
    const [progressoLote, setProgressoLote] = useState<ProgressoLote | null>(null);
    const [carregandoPlanilha, setCarregandoPlanilha] = useState(false);
    const [logs, setLogs] = useState<string[]>([]);
    const [apiUrl, setApiUrl] = useState("");
    const [mostrarConfig, setMostrarConfig] = useState(false);
    const [modoSimulado, setModoSimulado] = useState(false);
    const [atualizacao, setAtualizacao] = useState<InfoAtualizacao | null>(null);

    const [turmaPresencaSel, setTurmaPresencaSel] = useState("");
    const [diaPresencaSel, setDiaPresencaSel] = useState("");
    const [loteVisualizado, setLoteVisualizado] = useState<LoteFrequenciaDia | null>(null);
    const [carregandoLote, setCarregandoLote] = useState(false);

    const executandoRef = useRef(false);
    const ultimaAssinaturaRef = useRef("");
    const resumoPlanilhaRef = useRef<TurmaPlanilhaResumo[]>([]);
    const modoSimuladoRef = useRef(false);

    executandoRef.current = executando;
    resumoPlanilhaRef.current = resumoPlanilha;
    modoSimuladoRef.current = modoSimulado;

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

    async function inspecionarCalendarioNoSIAP(datas: string[]): Promise<StatusCalendarioSIAP> {
        if (datas.length === 0) {
            setDiasJaLancadosSIAP([]);
            setDiasSemAulaSIAP([]);
            return { diasComAulaNoMes: [], diasJaLancados: [], diasSemAulaNaPlanilha: [] };
        }
        try {
            const status = await enviarAbaAtiva<StatusCalendarioSIAP>("INSPECIONAR_CALENDARIO_SIAP", { datas });
            setDiasJaLancadosSIAP(status?.diasJaLancados || []);
            setDiasSemAulaSIAP(status?.diasSemAulaNaPlanilha || []);
            return status || { diasComAulaNoMes: [], diasJaLancados: [], diasSemAulaNaPlanilha: [] };
        } catch {
            setDiasJaLancadosSIAP([]);
            setDiasSemAulaSIAP([]);
            return { diasComAulaNoMes: [], diasJaLancados: [], diasSemAulaNaPlanilha: [] };
        }
    }

    async function aguardarSIAPEstabilizar(diaEsperado?: string): Promise<void> {
        await new Promise((r) => setTimeout(r, 1100));

        for (let tentativa = 0; tentativa < 50; tentativa++) {
            try {
                const ctxAtual = await enviarAbaAtiva<ContextoPaginaSIAP>("LER_CONTEXTO_SIAP");
                const dataOk = !diaEsperado || ctxAtual.dataSelecionada === diaEsperado;
                if (dataOk && ctxAtual.colunaFrequenciaPronta && ctxAtual.alunosNaTela.length > 0) {
                    setContexto(ctxAtual);
                    await new Promise((r) => setTimeout(r, 400));
                    return;
                }
            } catch {
                // Postback em andamento
            }
            await new Promise((r) => setTimeout(r, 500));
        }

        throw new Error(diaEsperado ? `Tempo esgotado aguardando SIAP abrir o dia ${diaEsperado}.` : "Tempo esgotado aguardando SIAP concluir o salvamento.");
    }

    async function selecionarEAguardarDataNoSIAP(dia: string): Promise<void> {
        const resp = await enviarAbaAtiva<{ jaEstavaNaData: boolean; clicou: boolean }>("SELECIONAR_DATA_SIAP", { data: dia });
        if (resp.jaEstavaNaData) return;

        addLog(`Abrindo ${dia} no calendário do SIAP...`);
        await aguardarSIAPEstabilizar(dia);
    }

    async function salvarEAguardarNoSIAP(dia: string): Promise<void> {
        addLog(`Salvando ${dia} no SIAP...`);
        await enviarAbaAtiva("SALVAR_DIA_SIAP");
        await aguardarSIAPEstabilizar(dia);
        setDiasJaLancadosSIAP((prev) => (prev.includes(dia) ? prev : [...prev, dia]));
        addLog(`✅ ${dia} salvo com sucesso!`);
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

    const carregarResumoPlanilha = async (forcarRefresh = false): Promise<TurmaPlanilhaResumo[]> => {
        setCarregandoPlanilha(true);
        try {
            const res = await chrome.runtime.sendMessage({
                acao: "BUSCAR_RESUMO_PLANILHA",
                payload: { forcarRefresh },
            });
            if (res?.ok) {
                const lista = res.dados as TurmaPlanilhaResumo[];
                setResumoPlanilha(lista);
                resumoPlanilhaRef.current = lista;
                if (lista.length > 0 && lista[0].dias.length > 0) {
                    const tInicial = lista[0].turma;
                    const dInicial = lista[0].dias[lista[0].dias.length - 1];
                    if (!turmaPresencaSel || forcarRefresh) {
                        carregarChamada(tInicial, dInicial, forcarRefresh);
                    }
                }
                return lista;
            } else if (res?.erro) {
                addLog(`Planilha: ${res.erro}`);
            }
        } catch (err: any) {
            addLog(`Erro resumo planilha: ${err.message}`);
        } finally {
            setCarregandoPlanilha(false);
        }
        return [];
    };

    const resolverDiasDaTurma = async (turmaId: string, dataTelaSIAP: string, listaResumoAtual: TurmaPlanilhaResumo[], forcarRefresh = false, isSim = modoSimuladoRef.current) => {
        setProgressoLote(null);

        if (!isSim && (!turmaId || turmaId === "Não identificada")) {
            setDiasDisponiveis([]);
            setDiasJaLancadosSIAP([]);
            setDiasSemAulaSIAP([]);
            if (dataTelaSIAP) setDataAlvo(dataTelaSIAP);
            return;
        }

        const alvo = isSim && (!turmaId || turmaId === "Não identificada") ? "1A AGRO (Simulado)" : turmaId;
        const turmaNorm = normalizarTurma(alvo);

        const abaEmCache = listaResumoAtual.find((item) => {
            const itemNorm = normalizarTurma(item.turma);
            return itemNorm === turmaNorm || itemNorm.includes(turmaNorm) || turmaNorm.includes(itemNorm);
        });

        let diasBrutos: string[] = [];
        if (abaEmCache && !forcarRefresh) {
            diasBrutos = abaEmCache.dias;
        } else {
            const resDias = await chrome.runtime.sendMessage({
                acao: "BUSCAR_DIAS_DISPONIVEIS",
                payload: { turmaId: alvo, forcarRefresh },
            });
            if (resDias?.ok) {
                diasBrutos = resDias.dados as string[];
            }
        }

        const validos = diasBrutos.filter(validarDataNaoFutura);
        setDiasDisponiveis(validos);

        const statusCalendario = isSim ? { diasComAulaNoMes: validos, diasJaLancados: [], diasSemAulaNaPlanilha: [] } : await inspecionarCalendarioNoSIAP(validos);

        const pendentes = validos.filter((d) => !statusCalendario.diasJaLancados.includes(d) && !statusCalendario.diasSemAulaNaPlanilha.includes(d));

        if (dataTelaSIAP) {
            setDataAlvo(dataTelaSIAP);
        } else if (pendentes.length > 0) {
            setDataAlvo(pendentes[pendentes.length - 1]);
        } else if (validos.length > 0) {
            setDataAlvo(validos[validos.length - 1]);
        } else {
            setDataAlvo("");
        }

        const detalhes: string[] = [];
        if (pendentes.length > 0) detalhes.push(`${pendentes.length} pendente(s)`);
        if (statusCalendario.diasJaLancados.length > 0) detalhes.push(`${statusCalendario.diasJaLancados.length} já lançado(s)`);
        if (statusCalendario.diasSemAulaNaPlanilha.length > 0) detalhes.push(`${statusCalendario.diasSemAulaNaPlanilha.length} sem aula nesta matéria`);

        const sufixo = detalhes.length > 0 ? ` (${detalhes.join(", ")})` : "";
        addLog(`Turma "${alvo}": ${validos.length} dia(s) na planilha${sufixo}.`);
    };

    const sincronizarTudo = async (forcarRefresh = false) => {
        verificarAtualizacaoGitHub(forcarRefresh).then((info) => {
            if (info?.temAtualizacao) {
                setAtualizacao(info);
                if (forcarRefresh) {
                    addLog(`🆕 Nova versão (${info.versaoNova}) disponível no GitHub!`);
                }
            } else {
                setAtualizacao(null);
            }
        });

        const simAtivo = await SheetsService.isModoSimulado();
        setModoSimulado(simAtivo);
        modoSimuladoRef.current = simAtivo;

        const listaResumo = await carregarResumoPlanilha(forcarRefresh);

        let turmaDetectada = "";
        let dataDetectada = "";
        try {
            const ctx = await enviarAbaAtiva<ContextoPaginaSIAP>("LER_CONTEXTO_SIAP");
            setContexto(ctx);
            turmaDetectada = ctx.turma;
            dataDetectada = ctx.dataSelecionada;
            ultimaAssinaturaRef.current = `${ctx.emTelaFrequencia}|${ctx.turma}|${ctx.componenteCurricular}|${ctx.mesCalendarioVisivel || ""}|${ctx.dataSelecionada}|${ctx.alunosNaTela.length}`;
            if (ctx.emTelaFrequencia) {
                const infoAulas = ctx.quantidadeAulasDia && ctx.quantidadeAulasDia > 1 ? ` • ${ctx.quantidadeAulasDia} aulas no dia` : "";
                addLog(`SIAP lido: ${ctx.turma} (${ctx.alunosNaTela.length} estudantes ativos${infoAulas}).`);
            } else {
                addLog("SIAP: Aguardando você abrir a tela de Frequência de uma turma.");
            }
        } catch {
            setContexto(null);
            ultimaAssinaturaRef.current = "SEM_CONEXAO";
            addLog("Aviso SIAP: Abra a tela de Frequência no SIAP e clique em Atualizar.");
        }

        await resolverDiasDaTurma(turmaDetectada, dataDetectada, listaResumo, forcarRefresh, simAtivo);
    };

    useEffect(() => {
        SheetsService.getApiUrl().then((url) => setApiUrl(url));
        sincronizarTudo(false);

        const intervalId = window.setInterval(async () => {
            if (executandoRef.current) return;

            try {
                const ctx = await enviarAbaAtiva<ContextoPaginaSIAP>("LER_CONTEXTO_SIAP");
                const novaAssinatura = `${ctx.emTelaFrequencia}|${ctx.turma}|${ctx.componenteCurricular}|${ctx.mesCalendarioVisivel || ""}|${ctx.dataSelecionada}|${ctx.alunosNaTela.length}`;

                if (novaAssinatura !== ultimaAssinaturaRef.current) {
                    const assinaturaAnterior = ultimaAssinaturaRef.current;
                    ultimaAssinaturaRef.current = novaAssinatura;
                    setContexto(ctx);

                    const partesAnt = assinaturaAnterior.split("|");
                    const turmaAnterior = partesAnt[1] || "";
                    const compAnterior = partesAnt[2] || "";
                    const mesAnterior = partesAnt[3] || "";
                    const estavaNaFreq = assinaturaAnterior.startsWith("true|");

                    if (!ctx.emTelaFrequencia) {
                        if (estavaNaFreq) {
                            addLog("⏸️ Você saiu da tela de Frequência do SIAP. Preenchimento bloqueado.");
                        }
                        setDiasDisponiveis([]);
                        setDiasJaLancadosSIAP([]);
                        setDiasSemAulaSIAP([]);
                        setDataAlvo("");
                        setProgressoLote(null);
                        return;
                    }

                    if (ctx.turma !== turmaAnterior || ctx.componenteCurricular !== compAnterior || (ctx.mesCalendarioVisivel || "") !== mesAnterior) {
                        addLog(`🔄 Calendário atualizado: "${ctx.turma}" (${ctx.mesCalendarioVisivel || ctx.componenteCurricular}).`);
                        await resolverDiasDaTurma(ctx.turma, ctx.dataSelecionada, resumoPlanilhaRef.current, false, modoSimuladoRef.current);
                    } else if (ctx.dataSelecionada) {
                        setDataAlvo(ctx.dataSelecionada);
                    }
                }
            } catch {
                if (ultimaAssinaturaRef.current !== "SEM_CONEXAO") {
                    ultimaAssinaturaRef.current = "SEM_CONEXAO";
                    setContexto(null);
                }
            }
        }, 1200);

        return () => window.clearInterval(intervalId);
    }, []);

    const diasPendentes = diasDisponiveis.filter((d) => !diasJaLancadosSIAP.includes(d) && !diasSemAulaSIAP.includes(d));

    const selecionarModo = (sequencial: boolean) => {
        setModoSequencial(sequencial);
        setProgressoLote(null);
        if (sequencial) {
            setAutoSave(true);
        }
    };

    const alternarModoSimulado = async () => {
        const novoEstado = !modoSimulado;
        await SheetsService.setModoSimulado(novoEstado);
        await chrome.runtime.sendMessage({ acao: "LIMPAR_CACHE_PLANILHA" });
        setModoSimulado(novoEstado);
        modoSimuladoRef.current = novoEstado;
        setTurmaPresencaSel("");
        setDiaPresencaSel("");
        setLoteVisualizado(null);
        setProgressoLote(null);
        addLog(novoEstado ? "🧪 Modo Simulação ATIVADO." : "🌐 Modo Real ATIVADO.");
        await sincronizarTudo(true);
    };

    const salvarConfig = async () => {
        await chrome.storage.local.set({ sheets_api_url: apiUrl.trim() });
        await chrome.runtime.sendMessage({ acao: "LIMPAR_CACHE_PLANILHA" });
        setMostrarConfig(false);
        addLog("Link da planilha atualizado.");
        sincronizarTudo(true);
    };

    const restaurarUrlBuild = async () => {
        await chrome.storage.local.remove("sheets_api_url");
        await chrome.runtime.sendMessage({ acao: "LIMPAR_CACHE_PLANILHA" });
        setApiUrl(urlBuildPadrao);
        addLog("Link padrão da extensão restaurado.");
        sincronizarTudo(true);
    };

    const trocarTurmaNoSIAP = async (turmaId: string) => {
        try {
            await enviarAbaAtiva("SELECIONAR_TURMA_SIAP", { turmaId });
            addLog(`Abrindo turma "${turmaId}" no SIAP...`);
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
        setProgressoLote(null);
        setAba("LANCAR");
        addLog(`Dia ${dia} (${turmaPlanilha}) selecionado para lançamento.`);
    };

    const executar = async () => {
        if (!contexto?.emTelaFrequencia && !modoSimulado) {
            addLog("BLOQUEADO: Abra a tela de Frequência de uma turma no SIAP.");
            return;
        }
        if (!modoSequencial && !diasDisponiveis.includes(dataAlvo)) {
            addLog(`BLOQUEADO: O dia ${dataAlvo || "selecionado"} não existe na planilha desta turma.`);
            return;
        }
        if (!modoSequencial && diasSemAulaSIAP.includes(dataAlvo)) {
            addLog(`BLOQUEADO: O dia ${dataAlvo} não possui aula desta disciplina no calendário do SIAP.`);
            return;
        }
        if (contexto?.dataFuturaBloqueada || !validarDataNaoFutura(dataAlvo)) {
            addLog("BLOQUEADO: Data futura não permitida pelo SIAP.");
            return;
        }

        const statusAgora = modoSequencial && !modoSimulado ? await inspecionarCalendarioNoSIAP(diasDisponiveis) : { diasComAulaNoMes: diasDisponiveis, diasJaLancados: diasJaLancadosSIAP, diasSemAulaNaPlanilha: diasSemAulaSIAP };

        const fila = modoSequencial ? diasDisponiveis.filter((d) => !statusAgora.diasJaLancados.includes(d) && !statusAgora.diasSemAulaNaPlanilha.includes(d)) : [dataAlvo];

        if (modoSequencial && fila.length === 0) {
            addLog("✅ Todos os dias com aula desta matéria já estão lançados no SIAP!");
            return;
        }

        setExecutando(true);
        executandoRef.current = true;
        const deveSalvarCadaDia = modoSequencial || autoSave;
        const turmaAlvo = contexto?.turma || turmaPresencaSel || "1A AGRO (Simulado)";

        if (modoSequencial) {
            if (statusAgora.diasJaLancados.length > 0) {
                addLog(`⏭️ Pulando ${statusAgora.diasJaLancados.length} dia(s) já lançado(s) no SIAP.`);
            }
            if (statusAgora.diasSemAulaNaPlanilha.length > 0) {
                addLog(`📅 Ignorando ${statusAgora.diasSemAulaNaPlanilha.length} dia(s) da planilha sem aula nesta matéria (${statusAgora.diasSemAulaNaPlanilha.join(", ")}).`);
            }
            setProgressoLote({
                atual: 0,
                total: fila.length,
                diaAtual: fila[0] || "",
                concluido: false,
            });
        }

        try {
            const lotesPreCarregados = new Map<string, LoteFrequenciaDia>();
            for (const diaFila of fila) {
                const resLote = await chrome.runtime.sendMessage({
                    acao: "BUSCAR_LOTE_DIA",
                    payload: {
                        turmaId: turmaAlvo,
                        data: diaFila,
                        alunosFallbackSIAP: contexto?.alunosNaTela,
                    },
                });
                if (!resLote?.ok) throw new Error(resLote?.erro || `Erro ao buscar dados de ${diaFila}`);
                lotesPreCarregados.set(diaFila, resLote.dados as LoteFrequenciaDia);
            }

            for (let i = 0; i < fila.length; i++) {
                const dia = fila[i];
                if (modoSequencial) {
                    setProgressoLote({
                        atual: i,
                        total: fila.length,
                        diaAtual: dia,
                        concluido: false,
                    });
                }

                addLog(`--- Dia ${i + 1} de ${fila.length}: ${dia} ---`);

                await selecionarEAguardarDataNoSIAP(dia);

                const lote = lotesPreCarregados.get(dia)!;
                const res = await enviarAbaAtiva<{ preenchidos: number; aulasPreenchidas?: number; naoEncontrados: string[] }>("PREENCHER_DIA_SIAP", {
                    alunos: lote.alunos,
                    data: dia,
                });

                const infoAulas = res.aulasPreenchidas && res.aulasPreenchidas > 1 ? ` em ${res.aulasPreenchidas} aulas do dia` : "";
                addLog(`${dia}: ${res.preenchidos} estudante(s) marcado(s)${infoAulas}.`);
                if (res.naoEncontrados.length > 0) {
                    addLog(`Ignorados (inativos/transferidos): ${res.naoEncontrados.join(", ")}`);
                }

                if (deveSalvarCadaDia) {
                    await salvarEAguardarNoSIAP(dia);
                }

                if (modoSequencial) {
                    setProgressoLote({
                        atual: i + 1,
                        total: fila.length,
                        diaAtual: dia,
                        concluido: i + 1 === fila.length,
                    });
                }

                if (i < fila.length - 1) {
                    addLog(`Pausa de ${delaySegundos}s antes do próximo dia...`);
                    await new Promise((r) => setTimeout(r, delaySegundos * 1000));
                }
            }
            addLog(deveSalvarCadaDia ? "🎉 Tudo concluído e salvo no SIAP!" : "✅ Preenchido! Confira na tela e clique em Salvar no SIAP.");
        } catch (err: any) {
            addLog(`ERRO: ${err.message}`);
            setProgressoLote(null);
        } finally {
            setExecutando(false);
            executandoRef.current = false;
        }
    };

    const siapPronto = Boolean(contexto?.emTelaFrequencia && contexto.alunosNaTela.length > 0);
    const podeOperar = siapPronto || modoSimulado;
    const diaIndividualNaPlanilha = Boolean(dataAlvo && diasDisponiveis.includes(dataAlvo));
    const diaIndividualSemAula = Boolean(dataAlvo && diasSemAulaSIAP.includes(dataAlvo));
    const diaIndividualJaLancado = Boolean(dataAlvo && diasJaLancadosSIAP.includes(dataAlvo));
    const bloqueadoDataFutura = Boolean(contexto?.dataFuturaBloqueada || (dataAlvo && !validarDataNaoFutura(dataAlvo)));
    const bloquearBotaoExecutar = executando || !podeOperar || bloqueadoDataFutura || diasDisponiveis.length === 0 || (modoSequencial && diasPendentes.length === 0) || (!modoSequencial && (!diaIndividualNaPlanilha || diaIndividualSemAula));

    const conectada = Boolean(apiUrl);
    const turmaObjAtual = resumoPlanilha.find((t) => t.turma === turmaPresencaSel);
    const diasDaTurmaSel = turmaObjAtual?.dias || [];
    const totalPresentes = loteVisualizado?.alunos.filter((a) => a.status === "PRESENTE").length ?? 0;
    const totalFaltas = loteVisualizado?.alunos.filter((a) => a.status === "FALTA").length ?? 0;
    const percentualProgresso = progressoLote && progressoLote.total > 0 ? Math.round((progressoLote.atual / progressoLote.total) * 100) : 0;

    return (
        <div className="container">
            <style>{estilos}</style>

            <header className="header">
                <div style={{ minWidth: 0 }}>
                    <h1>SIAP Frequência</h1>
                    {modoSimulado ? <span className="badge-sim">● Modo Simulação</span> : conectada ? <span className="badge">● Planilha Conectada</span> : <span className="badge-warn">● Configure a Planilha</span>}
                </div>
                <div className="actions">
                    <button className="btn-icon" title={modoSimulado ? "Sair da Simulação" : "Testar com Dados Simulados"} onClick={alternarModoSimulado}>
                        <FlaskConical size={15} color={modoSimulado ? "#c084fc" : "#e2e8f0"} />
                    </button>
                    <button className="btn-icon" title="Forçar atualização da planilha, tela e versão" onClick={() => sincronizarTudo(true)}>
                        <RefreshCw size={15} />
                    </button>
                    <button className="btn-icon" title="Configurações da Planilha" onClick={() => setMostrarConfig(!mostrarConfig)}>
                        <Settings size={15} />
                    </button>
                </div>
            </header>

            {atualizacao?.temAtualizacao && (
                <div className="update-banner">
                    <span>
                        <strong>Nova versão ({atualizacao.versaoNova})</strong> disponível!
                    </span>
                    <a href={atualizacao.urlDownload} target="_blank" rel="noreferrer" className="btn-outline" style={{ background: "#16a34a", color: "#fff", border: "none", textDecoration: "none" }}>
                        <Download size={12} /> Baixar
                    </a>
                </div>
            )}

            {modoSimulado && (
                <div className="sim-banner">
                    <span>
                        <strong>Simulador:</strong> dados de teste.
                    </span>
                    <button className="btn-outline" onClick={alternarModoSimulado}>
                        Usar Real
                    </button>
                </div>
            )}

            {mostrarConfig && (
                <div className="card">
                    <label className="label">Link da Planilha (Apps Script /exec):</label>
                    <input type="url" placeholder="https://script.google.com/macros/s/.../exec" value={apiUrl} onChange={(e) => setApiUrl(e.target.value)} style={{ marginTop: 6 }} />
                    <button className="btn-sec" onClick={salvarConfig}>
                        Salvar Link
                    </button>
                    {urlBuildPadrao && apiUrl !== urlBuildPadrao && (
                        <button className="btn-outline" style={{ width: "100%", marginTop: 6, justifyContent: "center" }} onClick={restaurarUrlBuild}>
                            Restaurar Link Padrão
                        </button>
                    )}
                </div>
            )}

            <nav className="tabs">
                <button className={`tab ${aba === "LANCAR" ? "active" : ""}`} onClick={() => setAba("LANCAR")}>
                    <Sparkles size={13} /> Lançar Presenças
                </button>
                <button className={`tab ${aba === "TURMAS_SIAP" ? "active" : ""}`} onClick={() => setAba("TURMAS_SIAP")}>
                    <GraduationCap size={13} /> Turmas (SIAP)
                </button>
                <button className={`tab ${aba === "PLANILHA" ? "active" : ""}`} onClick={() => setAba("PLANILHA")}>
                    <Database size={13} /> Planilha ({resumoPlanilha.length})
                </button>
                <button className={`tab ${aba === "PRESENCAS" ? "active" : ""}`} onClick={() => setAba("PRESENCAS")}>
                    <ClipboardList size={13} /> Conferir Chamada
                </button>
            </nav>

            {aba === "LANCAR" && (
                <>
                    <div className="status-grid">
                        <div className={`status-box ${siapPronto ? "ok" : "warn"}`}>
                            <span className="status-label">1. Tela do SIAP</span>
                            <span className="status-val">{siapPronto ? contexto?.turma : "Fora da chamada"}</span>
                            <span className="status-sub">{siapPronto ? `${contexto?.alunosNaTela.length} ativos${contexto?.quantidadeAulasDia && contexto.quantidadeAulasDia > 1 ? ` • ${contexto.quantidadeAulasDia} aulas/dia` : ""}` : "Abra a Frequência"}</span>
                        </div>
                        <div className={`status-box ${diasDisponiveis.length > 0 ? "ok" : "warn"}`}>
                            <span className="status-label">2. Planilha</span>
                            <span className="status-val">{diasDisponiveis.length > 0 ? `${diasPendentes.length} pendente(s)` : "Nenhum dia"}</span>
                            <span className="status-sub">{diasDisponiveis.length > 0 ? `${diasJaLancadosSIAP.length} lançado(s) • ${diasSemAulaSIAP.length} sem aula` : "Sem registros"}</span>
                        </div>
                    </div>

                    {!podeOperar && (
                        <div className="guide-box">
                            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                            <div>
                                <strong>Preenchimento bloqueado:</strong> Abra no SIAP a tela <em>Diário Escolar → Frequência</em> da turma para liberar.
                            </div>
                        </div>
                    )}

                    {bloqueadoDataFutura && (
                        <div className="alert">
                            <ShieldAlert size={18} style={{ flexShrink: 0 }} />
                            <div>
                                <strong>Data Futura Bloqueada</strong>
                                <p>O SIAP não permite lançar frequência para dias futuros.</p>
                            </div>
                        </div>
                    )}

                    <div className="card controls">
                        <label className="label">Como deseja lançar?</label>
                        <div className="mode-selector">
                            <button type="button" className={`mode-btn ${!modoSequencial ? "selected" : ""}`} disabled={executando || !podeOperar} onClick={() => selecionarModo(false)}>
                                <span className="mode-title">
                                    <Calendar size={12} /> Apenas 1 Dia
                                </span>
                                <span className="mode-desc">Preenche a data escolhida.</span>
                            </button>

                            <button type="button" className={`mode-btn ${modoSequencial ? "selected" : ""}`} disabled={executando || !podeOperar || diasPendentes.length === 0} onClick={() => selecionarModo(true)}>
                                <span className="mode-title">
                                    <Layers size={12} /> Pendentes ({diasPendentes.length})
                                </span>
                                <span className="mode-desc">{diasJaLancadosSIAP.length > 0 || diasSemAulaSIAP.length > 0 ? "Só dias com aula pendentes." : "Preenche e salva em sequência."}</span>
                            </button>
                        </div>

                        {!modoSequencial ? (
                            <>
                                <div>
                                    <label className="label" style={{ marginBottom: 4 }}>
                                        Dia selecionado:
                                    </label>
                                    <select value={dataAlvo} onChange={(e) => setDataAlvo(e.target.value)} disabled={executando || !podeOperar}>
                                        {contexto?.dataSelecionada && !diasDisponiveis.includes(contexto.dataSelecionada) && <option value={contexto.dataSelecionada}>{contexto.dataSelecionada} (No SIAP — Não está na planilha)</option>}
                                        {diasDisponiveis.map((d) => {
                                            const jaLancado = diasJaLancadosSIAP.includes(d);
                                            const semAula = diasSemAulaSIAP.includes(d);
                                            return (
                                                <option key={d} value={d}>
                                                    {d} {semAula ? "(Sem aula nesta matéria)" : jaLancado ? "(Já lançado no SIAP)" : d === contexto?.dataSelecionada ? "(Aberto no SIAP • Pendente)" : "(Pendente)"}
                                                </option>
                                            );
                                        })}
                                    </select>
                                </div>

                                {podeOperar && dataAlvo && !diaIndividualNaPlanilha && (
                                    <div className="warn-inline">
                                        <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                                        <div>
                                            <strong>Este dia ({dataAlvo}) não está presente na planilha.</strong> Escolha uma data da planilha acima ou clique em <strong>Pendentes ({diasPendentes.length})</strong>.
                                        </div>
                                    </div>
                                )}

                                {podeOperar && diaIndividualNaPlanilha && diaIndividualSemAula && (
                                    <div className="warn-inline">
                                        <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                                        <div>
                                            <strong>Sem aula nesta disciplina ({dataAlvo}):</strong> O calendário do SIAP indica que esta matéria não tem aula neste dia (ou é feriado). Escolha outro dia ou use <strong>Pendentes ({diasPendentes.length})</strong>.
                                        </div>
                                    </div>
                                )}

                                {podeOperar && diaIndividualNaPlanilha && !diaIndividualSemAula && diaIndividualJaLancado && (
                                    <div className="guide-box">
                                        <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                                        <div>
                                            <strong>Aviso:</strong> O dia <strong>{dataAlvo}</strong> já aparece como lançado no SIAP. Se clicar abaixo, ele será atualizado novamente.
                                        </div>
                                    </div>
                                )}

                                <label className="switch">
                                    <input type="checkbox" checked={autoSave} onChange={(e) => setAutoSave(e.target.checked)} disabled={executando || !podeOperar} />
                                    <span>Salvar automaticamente após marcar</span>
                                </label>
                            </>
                        ) : (
                            <>
                                {progressoLote ? (
                                    <div className={`hint-auto ${progressoLote.concluido ? "done" : "running"}`}>
                                        <div className="progress-meta">
                                            <span>{progressoLote.concluido ? "✅ Lançamento concluído!" : `⏳ Aguarde o lançamento (${progressoLote.diaAtual})...`}</span>
                                            <span>
                                                {progressoLote.atual}/{progressoLote.total} ({percentualProgresso}%)
                                            </span>
                                        </div>
                                        <div className="progress-wrap">
                                            <div className={`progress-fill ${progressoLote.concluido ? "done" : ""}`} style={{ width: `${percentualProgresso}%` }} />
                                        </div>
                                        <span>{progressoLote.concluido ? `Todos os ${progressoLote.total} dia(s) pendente(s) foram salvos no SIAP.` : "Não feche esta janela nem clique fora até finalizar."}</span>
                                    </div>
                                ) : (
                                    <div className="hint-auto">
                                        <span>
                                            <strong>Modo Sequencial ativado:</strong> Vai lançar e salvar <strong>{diasPendentes.length} dia(s) com aula pendente(s)</strong>
                                            {diasJaLancadosSIAP.length > 0 || diasSemAulaSIAP.length > 0 ? ` (pulando ${diasJaLancadosSIAP.length} já lançado(s) e ${diasSemAulaSIAP.length} sem aula nesta matéria).` : "."}
                                        </span>
                                    </div>
                                )}

                                <div className="row">
                                    <span style={{ fontSize: 11.5 }}>Espera entre dias (seg):</span>
                                    <input type="number" min={1} max={15} value={delaySegundos} onChange={(e) => setDelaySegundos(Number(e.target.value))} disabled={executando} style={{ width: 60 }} />
                                </div>
                            </>
                        )}

                        <button className="btn-primary" disabled={bloquearBotaoExecutar} onClick={executar}>
                            <Play size={15} />
                            {executando ? (progressoLote ? `Lançando (${progressoLote.atual}/${progressoLote.total})...` : "Preenchendo no SIAP...") : !podeOperar ? "Abra a Frequência no SIAP" : modoSequencial ? (diasPendentes.length === 0 ? "Nenhum dia pendente com aula!" : `Lançar e Salvar Pendentes (${diasPendentes.length})`) : !diaIndividualNaPlanilha ? "Dia não está na planilha" : diaIndividualSemAula ? "Dia sem aula nesta matéria" : autoSave ? `Preencher e Salvar (${dataAlvo})` : `Preencher Dia (${dataAlvo})`}
                        </button>
                    </div>
                </>
            )}

            {aba === "TURMAS_SIAP" && (
                <div className="card">
                    <div className="card-title">
                        <span>Turmas no SIAP</span>
                        <button className="btn-outline" onClick={() => sincronizarTudo(false)}>
                            Reler Tela
                        </button>
                    </div>

                    {!contexto || contexto.turmasDisponiveisNoSIAP.length === 0 ? (
                        <p style={{ fontSize: 11.5, color: "#64748b", margin: 0 }}>
                            Nenhuma turma detectada. Abra a lista de diários ou a chamada no SIAP e clique em <strong>Reler Tela</strong>.
                        </p>
                    ) : (
                        contexto.turmasDisponiveisNoSIAP.map((t) => {
                            const naPlanilha = resumoPlanilha.find((p) => normalizarTurma(p.turma) === normalizarTurma(t.nome));
                            return (
                                <div key={t.id} className={`turma-item ${t.ativa ? "ativa" : ""}`}>
                                    <div className="turma-header">
                                        <strong>{t.nome}</strong>
                                        {naPlanilha ? <span className="pill-ok">{naPlanilha.dias.length} dia(s)</span> : <span className="pill-miss">Sem planilha</span>}
                                    </div>
                                    <div className="row" style={{ padding: 0 }}>
                                        <span style={{ fontSize: 10.5, color: "#64748b" }}>{t.ativa ? "Aberta agora no SIAP" : "Disponível para abrir"}</span>
                                        {!t.ativa && (
                                            <button className="btn-outline" onClick={() => trocarTurmaNoSIAP(t.id)}>
                                                Selecionar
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
                        <span>Turmas e Dias na Planilha</span>
                        <button className="btn-outline" onClick={() => carregarResumoPlanilha(true)} disabled={carregandoPlanilha}>
                            {carregandoPlanilha ? "Lendo..." : "Atualizar"}
                        </button>
                    </div>

                    {resumoPlanilha.length === 0 ? (
                        <p style={{ fontSize: 11.5, color: "#64748b", margin: 0 }}>Nenhuma turma encontrada na planilha ainda.</p>
                    ) : (
                        resumoPlanilha.map((item) => {
                            const mesmaTurmaAberta = contexto && normalizarTurma(contexto.turma) === normalizarTurma(item.turma);
                            return (
                                <div key={item.turma} className={`turma-item ${mesmaTurmaAberta ? "ativa" : ""}`}>
                                    <div className="turma-header">
                                        <strong>{item.turma}</strong>
                                        <span style={{ fontSize: 10.5, color: "#64748b" }}>{item.totalAlunos} estudantes</span>
                                    </div>
                                    {item.dias.length === 0 ? (
                                        <span style={{ fontSize: 10.5, color: "#94a3b8" }}>Nenhuma data registrada</span>
                                    ) : (
                                        <div className="dias-grid">
                                            {item.dias.map((dia) => (
                                                <button key={dia} className="dia-chip" title="Clique para conferir quem faltou neste dia" onClick={() => abrirNaAbaPresencas(item.turma, dia)}>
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
                        <span>Conferir Chamada</span>
                        <button className="btn-sim" onClick={alternarModoSimulado}>
                            <FlaskConical size={11} /> {modoSimulado ? "Sair Simulação" : "Simular"}
                        </button>
                    </div>

                    {resumoPlanilha.length === 0 ? (
                        <p style={{ fontSize: 11.5, color: "#64748b", margin: 0 }}>
                            Nenhuma turma carregada. Clique em <strong>Simular</strong> acima para testar com uma turma fictícia.
                        </p>
                    ) : (
                        <>
                            <div className="grid-2">
                                <div>
                                    <label className="label" style={{ marginBottom: 3 }}>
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
                                    <label className="label" style={{ marginBottom: 3 }}>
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

                            {carregandoLote && <p style={{ fontSize: 11.5, color: "#475569", textAlign: "center", margin: "10px 0" }}>Carregando lista...</p>}

                            {!carregandoLote && loteVisualizado && (
                                <>
                                    <div className="preview-stats">
                                        <div style={{ display: "flex", gap: 4 }}>
                                            <span className="stat-p">P: {totalPresentes}</span>
                                            <span className="stat-f">F: {totalFaltas}</span>
                                        </div>
                                        <button className="btn-outline" onClick={() => aplicarDiaNoLancamento(loteVisualizado.turmaId, loteVisualizado.data)}>
                                            Lançar dia
                                        </button>
                                    </div>

                                    <div className="chamada-list">
                                        {loteVisualizado.alunos.length === 0 ? (
                                            <div style={{ padding: 10, fontSize: 11, color: "#64748b" }}>Nenhum estudante encontrado nesta data.</div>
                                        ) : (
                                            loteVisualizado.alunos.map((aluno) => (
                                                <div key={`${aluno.ordem}-${aluno.nome}`} className={`chamada-row ${aluno.status === "FALTA" ? "falta" : ""}`}>
                                                    <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>
                                                        <strong>{String(aluno.ordem).padStart(2, "0")}.</strong> {aluno.nome}
                                                    </span>
                                                    <span className={aluno.status === "FALTA" ? "status-f" : "status-p"}>{aluno.status === "FALTA" ? "FALTA" : "PRESENTE"}</span>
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
                    <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
                        <CheckCircle2 size={13} /> Histórico
                    </span>
                    {logs.length > 0 && (
                        <button onClick={() => setLogs([])} style={{ background: "transparent", border: "none", color: "#94a3b8", fontSize: 10, cursor: "pointer" }}>
                            Limpar
                        </button>
                    )}
                </div>
                <div className="log-list">
                    {logs.length === 0 && <span style={{ color: "#64748b" }}>Nenhuma ação executada ainda.</span>}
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
