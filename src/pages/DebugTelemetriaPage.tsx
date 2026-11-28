import { ArrowLeft, Bug, Circle, Download, FileCode2, FileJson, Square, Trash2 } from "lucide-react";
import React, { useEffect, useState } from "react";
import styled, { keyframes } from "styled-components";
import { ButtonOutline, Card, CardTitle } from "../styles/GlobalStyles";
import { EventoTelemetriaSIAP, SessaoTelemetriaSIAP } from "../types";

interface DebugTelemetriaPageProps {
    onVoltar: () => void;
    onLog: (msg: string) => void;
}

const STORAGE_TELEMETRIA_KEY = "siap_telemetria_sessao_v1";

const pulse = keyframes`
    0% { opacity: 1; }
    50% { opacity: 0.35; }
    100% { opacity: 1; }
`;

const RecBadge = styled.span<{ $gravando: boolean }>`
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 10.5px;
    font-weight: 700;
    padding: 2px 8px;
    border-radius: 99px;
    background: ${(props) => (props.$gravando ? "#fee2e2" : "#f1f5f9")};
    color: ${(props) => (props.$gravando ? "#b91c1c" : "#475569")};
    border: 1px solid ${(props) => (props.$gravando ? "#fca5a5" : "#cbd5e1")};

    svg {
        animation: ${(props) => (props.$gravando ? pulse : "none")} 1.1s infinite;
    }
`;

const InfoText = styled.p`
    font-size: 11px;
    color: #475569;
    line-height: 1.4;
    margin: 0 0 9px 0;
`;

const StatsRow = styled.div`
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6px;
    margin-bottom: 9px;
`;

const StatBox = styled.div`
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 7px;
    padding: 6px;
    text-align: center;
`;

const StatNum = styled.div`
    font-size: 14px;
    font-weight: 800;
    color: #0f172a;
`;

const StatLbl = styled.div`
    font-size: 9.5px;
    color: #64748b;
    text-transform: uppercase;
    font-weight: 700;
`;

const BtnGravar = styled.button`
    width: 100%;
    background: #dc2626;
    color: #fff;
    border: none;
    padding: 10px;
    border-radius: 8px;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    box-shadow: 0 2px 4px rgba(220, 38, 38, 0.25);

    &:hover:not(:disabled) {
        background: #b91c1c;
    }

    &:disabled {
        opacity: 0.6;
        cursor: not-allowed;
    }
`;

const BtnParar = styled.button`
    width: 100%;
    background: #0f172a;
    color: #fff;
    border: none;
    padding: 10px;
    border-radius: 8px;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 7px;

    &:hover:not(:disabled) {
        background: #1e293b;
    }

    &:disabled {
        opacity: 0.6;
        cursor: not-allowed;
    }
`;

const ExportGrid = styled.div`
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
    margin-top: 8px;
`;

const BtnExport = styled.button`
    background: #eff6ff;
    color: #1d4ed8;
    border: 1px solid #bfdbfe;
    padding: 7px 6px;
    border-radius: 7px;
    font-size: 11px;
    font-weight: 700;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 5px;

    &:hover {
        background: #dbeafe;
    }
`;

const EventFeed = styled.div`
    max-height: 195px;
    overflow-y: auto;
    border: 1px solid #e2e8f0;
    border-radius: 7px;
    background: #f8fafc;
    padding: 6px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-family: monospace;
    font-size: 10.5px;
`;

const EventRow = styled.div`
    background: #fff;
    border: 1px solid #e2e8f0;
    border-radius: 5px;
    padding: 4px 6px;
    display: flex;
    flex-direction: column;
    gap: 2px;
`;

const EventTop = styled.div`
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 6px;
`;

const TipoTag = styled.span<{ $tipo: EventoTelemetriaSIAP["tipo"] }>`
    font-weight: 800;
    font-size: 9.5px;
    padding: 1px 5px;
    border-radius: 4px;
    background: ${(props) => (props.$tipo === "FETCH" || props.$tipo === "XHR" || props.$tipo === "POSTBACK_ASPNET" ? "#dbeafe" : props.$tipo === "CLICK" || props.$tipo === "CHANGE" || props.$tipo === "SUBMIT" ? "#fef3c7" : props.$tipo === "SNAPSHOT_HTML" || props.$tipo === "NAVEGACAO" ? "#f3e8ff" : "#e2e8f0")};
    color: ${(props) => (props.$tipo === "FETCH" || props.$tipo === "XHR" || props.$tipo === "POSTBACK_ASPNET" ? "#1e40af" : props.$tipo === "CLICK" || props.$tipo === "CHANGE" || props.$tipo === "SUBMIT" ? "#92400e" : props.$tipo === "SNAPSHOT_HTML" || props.$tipo === "NAVEGACAO" ? "#6b21a8" : "#334155")};
`;

function escaparHtml(str: string): string {
    return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function baixarArquivo(conteudo: string, nomeArquivo: string, mimeType: string) {
    const blob = new Blob([conteudo], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = nomeArquivo;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function gerarRelatorioHtmlCompleto(sessao: SessaoTelemetriaSIAP): string {
    const linhasEventos = sessao.eventos
        .map(
            (ev) => `
        <tr>
            <td><strong>#${ev.id}</strong></td>
            <td>+${ev.deltaMs}ms${ev.duracaoMs !== undefined ? ` <span class="badge-dur">(resp: ${ev.duracaoMs}ms)</span>` : ""}</td>
            <td><span class="tag">${escaparHtml(ev.tipo)}</span></td>
            <td><code>${escaparHtml(ev.alvo || "-")}</code></td>
            <td><pre>${escaparHtml(JSON.stringify(ev.detalhes, null, 2))}</pre></td>
        </tr>`,
        )
        .join("\n");

    const blocosSnapshots = sessao.snapshotsHtml
        .map(
            (snap) => `
        <details class="snap-box">
            <summary><strong>${escaparHtml(snap.id)}</strong> — ${escaparHtml(snap.motivo)} | <code>${escaparHtml(snap.url)}</code> (${snap.html.length.toLocaleString("pt-BR")} bytes)</summary>
            <textarea readonly rows="18">${escaparHtml(snap.html)}</textarea>
        </details>`,
        )
        .join("\n");

    return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8" />
<title>Diagnóstico SIAP - ${escaparHtml(sessao.iniciadaEm)}</title>
<style>
    body { font-family: Inter, system-ui, sans-serif; background: #f8fafc; color: #0f172a; margin: 20px; }
    h1 { margin: 0 0 6px 0; font-size: 20px; }
    .meta { background: #fff; border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; margin-bottom: 18px; font-size: 13px; }
    table { width: 100%; border-collapse: collapse; background: #fff; font-size: 12px; margin-bottom: 24px; }
    th, td { border: 1px solid #cbd5e1; padding: 7px 9px; text-align: left; vertical-align: top; }
    th { background: #0f172a; color: #fff; position: sticky; top: 0; }
    pre { margin: 0; white-space: pre-wrap; word-break: break-word; max-height: 220px; overflow: auto; font-size: 11px; background: #f1f5f9; padding: 6px; border-radius: 4px; }
    .tag { background: #dbeafe; color: #1e40af; font-weight: 700; padding: 2px 6px; border-radius: 4px; font-size: 11px; }
    .badge-dur { background: #dcfce7; color: #166534; font-weight: 700; padding: 1px 5px; border-radius: 4px; font-size: 11px; }
    .snap-box { background: #fff; border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px; margin-bottom: 10px; }
    .snap-box summary { cursor: pointer; font-size: 13px; }
    textarea { width: 100%; margin-top: 8px; font-family: monospace; font-size: 11px; background: #0f172a; color: #e2e8f0; padding: 10px; border-radius: 6px; box-sizing: border-box; }
</style>
</head>
<body>
    <h1>Relatório de Telemetria & DOM - SIAP / SIGRA</h1>
    <div class="meta">
        <div><strong>Início:</strong> ${escaparHtml(sessao.iniciadaEm)} | <strong>Fim:</strong> ${escaparHtml(sessao.finalizadaEm || "Em andamento")} | <strong>Duração Total:</strong> ${sessao.duracaoTotalMs ?? 0}ms</div>
        <div><strong>URL Inicial:</strong> ${escaparHtml(sessao.urlInicial)}</div>
        <div><strong>Totais:</strong> ${sessao.eventos.length} evento(s) | ${sessao.snapshotsHtml.length} snapshot(s) HTML completo(s)</div>
    </div>

    <h2>1. Snapshots Completos de HTML (${sessao.snapshotsHtml.length})</h2>
    ${blocosSnapshots}

    <h2>2. Linha do Tempo de Eventos, Postbacks e Rede (${sessao.eventos.length})</h2>
    <table>
        <thead>
            <tr>
                <th>#</th>
                <th>Tempo</th>
                <th>Tipo</th>
                <th>Alvo / URL</th>
                <th>Detalhes / Payloads</th>
            </tr>
        </thead>
        <tbody>
            ${linhasEventos}
        </tbody>
    </table>
</body>
</html>`;
}

export const DebugTelemetriaPage: React.FC<DebugTelemetriaPageProps> = ({ onVoltar, onLog }) => {
    const [sessao, setSessao] = useState<SessaoTelemetriaSIAP | null>(null);
    const [ocupado, setOcupado] = useState(false);

    const carregarStatus = async () => {
        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (tab?.id) {
                const res = await chrome.tabs.sendMessage(tab.id, { acao: "TELEMETRIA_STATUS" });
                if (res?.ok && res.dados) {
                    setSessao(res.dados as SessaoTelemetriaSIAP);
                    return;
                }
            }
        } catch {
            // Fallback para storage caso a aba tenha trocado
        }
        const stored = await chrome.storage.local.get(STORAGE_TELEMETRIA_KEY);
        if (stored[STORAGE_TELEMETRIA_KEY]) {
            setSessao(stored[STORAGE_TELEMETRIA_KEY] as SessaoTelemetriaSIAP);
        }
    };

    useEffect(() => {
        carregarStatus();
        const id = window.setInterval(carregarStatus, 1000);
        return () => window.clearInterval(id);
    }, []);

    const exportarSessao = (dados: SessaoTelemetriaSIAP) => {
        const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
        baixarArquivo(JSON.stringify(dados, null, 2), `siap-telemetria-${stamp}.json`, "application/json");
        baixarArquivo(gerarRelatorioHtmlCompleto(dados), `siap-telemetria-${stamp}.html`, "text/html;charset=utf-8");
        onLog(`📦 Telemetria exportada (${dados.eventos.length} eventos e ${dados.snapshotsHtml.length} HTMLs).`);
    };

    const iniciarCaptura = async () => {
        setOcupado(true);
        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (!tab?.id) throw new Error("Nenhuma aba ativa encontrada.");

            await chrome.runtime.sendMessage({
                acao: "ATIVAR_HOOK_REDE_MAIN",
                payload: { tabId: tab.id },
            });

            const res = await chrome.tabs.sendMessage(tab.id, { acao: "TELEMETRIA_INICIAR" });
            if (!res?.ok) throw new Error(res?.erro || "Falha ao iniciar captura no SIAP.");

            setSessao(res.dados as SessaoTelemetriaSIAP);
            onLog("🐞 Captura de eventos e HTML iniciada! Execute as ações no SIAP.");
        } catch (err: any) {
            onLog(`Erro telemetria: ${err.message}`);
        } finally {
            setOcupado(false);
        }
    };

    const pararEExportar = async () => {
        setOcupado(true);
        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            let dadosFinais: SessaoTelemetriaSIAP | null = null;

            if (tab?.id) {
                await chrome.runtime
                    .sendMessage({
                        acao: "DESATIVAR_HOOK_REDE_MAIN",
                        payload: { tabId: tab.id },
                    })
                    .catch(() => {});

                try {
                    const res = await chrome.tabs.sendMessage(tab.id, { acao: "TELEMETRIA_PARAR" });
                    if (res?.ok && res.dados) {
                        dadosFinais = res.dados as SessaoTelemetriaSIAP;
                    }
                } catch {
                    // Fallback para storage abaixo
                }
            }

            if (!dadosFinais) {
                const stored = await chrome.storage.local.get(STORAGE_TELEMETRIA_KEY);
                dadosFinais = (stored[STORAGE_TELEMETRIA_KEY] as SessaoTelemetriaSIAP) || sessao;
                if (dadosFinais) {
                    dadosFinais.ativa = false;
                    dadosFinais.finalizadaEm = new Date().toISOString();
                    await chrome.storage.local.set({ [STORAGE_TELEMETRIA_KEY]: dadosFinais });
                }
            }

            if (dadosFinais) {
                setSessao(dadosFinais);
                exportarSessao(dadosFinais);
            } else {
                onLog("Nenhuma sessão de telemetria encontrada para exportar.");
            }
        } catch (err: any) {
            onLog(`Erro ao parar telemetria: ${err.message}`);
        } finally {
            setOcupado(false);
        }
    };

    const limparSessao = async () => {
        await chrome.storage.local.remove(STORAGE_TELEMETRIA_KEY);
        setSessao(null);
        onLog("Dados de diagnóstico limpos.");
    };

    const gravando = Boolean(sessao?.ativa);
    const totalEventos = sessao?.eventos.length ?? 0;
    const totalSnaps = sessao?.snapshotsHtml.length ?? 0;
    const totalRede = sessao?.eventos.filter((e) => e.tipo === "FETCH" || e.tipo === "XHR" || e.tipo === "POSTBACK_ASPNET").length ?? 0;
    const ultimosEventos = (sessao?.eventos || []).slice(-30).reverse();

    return (
        <Card>
            <CardTitle>
                <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <Bug size={14} color="#dc2626" /> Diagnóstico & Captura SIAP
                </span>
                <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                    <RecBadge $gravando={gravando}>
                        <Circle size={8} fill={gravando ? "#dc2626" : "#64748b"} />
                        {gravando ? "GRAVANDO" : "PARADO"}
                    </RecBadge>
                    <ButtonOutline onClick={onVoltar} title="Voltar para as abas principais">
                        <ArrowLeft size={12} /> Voltar
                    </ButtonOutline>
                </div>
            </CardTitle>

            <InfoText>
                Grave suas ações na página de <strong>Validação de Aulas</strong> (ou qualquer tela do SIAP). Captura cliques, mudanças de campos, requisições AJAX/Postbacks, tempos de resposta e snapshots completos do HTML.
            </InfoText>

            <StatsRow>
                <StatBox>
                    <StatNum>{totalEventos}</StatNum>
                    <StatLbl>Eventos</StatLbl>
                </StatBox>
                <StatBox>
                    <StatNum>{totalRede}</StatNum>
                    <StatLbl>Rede/Postback</StatLbl>
                </StatBox>
                <StatBox>
                    <StatNum>{totalSnaps}</StatNum>
                    <StatLbl>HTMLs Salvos</StatLbl>
                </StatBox>
            </StatsRow>

            {!gravando ? (
                <BtnGravar onClick={iniciarCaptura} disabled={ocupado}>
                    <Circle size={13} fill="#fff" /> Iniciar Captura no SIAP
                </BtnGravar>
            ) : (
                <BtnParar onClick={pararEExportar} disabled={ocupado}>
                    <Square size={13} fill="#fff" /> Parar e Exportar (JSON + HTML)
                </BtnParar>
            )}

            {sessao && !gravando && totalEventos > 0 && (
                <ExportGrid>
                    <BtnExport
                        onClick={() => {
                            const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
                            baixarArquivo(JSON.stringify(sessao, null, 2), `siap-telemetria-${stamp}.json`, "application/json");
                        }}
                    >
                        <FileJson size={13} /> Baixar JSON
                    </BtnExport>
                    <BtnExport
                        onClick={() => {
                            const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
                            baixarArquivo(gerarRelatorioHtmlCompleto(sessao), `siap-telemetria-${stamp}.html`, "text/html;charset=utf-8");
                        }}
                    >
                        <FileCode2 size={13} /> Baixar HTML
                    </BtnExport>
                </ExportGrid>
            )}

            {sessao && totalEventos > 0 && (
                <div style={{ marginTop: 10 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                        <span style={{ fontSize: 10.5, fontWeight: 700, color: "#475569" }}>Últimos eventos observados ({totalEventos}):</span>
                        {!gravando && (
                            <ButtonOutline onClick={limparSessao} style={{ padding: "2px 6px", fontSize: 10 }}>
                                <Trash2 size={10} /> Limpar
                            </ButtonOutline>
                        )}
                    </div>
                    <EventFeed>
                        {ultimosEventos.map((ev) => (
                            <EventRow key={ev.id}>
                                <EventTop>
                                    <TipoTag $tipo={ev.tipo}>
                                        #{ev.id} {ev.tipo}
                                    </TipoTag>
                                    <span style={{ color: "#64748b", fontSize: 9.5 }}>
                                        +{ev.deltaMs}ms{ev.duracaoMs !== undefined ? ` • ${ev.duracaoMs}ms` : ""}
                                    </span>
                                </EventTop>
                                {ev.alvo && <div style={{ color: "#0f172a", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ev.alvo}</div>}
                            </EventRow>
                        ))}
                    </EventFeed>
                </div>
            )}

            {sessao && !gravando && (
                <div style={{ marginTop: 8, display: "flex", justifyContent: "flex-end" }}>
                    <ButtonOutline onClick={() => exportarSessao(sessao)}>
                        <Download size={11} /> Exportar Pacote Completo Novamente
                    </ButtonOutline>
                </div>
            )}
        </Card>
    );
};
