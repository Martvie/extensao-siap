import { Calendar, CheckCircle2, Play, RefreshCw, Settings, ShieldAlert } from "lucide-react";
import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import { ContextoPaginaSIAP, LoteFrequenciaDia, validarDataNaoFutura } from "./types";

const estilos = `
  :root { font-family: Inter, system-ui, sans-serif; font-size: 14px; color: #1e293b; background: #f8fafc; }
  body { margin: 0; padding: 0; }
  .container { padding: 12px; display: flex; flex-direction: column; gap: 12px; }
  .header { display: flex; justify-content: space-between; align-items: center; background: #0f172a; color: #fff; padding: 12px; border-radius: 8px; }
  .header h1 { font-size: 16px; margin: 0 0 2px 0; }
  .badge { font-size: 11px; color: #4ade80; }
  .actions { display: flex; gap: 6px; }
  .btn-icon { background: #1e293b; border: 1px solid #334155; color: #e2e8f0; padding: 6px; border-radius: 6px; cursor: pointer; display: flex; }
  .btn-icon:hover { background: #334155; }
  .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; box-shadow: 0 1px 2px rgba(0,0,0,0.04); }
  .row { display: flex; justify-content: space-between; align-items: center; padding: 4px 0; font-size: 13px; }
  .alert { display: flex; gap: 10px; background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; padding: 10px; border-radius: 8px; font-size: 12px; }
  .alert p { margin: 2px 0 0 0; }
  .controls { display: flex; flex-direction: column; gap: 10px; }
  .label { display: flex; align-items: center; gap: 6px; font-weight: 600; font-size: 12px; }
  select, input[type="url"], input[type="number"] { padding: 7px; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 13px; width: 100%; box-sizing: border-box; }
  .switch { display: flex; align-items: center; gap: 8px; font-size: 13px; cursor: pointer; }
  .btn-primary { margin-top: 4px; background: #2563eb; color: #fff; border: none; padding: 10px; border-radius: 6px; font-weight: 600; cursor: pointer; display: flex; justify-content: center; align-items: center; gap: 8px; }
  .btn-primary:hover:not(:disabled) { background: #1d4ed8; }
  .btn-primary:disabled { background: #94a3b8; cursor: not-allowed; }
  .btn-sec { margin-top: 8px; background: #0f172a; color: #fff; border: none; padding: 8px; border-radius: 6px; cursor: pointer; width: 100%; }
  .log-box { background: #0f172a; color: #e2e8f0; }
  .log-head { display: flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; color: #94a3b8; margin-bottom: 8px; }
  .log-list { max-height: 150px; overflow-y: auto; display: flex; flex-direction: column; gap: 4px; font-family: monospace; font-size: 11px; }
  .log-item { border-bottom: 1px solid #1e293b; padding-bottom: 3px; }
`;

function App() {
    const [contexto, setContexto] = useState<ContextoPaginaSIAP | null>(null);
    const [diasDisponiveis, setDiasDisponiveis] = useState<string[]>([]);
    const [dataAlvo, setDataAlvo] = useState("");
    const [autoSave, setAutoSave] = useState(false);
    const [modoSequencial, setModoSequencial] = useState(false);
    const [delaySegundos, setDelaySegundos] = useState(3);
    const [executando, setExecutando] = useState(false);
    const [logs, setLogs] = useState<string[]>([]);
    const [apiUrl, setApiUrl] = useState("");
    const [mostrarConfig, setMostrarConfig] = useState(false);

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

    const sincronizar = async (forcarRefresh = false) => {
        try {
            const ctx = await enviarAbaAtiva<ContextoPaginaSIAP>("LER_CONTEXTO_SIAP");
            setContexto(ctx);
            setDataAlvo(ctx.dataSelecionada);
            addLog(`Turma: ${ctx.turma} (${ctx.alunosNaTela.length} alunos na tela).`);

            const resDias = await chrome.runtime.sendMessage({
                acao: "BUSCAR_DIAS_DISPONIVEIS",
                payload: { turmaId: ctx.turma, forcarRefresh },
            });

            if (resDias?.ok) {
                const validos = (resDias.dados as string[]).filter(validarDataNaoFutura);
                setDiasDisponiveis(validos);
                addLog(`${validos.length} dia(s) válido(s) carregado(s).`);
            }
        } catch (err: any) {
            addLog(`Aviso: ${err.message}`);
        }
    };

    useEffect(() => {
        chrome.storage.local.get("sheets_api_url").then((r) => {
            if (r.sheets_api_url) setApiUrl(r.sheets_api_url);
        });
        sincronizar(false);
    }, []);

    const salvarConfig = async () => {
        await chrome.storage.local.set({ sheets_api_url: apiUrl.trim() });
        setMostrarConfig(false);
        addLog("URL do Google Sheets salva.");
        sincronizar(true);
    };

    const executar = async () => {
        if (!contexto) return;
        if (contexto.dataFuturaBloqueada || !validarDataNaoFutura(dataAlvo)) {
            addLog("BLOQUEADO: Data futura não permitida pelo SIAP.");
            return;
        }

        setExecutando(true);
        const fila = modoSequencial ? diasDisponiveis : [dataAlvo];

        try {
            for (let i = 0; i < fila.length; i++) {
                const dia = fila[i];
                addLog(`Processando ${dia} (${i + 1}/${fila.length})...`);

                const resLote = await chrome.runtime.sendMessage({
                    acao: "BUSCAR_LOTE_DIA",
                    payload: { turmaId: contexto.turma, data: dia },
                });
                if (!resLote?.ok) throw new Error(resLote?.erro || `Erro no lote de ${dia}`);

                const lote: LoteFrequenciaDia = resLote.dados;
                const res = await enviarAbaAtiva<{ preenchidos: number; naoEncontrados: string[] }>("PREENCHER_DIA_SIAP", { alunos: lote.alunos, autoSave });

                addLog(`${dia}: ${res.preenchidos} preenchido(s).`);
                if (res.naoEncontrados.length > 0) {
                    addLog(`Não encontrados no SIAP: ${res.naoEncontrados.join(", ")}`);
                }

                if (i < fila.length - 1) {
                    addLog(`Aguardando ${delaySegundos}s...`);
                    await new Promise((r) => setTimeout(r, delaySegundos * 1000));
                }
            }
            addLog(autoSave ? "Concluído e salvo!" : "Preenchido! Confira e clique em Salvar.");
        } catch (err: any) {
            addLog(`ERRO: ${err.message}`);
        } finally {
            setExecutando(false);
        }
    };

    const bloqueado = contexto?.dataFuturaBloqueada || (dataAlvo && !validarDataNaoFutura(dataAlvo));

    return (
        <div className="container">
            <style>{estilos}</style>

            <header className="header">
                <div>
                    <h1>SIAP Frequência</h1>
                    <span className="badge">● Extensão Ativa</span>
                </div>
                <div className="actions">
                    <button className="btn-icon" title="Atualizar Cache (4h)" onClick={() => sincronizar(true)}>
                        <RefreshCw size={16} />
                    </button>
                    <button className="btn-icon" title="Configurações" onClick={() => setMostrarConfig(!mostrarConfig)}>
                        <Settings size={16} />
                    </button>
                </div>
            </header>

            {mostrarConfig && (
                <div className="card">
                    <label className="label">URL Web App (Google Apps Script):</label>
                    <input type="url" placeholder="https://script.google.com/macros/s/..." value={apiUrl} onChange={(e) => setApiUrl(e.target.value)} style={{ marginTop: 6 }} />
                    <button className="btn-sec" onClick={salvarConfig}>
                        Salvar Conexão
                    </button>
                </div>
            )}

            <div className="card">
                <div className="row">
                    <span>Turma:</span>
                    <strong>{contexto?.turma || "Aguardando..."}</strong>
                </div>
                <div className="row">
                    <span>Data no SIAP:</span>
                    <strong>{contexto?.dataSelecionada || "--/--/----"}</strong>
                </div>
                <div className="row">
                    <span>Alunos na tela:</span>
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
                            {d} (Planilha)
                        </option>
                    ))}
                </select>

                <label className="switch">
                    <input type="checkbox" checked={autoSave} onChange={(e) => setAutoSave(e.target.checked)} disabled={executando} />
                    <span>Salvar automaticamente no SIAP</span>
                </label>

                <label className="switch">
                    <input type="checkbox" checked={modoSequencial} onChange={(e) => setModoSequencial(e.target.checked)} disabled={executando} />
                    <span>Modo Sequencial ({diasDisponiveis.length} dias)</span>
                </label>

                {modoSequencial && (
                    <div className="row">
                        <span>Intervalo (seg):</span>
                        <input type="number" min={1} max={30} value={delaySegundos} onChange={(e) => setDelaySegundos(Number(e.target.value))} style={{ width: 65 }} />
                    </div>
                )}

                <button className="btn-primary" disabled={executando || Boolean(bloqueado)} onClick={executar}>
                    <Play size={16} />
                    {executando ? "Sincronizando..." : "Validar e Preencher"}
                </button>
            </div>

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
