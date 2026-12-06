import { Bug, CheckCircle2, ClipboardList, Database, FlaskConical, GraduationCap, RefreshCw, Settings, Sparkles } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import ReactDOM from "react-dom/client";
import styled from "styled-components";
import { ConferirChamadaPage } from "./pages/ConferirChamadaPage";
import { DebugTelemetriaPage } from "./pages/DebugTelemetriaPage";
import { LancarPresencasPage, ProgressoLote } from "./pages/LancarPresencasPage";
import { PlanilhaPage } from "./pages/PlanilhaPage";
import { TurmasSiapPage } from "./pages/TurmasSiapPage";
import { SheetsService } from "./sheets-service";
import { ButtonOutline, Card, GlobalStyle, Label } from "./styles/GlobalStyles";
import { ContextoPaginaSIAP, LoteFrequenciaDia, normalizarTurma, TurmaPlanilhaResumo, validarDataNaoFutura } from "./types";

type AbaAtiva = "LANCAR" | "TURMAS_SIAP" | "PLANILHA" | "PRESENCAS" | "DEBUG";

interface StatusCalendarioSIAP {
    mesVisivel: string;
    diasComAulaNoMes: string[];
    diasNoMesAtual: string[];
    diasForaDoMesAtual: string[];
    diasJaLancados: string[];
    diasSemAulaNaPlanilha: string[];
}

const Container = styled.div`
    padding: 10px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    max-width: 100%;
`;

const Header = styled.header`
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 6px;
    background: #0f172a;
    color: #fff;
    padding: 10px;
    border-radius: 9px;

    h1 {
        font-size: 14px;
        margin: 0 0 2px 0;
        white-space: nowrap;
    }
`;

const HeaderBadge = styled.span<{ $variant: "ok" | "sim" | "warn" }>`
    font-size: 10.5px;
    display: block;
    font-weight: ${(props) => (props.$variant === "sim" ? 600 : 400)};
    color: ${(props) => (props.$variant === "sim" ? "#c084fc" : props.$variant === "ok" ? "#4ade80" : "#fbbf24")};
`;

const HeaderActions = styled.div`
    display: flex;
    gap: 4px;
    flex-shrink: 0;
`;

const ButtonIcon = styled.button<{ $active?: boolean }>`
    background: ${(props) => (props.$active ? "#7f1d1d" : "#1e293b")};
    border: 1px solid ${(props) => (props.$active ? "#ef4444" : "#334155")};
    color: #e2e8f0;
    padding: 5px;
    border-radius: 6px;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;

    &:hover {
        background: ${(props) => (props.$active ? "#991b1b" : "#334155")};
    }
`;

const SimBanner = styled.div`
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 6px;
    background: #f3e8ff;
    border: 1px solid #d8b4fe;
    color: #6b21a8;
    padding: 7px 9px;
    border-radius: 8px;
    font-size: 11.5px;
`;

const ButtonSec = styled.button`
    margin-top: 8px;
    background: #0f172a;
    color: #fff;
    border: none;
    padding: 8px;
    border-radius: 6px;
    cursor: pointer;
    width: 100%;
    font-weight: 600;
`;

const TabsNav = styled.nav`
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 3px;
    background: #e2e8f0;
    padding: 3px;
    border-radius: 8px;
`;

const TabButton = styled.button<{ $active: boolean }>`
    border: none;
    background: ${(props) => (props.$active ? "#fff" : "transparent")};
    padding: 6px 2px;
    border-radius: 6px;
    font-size: 10.5px;
    font-weight: 600;
    color: ${(props) => (props.$active ? "#0f172a" : "#475569")};
    box-shadow: ${(props) => (props.$active ? "0 1px 3px rgba(0, 0, 0, 0.1)" : "none")};
    cursor: pointer;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    line-height: 1.15;
    text-align: center;
    min-width: 0;
    overflow: hidden;
`;

const LogCard = styled(Card)`
    background: #0f172a;
    color: #e2e8f0;
`;

const LogHead = styled.div`
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 11px;
    font-weight: 600;
    color: #94a3b8;
    margin-bottom: 6px;
`;

const LogList = styled.div`
    max-height: 110px;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-family: monospace;
    font-size: 10.5px;
`;

const LogItem = styled.div`
    border-bottom: 1px solid #1e293b;
    padding-bottom: 3px;
    word-break: break-word;
`;

function App() {
    const [aba, setAba] = useState<AbaAtiva>("LANCAR");
    const [contexto, setContexto] = useState<ContextoPaginaSIAP | null>(null);
    const [diasDisponiveis, setDiasDisponiveis] = useState<string[]>([]);
    const [diasForaDoMesSIAP, setDiasForaDoMesSIAP] = useState<string[]>([]);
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
            setDiasForaDoMesSIAP([]);
            setDiasJaLancadosSIAP([]);
            setDiasSemAulaSIAP([]);
            return { mesVisivel: "", diasComAulaNoMes: [], diasNoMesAtual: [], diasForaDoMesAtual: [], diasJaLancados: [], diasSemAulaNaPlanilha: [] };
        }
        try {
            const status = await enviarAbaAtiva<StatusCalendarioSIAP>("INSPECIONAR_CALENDARIO_SIAP", { datas });
            setDiasForaDoMesSIAP(status?.diasForaDoMesAtual || []);
            setDiasJaLancadosSIAP(status?.diasJaLancados || []);
            setDiasSemAulaSIAP(status?.diasSemAulaNaPlanilha || []);
            return status || { mesVisivel: "", diasComAulaNoMes: [], diasNoMesAtual: [], diasForaDoMesAtual: [], diasJaLancados: [], diasSemAulaNaPlanilha: [] };
        } catch {
            setDiasForaDoMesSIAP([]);
            setDiasJaLancadosSIAP([]);
            setDiasSemAulaSIAP([]);
            return { mesVisivel: "", diasComAulaNoMes: [], diasNoMesAtual: datas, diasForaDoMesAtual: [], diasJaLancados: [], diasSemAulaNaPlanilha: [] };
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
            setDiasForaDoMesSIAP([]);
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

        const statusCalendario = isSim ? { mesVisivel: "", diasComAulaNoMes: validos, diasNoMesAtual: validos, diasForaDoMesAtual: [], diasJaLancados: [], diasSemAulaNaPlanilha: [] } : await inspecionarCalendarioNoSIAP(validos);

        const pendentesMesAtual = statusCalendario.diasNoMesAtual.filter((d) => !statusCalendario.diasJaLancados.includes(d) && !statusCalendario.diasSemAulaNaPlanilha.includes(d));

        if (dataTelaSIAP && statusCalendario.diasNoMesAtual.includes(dataTelaSIAP)) {
            setDataAlvo(dataTelaSIAP);
        } else if (pendentesMesAtual.length > 0) {
            setDataAlvo(pendentesMesAtual[pendentesMesAtual.length - 1]);
        } else if (statusCalendario.diasNoMesAtual.length > 0) {
            setDataAlvo(statusCalendario.diasNoMesAtual[statusCalendario.diasNoMesAtual.length - 1]);
        } else if (dataTelaSIAP) {
            setDataAlvo(dataTelaSIAP);
        } else if (validos.length > 0) {
            setDataAlvo(validos[validos.length - 1]);
        } else {
            setDataAlvo("");
        }

        const detalhes: string[] = [];
        if (pendentesMesAtual.length > 0) detalhes.push(`${pendentesMesAtual.length} pendente(s) no mês atual`);
        if (statusCalendario.diasJaLancados.length > 0) detalhes.push(`${statusCalendario.diasJaLancados.length} já lançado(s)`);
        if (statusCalendario.diasForaDoMesAtual.length > 0) detalhes.push(`${statusCalendario.diasForaDoMesAtual.length} em outro(s) mês(es)`);
        if (statusCalendario.diasSemAulaNaPlanilha.length > 0) detalhes.push(`${statusCalendario.diasSemAulaNaPlanilha.length} sem aula nesta matéria`);

        const sufixo = detalhes.length > 0 ? ` (${detalhes.join(", ")})` : "";
        addLog(`Turma "${alvo}": ${validos.length} dia(s) na planilha${sufixo}.`);

        if (statusCalendario.diasForaDoMesAtual.length > 0) {
            addLog(`📅 Atenção: ${statusCalendario.diasForaDoMesAtual.length} dia(s) da planilha estão em outro mês (${statusCalendario.diasForaDoMesAtual.join(", ")}). Troque o mês no calendário do SIAP para lançá-los.`);
        }
    };

    const sincronizarTudo = async (forcarRefresh = false) => {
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
                        setDiasForaDoMesSIAP([]);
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

    const diasPendentes = diasDisponiveis.filter((d) => !diasForaDoMesSIAP.includes(d) && !diasJaLancadosSIAP.includes(d) && !diasSemAulaSIAP.includes(d));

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
        if (!modoSequencial && diasForaDoMesSIAP.includes(dataAlvo)) {
            addLog(`BLOQUEADO: O dia ${dataAlvo} pertence a outro mês. Selecione o mês correspondente no calendário do SIAP.`);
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

        const statusAgora =
            modoSequencial && !modoSimulado
                ? await inspecionarCalendarioNoSIAP(diasDisponiveis)
                : {
                      mesVisivel: "",
                      diasComAulaNoMes: diasDisponiveis,
                      diasNoMesAtual: diasDisponiveis,
                      diasForaDoMesAtual: diasForaDoMesSIAP,
                      diasJaLancados: diasJaLancadosSIAP,
                      diasSemAulaNaPlanilha: diasSemAulaSIAP,
                  };

        const fila = modoSequencial ? statusAgora.diasNoMesAtual.filter((d) => !statusAgora.diasJaLancados.includes(d) && !statusAgora.diasSemAulaNaPlanilha.includes(d)) : [dataAlvo];

        if (modoSequencial && fila.length === 0) {
            if (statusAgora.diasForaDoMesAtual.length > 0) {
                addLog(`📅 Nenhum dia pendente no mês atual. Há ${statusAgora.diasForaDoMesAtual.length} dia(s) pendente(s) em outro mês (${statusAgora.diasForaDoMesAtual.join(", ")}). Troque o mês no calendário do SIAP.`);
            } else {
                addLog("✅ Todos os dias com aula desta matéria já estão lançados no SIAP!");
            }
            return;
        }

        setExecutando(true);
        executandoRef.current = true;
        const deveSalvarCadaDia = modoSequencial || autoSave;
        const turmaAlvo = contexto?.turma || turmaPresencaSel || "1A AGRO (Simulado)";

        if (modoSequencial) {
            if (statusAgora.diasForaDoMesAtual.length > 0) {
                addLog(`📅 Executando ${fila.length} dia(s) do mês atual. Outros ${statusAgora.diasForaDoMesAtual.length} dia(s) aguardam troca de mês no calendário (${statusAgora.diasForaDoMesAtual.join(", ")}).`);
            }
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

    const conectada = Boolean(apiUrl);

    return (
        <Container>
            <GlobalStyle />

            <Header>
                <div style={{ minWidth: 0 }}>
                    <h1>SIAP Frequência</h1>
                    {modoSimulado ? <HeaderBadge $variant="sim">● Modo Simulação</HeaderBadge> : conectada ? <HeaderBadge $variant="ok">● Planilha Conectada</HeaderBadge> : <HeaderBadge $variant="warn">● Configure a Planilha</HeaderBadge>}
                </div>
                <HeaderActions>
                    <ButtonIcon title="Diagnóstico / Capturar Eventos e HTML do SIAP" $active={aba === "DEBUG"} onClick={() => setAba(aba === "DEBUG" ? "LANCAR" : "DEBUG")}>
                        <Bug size={15} color={aba === "DEBUG" ? "#fca5a5" : "#94a3b8"} />
                    </ButtonIcon>
                    <ButtonIcon title={modoSimulado ? "Sair da Simulação" : "Testar com Dados Simulados"} onClick={alternarModoSimulado}>
                        <FlaskConical size={15} color={modoSimulado ? "#c084fc" : "#e2e8f0"} />
                    </ButtonIcon>
                    <ButtonIcon title="Forçar atualização da planilha e da tela" onClick={() => sincronizarTudo(true)}>
                        <RefreshCw size={15} />
                    </ButtonIcon>
                    <ButtonIcon title="Configurações da Planilha" onClick={() => setMostrarConfig(!mostrarConfig)}>
                        <Settings size={15} />
                    </ButtonIcon>
                </HeaderActions>
            </Header>

            {modoSimulado && (
                <SimBanner>
                    <span>
                        <strong>Simulador:</strong> dados de teste.
                    </span>
                    <ButtonOutline onClick={alternarModoSimulado}>Usar Real</ButtonOutline>
                </SimBanner>
            )}

            {mostrarConfig && (
                <Card>
                    <Label>Link da Planilha (Apps Script /exec):</Label>
                    <input type="url" placeholder="https://script.google.com/macros/s/.../exec" value={apiUrl} onChange={(e) => setApiUrl(e.target.value)} style={{ marginTop: 6 }} />
                    <ButtonSec onClick={salvarConfig}>Salvar Link</ButtonSec>
                    {urlBuildPadrao && apiUrl !== urlBuildPadrao && (
                        <ButtonOutline style={{ width: "100%", marginTop: 6, justifyContent: "center" }} onClick={restaurarUrlBuild}>
                            Restaurar Link Padrão
                        </ButtonOutline>
                    )}
                </Card>
            )}

            {aba !== "DEBUG" && (
                <TabsNav>
                    <TabButton $active={aba === "LANCAR"} onClick={() => setAba("LANCAR")}>
                        <Sparkles size={13} /> Lançar Presenças
                    </TabButton>
                    <TabButton $active={aba === "TURMAS_SIAP"} onClick={() => setAba("TURMAS_SIAP")}>
                        <GraduationCap size={13} /> Turmas (SIAP)
                    </TabButton>
                    <TabButton $active={aba === "PLANILHA"} onClick={() => setAba("PLANILHA")}>
                        <Database size={13} /> Planilha ({resumoPlanilha.length})
                    </TabButton>
                    <TabButton $active={aba === "PRESENCAS"} onClick={() => setAba("PRESENCAS")}>
                        <ClipboardList size={13} /> Conferir Chamada
                    </TabButton>
                </TabsNav>
            )}

            {aba === "DEBUG" && <DebugTelemetriaPage onVoltar={() => setAba("LANCAR")} onLog={addLog} />}

            {aba === "LANCAR" && <LancarPresencasPage contexto={contexto} modoSimulado={modoSimulado} diasDisponiveis={diasDisponiveis} diasPendentes={diasPendentes} diasJaLancadosSIAP={diasJaLancadosSIAP} diasSemAulaSIAP={diasSemAulaSIAP} dataAlvo={dataAlvo} setDataAlvo={setDataAlvo} autoSave={autoSave} setAutoSave={setAutoSave} modoSequencial={modoSequencial} selecionarModo={selecionarModo} delaySegundos={delaySegundos} setDelaySegundos={setDelaySegundos} executando={executando} progressoLote={progressoLote} executar={executar} />}

            {aba === "TURMAS_SIAP" && <TurmasSiapPage contexto={contexto} resumoPlanilha={resumoPlanilha} onRelerTela={() => sincronizarTudo(false)} onTrocarTurma={trocarTurmaNoSIAP} />}

            {aba === "PLANILHA" && <PlanilhaPage contexto={contexto} resumoPlanilha={resumoPlanilha} carregandoPlanilha={carregandoPlanilha} onAtualizar={() => carregarResumoPlanilha(true)} onAbrirDia={abrirNaAbaPresencas} />}

            {aba === "PRESENCAS" && <ConferirChamadaPage resumoPlanilha={resumoPlanilha} modoSimulado={modoSimulado} onAlternarSimulado={alternarModoSimulado} turmaPresencaSel={turmaPresencaSel} diaPresencaSel={diaPresencaSel} loteVisualizado={loteVisualizado} carregandoLote={carregandoLote} onCarregarChamada={carregarChamada} onAplicarDiaNoLancamento={aplicarDiaNoLancamento} />}

            <LogCard>
                <LogHead>
                    <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
                        <CheckCircle2 size={13} /> Histórico
                    </span>
                    {logs.length > 0 && (
                        <button onClick={() => setLogs([])} style={{ background: "transparent", border: "none", color: "#94a3b8", fontSize: 10, cursor: "pointer" }}>
                            Limpar
                        </button>
                    )}
                </LogHead>
                <LogList>
                    {logs.length === 0 && <span style={{ color: "#64748b" }}>Nenhuma ação executada ainda.</span>}
                    {logs.map((l, i) => (
                        <LogItem key={i}>{l}</LogItem>
                    ))}
                </LogList>
            </LogCard>
        </Container>
    );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
        <App />
    </React.StrictMode>,
);
