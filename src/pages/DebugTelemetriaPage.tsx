import { AlertTriangle, ArrowLeft, Bug, Circle, Download, FileCode2, FileJson, FileText, Square, Trash2 } from "lucide-react";
import React, { useEffect, useState } from "react";
import styled, { keyframes } from "styled-components";
import { ButtonOutline, Card, CardTitle } from "../styles/GlobalStyles";
import { SessaoTelemetriaSIAP } from "../types";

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
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 5px;
    margin-bottom: 9px;
`;

const StatBox = styled.div<{ $alerta?: boolean }>`
    background: ${(props) => (props.$alerta ? "#fef2f2" : "#f8fafc")};
    border: 1px solid ${(props) => (props.$alerta ? "#fecaca" : "#e2e8f0")};
    border-radius: 7px;
    padding: 6px 4px;
    text-align: center;
`;

const StatNum = styled.div<{ $alerta?: boolean }>`
    font-size: 13.5px;
    font-weight: 800;
    color: ${(props) => (props.$alerta ? "#b91c1c" : "#0f172a")};
`;

const StatLbl = styled.div`
    font-size: 9px;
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
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 5px;
    margin-top: 8px;
`;

const BtnExport = styled.button<{ $destaque?: boolean }>`
    background: ${(props) => (props.$destaque ? "#0f172a" : "#eff6ff")};
    color: ${(props) => (props.$destaque ? "#fff" : "#1d4ed8")};
    border: 1px solid ${(props) => (props.$destaque ? "#0f172a" : "#bfdbfe")};
    padding: 7px 5px;
    border-radius: 7px;
    font-size: 10.5px;
    font-weight: 700;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;

    &:hover {
        background: ${(props) => (props.$destaque ? "#1e293b" : "#dbeafe")};
    }
`;

const DiagBox = styled.div`
    margin-top: 8px;
    background: #fef2f2;
    border: 1px solid #fecaca;
    border-radius: 7px;
    padding: 7px 8px;
    font-size: 10px;
    color: #991b1b;
`;

const EventFeed = styled.div`
    max-height: 205px;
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

const TipoTag = styled.span<{ $tipo: string }>`
    font-weight: 800;
    font-size: 9.5px;
    padding: 1px 5px;
    border-radius: 4px;
    background: ${(props) => {
        if (["FETCH", "XHR", "POSTBACK_ASPNET", "RESPOSTA_SERVIDOR"].includes(props.$tipo)) return "#dbeafe";
        if (["CLICK", "CHANGE", "INPUT", "SUBMIT", "KEYDOWN", "MOUSEDOWN"].includes(props.$tipo)) return "#fef3c7";
        if (["SNAPSHOT_HTML", "NAVEGACAO", "ESTADO_DOM", "DISPARO_INTERACAO"].includes(props.$tipo)) return "#f3e8ff";
        if (["ERRO_JS", "ALERT_DIALOG", "VALIDACAO_FALHA"].includes(props.$tipo)) return "#fee2e2";
        if (["MOUSEMOVE", "WHEEL", "FOCUS", "BLUR"].includes(props.$tipo)) return "#f1f5f9";
        return "#e2e8f0";
    }};
    color: ${(props) => {
        if (["FETCH", "XHR", "POSTBACK_ASPNET", "RESPOSTA_SERVIDOR"].includes(props.$tipo)) return "#1e40af";
        if (["CLICK", "CHANGE", "INPUT", "SUBMIT", "KEYDOWN", "MOUSEDOWN"].includes(props.$tipo)) return "#92400e";
        if (["SNAPSHOT_HTML", "NAVEGACAO", "ESTADO_DOM", "DISPARO_INTERACAO"].includes(props.$tipo)) return "#6b21a8";
        if (["ERRO_JS", "ALERT_DIALOG", "VALIDACAO_FALHA"].includes(props.$tipo)) return "#b91c1c";
        if (["MOUSEMOVE", "WHEEL", "FOCUS", "BLUR"].includes(props.$tipo)) return "#475569";
        return "#334155";
    }};
`;

const TIPOS_REDE = new Set(["FETCH", "XHR", "POSTBACK_ASPNET", "RESPOSTA_SERVIDOR"]);
const TIPOS_ALERTA = new Set(["ERRO_JS", "ALERT_DIALOG", "VALIDACAO_FALHA"]);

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

function gerarRelatorioUnicoMarkdown(sessao: SessaoTelemetriaSIAP): string {
    const eventos = sessao.eventos || [];
    const snapshots = sessao.snapshotsHtml || [];
    const totalRede = eventos.filter((e) => TIPOS_REDE.has(e.tipo)).length;
    const totalInteracoes = eventos.filter((e) => ["CLICK", "CHANGE", "INPUT", "SUBMIT", "KEYDOWN", "MOUSEDOWN"].includes(e.tipo)).length;
    const totalMouse = eventos.filter((e) => ["MOUSEMOVE", "WHEEL"].includes(e.tipo)).length;
    const totalMutacoes = eventos.filter((e) => e.tipo === "DOM_MUTATION").length;
    const totalAlertas = eventos.filter((e) => TIPOS_ALERTA.has(e.tipo)).length;

    const linhas: string[] = ["# Super Telemetria Consolidada SIAP / SIGRA", "", "## Resumo da Sessão", `- **Início:** ${sessao.iniciadaEm}`, `- **Fim:** ${sessao.finalizadaEm || "Em andamento"}`, `- **Duração Total:** ${sessao.duracaoTotalMs ?? 0} ms`, `- **URL Inicial:** ${sessao.urlInicial}`, `- **Título Inicial:** ${sessao.tituloInicial}`, `- **Total de Eventos:** ${eventos.length}`, `- **Interações (Click/Change/Input/Submit/Key):** ${totalInteracoes}`, `- **Percurso do Mouse & Rolagem:** ${totalMouse}`, `- **Rede, Respostas e Postbacks:** ${totalRede}`, `- **Mutações de DOM:** ${totalMutacoes}`, `- **Alertas / Erros / Validações:** ${totalAlertas}`, `- **Snapshots HTML Completos:** ${snapshots.length}`, "", "## Linha do Tempo Completa (Interações, Mouse, Disparos, Respostas e Estados)"];

    for (const ev of eventos) {
        const dur = ev.duracaoMs !== undefined ? ` | duração: ${ev.duracaoMs} ms` : "";
        linhas.push("");
        linhas.push(`### #${ev.id} — \`${ev.tipo}\` (+${ev.deltaMs} ms${dur})`);
        linhas.push(`- **Timestamp:** ${ev.timestamp}`);
        linhas.push(`- **Alvo:** \`${ev.alvo || "-"}\``);
        linhas.push("```json");
        linhas.push(JSON.stringify(ev.detalhes, null, 2));
        linhas.push("```");
    }

    linhas.push("", "## Snapshots HTML Completos e Estado da Página");

    for (const snap of snapshots) {
        linhas.push("");
        linhas.push(`### ${snap.id} — ${snap.motivo}`);
        linhas.push(`- **Timestamp:** ${snap.timestamp}`);
        linhas.push(`- **URL:** ${snap.url}`);
        linhas.push(`- **Título:** ${snap.titulo}`);
        linhas.push(`- **Tamanho HTML:** ${snap.html.length} caracteres`);
        if ((snap as any).resumoEstado) {
            linhas.push("- **Resumo de Campos, Validação e Mensagens:**");
            linhas.push("```json");
            linhas.push(JSON.stringify((snap as any).resumoEstado, null, 2));
            linhas.push("```");
        }
        linhas.push("```html");
        linhas.push(snap.html);
        linhas.push("```");
    }

    return linhas.join("\n");
}

function gerarRelatorioHtmlCompleto(sessao: SessaoTelemetriaSIAP): string {
    const eventos = sessao.eventos || [];
    const snapshots = sessao.snapshotsHtml || [];

    const linhasEventos = eventos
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

    const blocosSnapshots = snapshots
        .map(
            (snap) => `
        <details class="snap-box">
            <summary><strong>${escaparHtml(snap.id)}</strong> — ${escaparHtml(snap.motivo)} | <code>${escaparHtml(snap.url)}</code> (${snap.html.length.toLocaleString("pt-BR")} bytes)</summary>
            ${(snap as any).resumoEstado ? `<pre>${escaparHtml(JSON.stringify((snap as any).resumoEstado, null, 2))}</pre>` : ""}
            <textarea readonly rows="18">${escaparHtml(snap.html)}</textarea>
        </details>`,
        )
        .join("\n");

    return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8" />
<title>Super Telemetria SIAP - ${escaparHtml(sessao.iniciadaEm)}</title>
<style>
    body { font-family: Inter, system-ui, sans-serif; background: #f8fafc; color: #0f172a; margin: 20px; }
    h1 { margin: 0 0 6px 0; font-size: 20px; }
    .meta { background: #fff; border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; margin-bottom: 18px; font-size: 13px; }
    table { width: 100%; border-collapse: collapse; background: #fff; font-size: 12px; margin-bottom: 24px; }
    th, td { border: 1px solid #cbd5e1; padding: 7px 9px; text-align: left; vertical-align: top; }
    th { background: #0f172a; color: #fff; position: sticky; top: 0; }
    pre { margin: 0 0 8px 0; white-space: pre-wrap; word-break: break-word; max-height: 240px; overflow: auto; font-size: 11px; background: #f1f5f9; padding: 6px; border-radius: 4px; }
    .tag { background: #dbeafe; color: #1e40af; font-weight: 700; padding: 2px 6px; border-radius: 4px; font-size: 11px; }
    .badge-dur { background: #dcfce7; color: #166534; font-weight: 700; padding: 1px 5px; border-radius: 4px; font-size: 11px; }
    .snap-box { background: #fff; border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px; margin-bottom: 10px; }
    .snap-box summary { cursor: pointer; font-size: 13px; }
    textarea { width: 100%; margin-top: 8px; font-family: monospace; font-size: 11px; background: #0f172a; color: #e2e8f0; padding: 10px; border-radius: 6px; box-sizing: border-box; }
</style>
</head>
<body>
    <h1>Relatório de Super Telemetria & DOM - SIAP / SIGRA</h1>
    <div class="meta">
        <div><strong>Início:</strong> ${escaparHtml(sessao.iniciadaEm)} | <strong>Fim:</strong> ${escaparHtml(sessao.finalizadaEm || "Em andamento")} | <strong>Duração Total:</strong> ${sessao.duracaoTotalMs ?? 0}ms</div>
        <div><strong>URL Inicial:</strong> ${escaparHtml(sessao.urlInicial)}</div>
        <div><strong>Totais:</strong> ${eventos.length} evento(s) | ${snapshots.length} snapshot(s) HTML completo(s)</div>
    </div>

    <h2>1. Snapshots Completos de HTML e Estado (${snapshots.length})</h2>
    ${blocosSnapshots}

    <h2>2. Linha do Tempo Completa (${eventos.length})</h2>
    <table>
        <thead>
            <tr>
                <th>#</th>
                <th>Tempo</th>
                <th>Tipo</th>
                <th>Alvo / URL</th>
                <th>Detalhes / Disparos / Respostas</th>
            </tr>
        </thead>
        <tbody>
            ${linhasEventos}
        </tbody>
    </table>
</body>
</html>`;
}

/**
 * Coletor injetado diretamente na página alvo caso o content script padrão não esteja respondendo,
 * garantindo captura de HTML completo, mouse, disparos, mutações de DOM e rede/respostas.
 */
function executarColetorEmPagina(acao: "INICIAR" | "PARAR" | "STATUS", storageKey: string) {
    const w = window as any;

    const seletorCurto = (el: Element | null): string => {
        if (!el || !(el instanceof Element)) return "";
        if (el.id) return `#${el.id}`;
        const parts: string[] = [];
        let curr: Element | null = el;
        let depth = 0;
        while (curr && curr.nodeType === 1 && depth < 4) {
            let tag = curr.tagName.toLowerCase();
            const nameAttr = curr.getAttribute("name");
            if (nameAttr) {
                tag += `[name="${nameAttr}"]`;
            } else if (typeof curr.className === "string" && curr.className.trim()) {
                const classes = curr.className.trim().split(/\s+/).slice(0, 2);
                if (classes.length) tag += "." + classes.join(".");
            }
            parts.unshift(tag);
            curr = curr.parentElement;
            depth++;
        }
        return parts.join(" > ");
    };

    const coletarResumoEstado = () => {
        const campos: Array<Record<string, any>> = [];
        const nodes = Array.from(document.querySelectorAll("input, select, textarea, button")).slice(0, 260);
        for (const el of nodes) {
            const h = el as any;
            const rect = el.getBoundingClientRect();
            const visivel = rect.width > 0 && rect.height > 0 && getComputedStyle(el).visibility !== "hidden";
            const item: Record<string, any> = {
                seletor: seletorCurto(el),
                tag: el.tagName.toLowerCase(),
                type: h.type || undefined,
                disabled: Boolean(h.disabled),
                readOnly: Boolean(h.readOnly),
                visivel,
            };
            if (el.tagName === "INPUT" && h.type === "hidden") {
                if (el.id === "__VIEWSTATE" || el.id === "__EVENTVALIDATION") {
                    item.valorTamanho = String(h.value || "").length;
                } else {
                    item.value = h.value;
                }
            } else if (el.tagName === "SELECT") {
                item.selectedIndex = h.selectedIndex;
                item.value = h.value;
                item.selectedText = h.options?.[h.selectedIndex]?.text ?? null;
            } else if (el.tagName === "INPUT" && (h.type === "checkbox" || h.type === "radio")) {
                item.checked = Boolean(h.checked);
                item.value = h.value;
            } else if ("value" in h) {
                item.value = h.value;
            } else {
                item.texto = String(el.textContent || "")
                    .trim()
                    .slice(0, 80);
            }
            if (typeof h.checkValidity === "function" && !h.checkValidity()) {
                item.validoHtml5 = false;
                item.validationMessage = h.validationMessage;
            }
            campos.push(item);
        }

        const mensagensVisiveis: string[] = [];
        const candidatos = Array.from(document.querySelectorAll("[class*='erro' i], [class*='error' i], [class*='valid' i], [class*='alert' i], [class*='msg' i], [id*='lbl' i], [id*='msg' i], [id*='erro' i], span, div, p, li"));
        for (const el of candidatos) {
            if (el.children.length > 2) continue;
            const txt = String(el.textContent || "")
                .trim()
                .replace(/\s+/g, " ");
            if (!txt || txt.length > 240) continue;
            const r = el.getBoundingClientRect();
            if (r.width === 0 || r.height === 0) continue;
            if (/erro|inválid|inval|obrigatór|obrigator|validação|validacao|selecione|preencha|falha|sucesso|salvo|executad|bloque|atenç|atenc/i.test(txt)) {
                mensagensVisiveis.push(`[${seletorCurto(el)}] ${txt}`);
            }
        }

        return {
            url: location.href,
            title: document.title,
            scroll: { x: window.scrollX, y: window.scrollY },
            campos,
            mensagensVisiveis: Array.from(new Set(mensagensVisiveis)).slice(0, 80),
        };
    };

    const salvarStorage = (sessaoObj: any) => {
        try {
            if (typeof chrome !== "undefined" && chrome.storage?.local) {
                chrome.storage.local.set({ [storageKey]: sessaoObj });
            }
        } catch {
            // Ignora se não houver contexto de extensão
        }
    };

    if (acao === "STATUS") {
        return w.__SIAP_SUPER_TELEMETRIA__?.sessao || null;
    }

    if (acao === "PARAR") {
        const ctrl = w.__SIAP_SUPER_TELEMETRIA__;
        if (!ctrl) return null;
        ctrl.parar();
        salvarStorage(ctrl.sessao);
        return ctrl.sessao;
    }

    if (w.__SIAP_SUPER_TELEMETRIA__?.parar) {
        w.__SIAP_SUPER_TELEMETRIA__.parar();
    }

    const inicioMs = performance.now();
    let seqEv = 0;
    let seqSnap = 0;
    let ultimaInteracaoEvId: number | null = null;
    let ultimoMouseMs = 0;
    let ultimoMousePos = { x: -9999, y: -9999 };
    const cleanups: Array<() => void> = [];

    const sessao: any = {
        ativa: true,
        iniciadaEm: new Date().toISOString(),
        finalizadaEm: null,
        duracaoTotalMs: 0,
        urlInicial: location.href,
        tituloInicial: document.title,
        eventos: [],
        snapshotsHtml: [],
    };

    const registrar = (tipo: string, alvo: string, detalhes: Record<string, any> = {}, duracaoMs?: number) => {
        if (!sessao.ativa) return null;
        seqEv += 1;
        const ev: any = {
            id: seqEv,
            tipo,
            alvo,
            timestamp: new Date().toISOString(),
            deltaMs: Math.round(performance.now() - inicioMs),
            detalhes: {
                ...detalhes,
                ...(ultimaInteracaoEvId && tipo !== "MOUSEMOVE" ? { disparadoAposEventoId: ultimaInteracaoEvId } : {}),
            },
        };
        if (duracaoMs !== undefined) ev.duracaoMs = Math.round(duracaoMs);
        sessao.eventos.push(ev);
        if (["CLICK", "CHANGE", "SUBMIT", "KEYDOWN", "MOUSEDOWN"].includes(tipo)) {
            ultimaInteracaoEvId = ev.id;
        }
        return ev;
    };

    const snapshotHtml = (motivo: string) => {
        if (!sessao.ativa) return;
        seqSnap += 1;
        const resumo = coletarResumoEstado();
        const snap = {
            id: `SNAP_${seqSnap}`,
            motivo,
            timestamp: new Date().toISOString(),
            url: location.href,
            titulo: document.title,
            resumoEstado: resumo,
            html: document.documentElement.outerHTML,
        };
        sessao.snapshotsHtml.push(snap);
        registrar("SNAPSHOT_HTML", motivo, {
            snapshotId: snap.id,
            tamanhoHtml: snap.html.length,
            mensagensVisiveis: resumo.mensagensVisiveis,
        });
    };

    const on = (target: EventTarget, evt: string, fn: any, opts?: any) => {
        target.addEventListener(evt, fn, opts);
        cleanups.push(() => target.removeEventListener(evt, fn, opts));
    };

    on(
        document,
        "mousemove",
        (e: MouseEvent) => {
            const agora = performance.now();
            const dist = Math.hypot(e.clientX - ultimoMousePos.x, e.clientY - ultimoMousePos.y);
            if (agora - ultimoMouseMs < 85 && dist < 10) return;
            ultimoMouseMs = agora;
            ultimoMousePos = { x: e.clientX, y: e.clientY };
            const sob = document.elementFromPoint(e.clientX, e.clientY);
            registrar("MOUSEMOVE", seletorCurto(sob), {
                x: e.clientX,
                y: e.clientY,
                pageX: e.pageX,
                pageY: e.pageY,
                buttons: e.buttons,
                scrollX: window.scrollX,
                scrollY: window.scrollY,
            });
        },
        { capture: true, passive: true },
    );

    on(
        document,
        "mousedown",
        (e: MouseEvent) => {
            registrar("MOUSEDOWN", seletorCurto(e.target as Element), {
                x: e.clientX,
                y: e.clientY,
                button: e.button,
            });
        },
        { capture: true },
    );

    on(
        document,
        "click",
        (e: MouseEvent) => {
            const el = e.target as HTMLElement | null;
            const sel = seletorCurto(el);
            registrar("CLICK", sel, {
                x: e.clientX,
                y: e.clientY,
                texto: String(el?.innerText || el?.getAttribute("value") || "")
                    .trim()
                    .slice(0, 140),
                href: (el as HTMLAnchorElement)?.href || undefined,
                disabled: Boolean((el as any)?.disabled),
                onclickAttr: el?.getAttribute("onclick") || undefined,
            });
            snapshotHtml(`CLICK em ${sel}`);
        },
        { capture: true },
    );

    on(
        document,
        "change",
        (e: Event) => {
            const el = e.target as any;
            const sel = seletorCurto(el);
            registrar("CHANGE", sel, {
                tag: el?.tagName,
                type: el?.type,
                value: el?.value,
                checked: el?.checked,
                selectedText: el?.tagName === "SELECT" ? el.options?.[el.selectedIndex]?.text : undefined,
            });
            registrar("ESTADO_DOM", sel, coletarResumoEstado());
        },
        { capture: true },
    );

    on(
        document,
        "input",
        (e: Event) => {
            const el = e.target as any;
            registrar("INPUT", seletorCurto(el), { value: el?.value });
        },
        { capture: true },
    );

    on(
        document,
        "keydown",
        (e: KeyboardEvent) => {
            registrar("KEYDOWN", seletorCurto(e.target as Element), {
                key: e.key,
                code: e.code,
                ctrlKey: e.ctrlKey,
                altKey: e.altKey,
                shiftKey: e.shiftKey,
            });
        },
        { capture: true },
    );

    on(
        document,
        "submit",
        (e: Event) => {
            const form = e.target as HTMLFormElement | null;
            const sel = seletorCurto(form);
            const payload: Record<string, any> = {};
            if (form) {
                new FormData(form).forEach((v, k) => {
                    payload[k] = k === "__VIEWSTATE" || k === "__EVENTVALIDATION" ? `[len:${String(v).length}]` : v;
                });
            }
            registrar("SUBMIT", sel, { action: form?.action, method: form?.method, payload });
            snapshotHtml(`SUBMIT em ${sel}`);
        },
        { capture: true },
    );

    on(
        document,
        "invalid",
        (e: Event) => {
            const el = e.target as any;
            const sel = seletorCurto(el);
            registrar("VALIDACAO_FALHA", sel, {
                validationMessage: el?.validationMessage,
                value: el?.value,
            });
            snapshotHtml(`VALIDACAO_FALHA em ${sel}`);
        },
        { capture: true },
    );

    on(window, "error", (e: ErrorEvent) => {
        registrar("ERRO_JS", e.filename || "window.error", {
            message: e.message,
            lineno: e.lineno,
            colno: e.colno,
            stack: e.error?.stack,
        });
        snapshotHtml(`ERRO_JS: ${e.message}`);
    });

    on(window, "unhandledrejection", (e: PromiseRejectionEvent) => {
        registrar("ERRO_JS", "unhandledrejection", { reason: String(e.reason) });
    });

    const origAlert = window.alert.bind(window);
    window.alert = (msg?: any) => {
        registrar("ALERT_DIALOG", "window.alert", { mensagem: String(msg ?? "") });
        snapshotHtml(`ALERT: ${String(msg ?? "").slice(0, 80)}`);
        return origAlert(msg);
    };

    const origConfirm = window.confirm.bind(window);
    window.confirm = (msg?: any) => {
        const res = origConfirm(msg);
        registrar("ALERT_DIALOG", "window.confirm", { mensagem: String(msg ?? ""), resposta: res });
        return res;
    };

    const origPostBack = typeof w.__doPostBack === "function" ? w.__doPostBack.bind(w) : null;
    if (origPostBack) {
        w.__doPostBack = (eventTarget: string, eventArgument: string) => {
            registrar("POSTBACK_ASPNET", eventTarget || "__doPostBack", { eventTarget, eventArgument });
            snapshotHtml(`POSTBACK ${eventTarget}`);
            return origPostBack(eventTarget, eventArgument);
        };
    }

    const origFetch = window.fetch.bind(window);
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
        const t0 = performance.now();
        const url = typeof input === "string" ? input : (input as Request)?.url || String(input);
        const method = init?.method || (input as Request)?.method || "GET";
        registrar("FETCH", url, {
            method,
            bodyPreview: typeof init?.body === "string" ? init.body.slice(0, 1500) : init?.body ? "[FormData/Stream]" : null,
        });
        try {
            const resp = await origFetch(input, init);
            const clone = resp.clone();
            const textoResp = await clone.text().catch(() => "");
            registrar(
                "RESPOSTA_SERVIDOR",
                url,
                {
                    origem: "fetch",
                    status: resp.status,
                    ok: resp.ok,
                    bodyPreview: textoResp.slice(0, 3000),
                },
                performance.now() - t0,
            );
            snapshotHtml(`FETCH_RESP ${resp.status} ${url}`);
            return resp;
        } catch (err: any) {
            registrar("ERRO_JS", url, { origem: "fetch", erro: String(err?.message || err) }, performance.now() - t0);
            throw err;
        }
    };

    const origXhrOpen = XMLHttpRequest.prototype.open;
    const origXhrSend = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function (method: string, url: string | URL, ...rest: any[]) {
        (this as any).__telemetriaMeta = { method, url: String(url) };
        return (origXhrOpen as any).apply(this, [method, url, ...rest]);
    };
    XMLHttpRequest.prototype.send = function (body?: any) {
        const meta = (this as any).__telemetriaMeta || { method: "GET", url: "" };
        const t0 = performance.now();
        registrar("XHR", meta.url, {
            method: meta.method,
            bodyPreview: typeof body === "string" ? body.slice(0, 1500) : body ? "[FormData/Body]" : null,
        });
        this.addEventListener("loadend", () => {
            registrar(
                "RESPOSTA_SERVIDOR",
                meta.url,
                {
                    origem: "xhr",
                    status: this.status,
                    statusText: this.statusText,
                    bodyPreview: typeof this.responseText === "string" ? this.responseText.slice(0, 3000) : "[non-text]",
                },
                performance.now() - t0,
            );
            snapshotHtml(`XHR_RESP ${this.status} ${meta.url}`);
        });
        return (origXhrSend as any).apply(this, [body]);
    };

    let mutLote = 0;
    let mutTimer: number | null = null;
    const observer = new MutationObserver((mutations) => {
        mutLote += mutations.length;
        if (mutTimer !== null) return;
        mutTimer = window.setTimeout(() => {
            const qtd = mutLote;
            mutLote = 0;
            mutTimer = null;
            registrar("DOM_MUTATION", "document", {
                mutationsNoLote: qtd,
                resumo: coletarResumoEstado(),
            });
        }, 250);
    });
    observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        characterData: false,
    });

    snapshotHtml("INICIO_SESSAO");
    salvarStorage(sessao);

    const syncId = window.setInterval(() => {
        if (sessao.ativa) salvarStorage(sessao);
    }, 1200);

    const parar = () => {
        if (!sessao.ativa) return;
        snapshotHtml("FIM_SESSAO");
        sessao.ativa = false;
        sessao.finalizadaEm = new Date().toISOString();
        sessao.duracaoTotalMs = Math.round(performance.now() - inicioMs);
        for (const off of cleanups) off();
        observer.disconnect();
        if (mutTimer !== null) window.clearTimeout(mutTimer);
        window.clearInterval(syncId);
        window.alert = origAlert;
        window.confirm = origConfirm;
        if (origPostBack) w.__doPostBack = origPostBack;
        window.fetch = origFetch;
        XMLHttpRequest.prototype.open = origXhrOpen;
        XMLHttpRequest.prototype.send = origXhrSend;
        salvarStorage(sessao);
    };

    w.__SIAP_SUPER_TELEMETRIA__ = { sessao, parar };
    return sessao;
}

export const DebugTelemetriaPage: React.FC<DebugTelemetriaPageProps> = ({ onVoltar, onLog }) => {
    const [sessao, setSessao] = useState<SessaoTelemetriaSIAP | null>(null);
    const [ocupado, setOcupado] = useState(false);

    const rodarNaAba = async (acao: "INICIAR" | "PARAR" | "STATUS") => {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tab?.id) return null;

        const msgAcao = acao === "INICIAR" ? "TELEMETRIA_INICIAR" : acao === "PARAR" ? "TELEMETRIA_PARAR" : "TELEMETRIA_STATUS";

        try {
            const res = await chrome.tabs.sendMessage(tab.id, { acao: msgAcao });
            if (res?.ok && res.dados) {
                return res.dados as SessaoTelemetriaSIAP;
            }
        } catch {
            // Sem content script ativo; executa direto na página via scripting
        }

        if (chrome.scripting?.executeScript) {
            const injected = await chrome.scripting.executeScript({
                target: { tabId: tab.id, allFrames: false },
                func: executarColetorEmPagina,
                args: [acao, STORAGE_TELEMETRIA_KEY],
            });
            if (injected?.[0]?.result) {
                return injected[0].result as SessaoTelemetriaSIAP;
            }
        }
        return null;
    };

    const carregarStatus = async () => {
        try {
            const dados = await rodarNaAba("STATUS");
            if (dados) {
                setSessao(dados);
                return;
            }
        } catch {
            // Fallback para storage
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

    const exportarArquivoUnico = (dados: SessaoTelemetriaSIAP) => {
        const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
        baixarArquivo(gerarRelatorioUnicoMarkdown(dados), `siap-super-telemetria-${stamp}.md`, "text/markdown;charset=utf-8");
        onLog(`📦 Super arquivo exportado (${dados.eventos?.length ?? 0} eventos e ${dados.snapshotsHtml?.length ?? 0} HTMLs completos).`);
    };

    const iniciarCaptura = async () => {
        setOcupado(true);
        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (!tab?.id) throw new Error("Nenhuma aba ativa encontrada.");

            await chrome.runtime
                .sendMessage({
                    acao: "ATIVAR_HOOK_REDE_MAIN",
                    payload: { tabId: tab.id },
                })
                .catch(() => {});

            const dados = await rodarNaAba("INICIAR");
            if (!dados) throw new Error("Não foi possível iniciar a captura na aba ativa.");

            setSessao(dados);
            onLog("🐞 Captura iniciada! Faça o processo de salvar/validar aula e depois clique em Parar e Exportar.");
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
            if (tab?.id) {
                await chrome.runtime
                    .sendMessage({
                        acao: "DESATIVAR_HOOK_REDE_MAIN",
                        payload: { tabId: tab.id },
                    })
                    .catch(() => {});
            }

            let dadosFinais = await rodarNaAba("PARAR").catch(() => null);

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
                exportarArquivoUnico(dadosFinais);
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
        onLog("Dados de telemetria limpos.");
    };

    const gravando = Boolean(sessao?.ativa);
    const eventos = sessao?.eventos || [];
    const totalEventos = eventos.length;
    const totalSnaps = sessao?.snapshotsHtml?.length ?? 0;
    const totalRede = eventos.filter((e) => TIPOS_REDE.has(e.tipo)).length;
    const totalAlertas = eventos.filter((e) => TIPOS_ALERTA.has(e.tipo)).length;
    const ultimoAlerta = [...eventos].reverse().find((e) => TIPOS_ALERTA.has(e.tipo));
    const ultimosEventos = eventos.slice(-35).reverse();

    return (
        <Card>
            <CardTitle>
                <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <Bug size={14} color="#dc2626" /> Super Telemetria SIAP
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
                Inicie a captura, execute o fluxo na tela do SIAP e clique em <strong>Parar e Exportar</strong>. Tudo (HTML completo, mouse, disparos, respostas e mudanças) sai em um arquivo único <strong>.MD</strong>.
            </InfoText>

            <StatsRow>
                <StatBox>
                    <StatNum>{totalEventos}</StatNum>
                    <StatLbl>Eventos</StatLbl>
                </StatBox>
                <StatBox>
                    <StatNum>{totalRede}</StatNum>
                    <StatLbl>Rede/Resp</StatLbl>
                </StatBox>
                <StatBox>
                    <StatNum>{totalSnaps}</StatNum>
                    <StatLbl>HTMLs</StatLbl>
                </StatBox>
                <StatBox $alerta={totalAlertas > 0}>
                    <StatNum $alerta={totalAlertas > 0}>{totalAlertas}</StatNum>
                    <StatLbl>Alertas/Erros</StatLbl>
                </StatBox>
            </StatsRow>

            {ultimoAlerta && (
                <DiagBox>
                    <div style={{ display: "flex", alignItems: "center", gap: 4, fontWeight: 800, marginBottom: 2 }}>
                        <AlertTriangle size={12} /> Último alerta/bloqueio (#{ultimoAlerta.id} - {ultimoAlerta.tipo})
                    </div>
                    <div style={{ fontFamily: "monospace", wordBreak: "break-word" }}>{ultimoAlerta.alvo || JSON.stringify(ultimoAlerta.detalhes).slice(0, 180)}</div>
                </DiagBox>
            )}

            <div style={{ marginTop: 8 }}>
                {!gravando ? (
                    <BtnGravar onClick={iniciarCaptura} disabled={ocupado}>
                        <Circle size={13} fill="#fff" /> Iniciar Captura Completa
                    </BtnGravar>
                ) : (
                    <BtnParar onClick={pararEExportar} disabled={ocupado}>
                        <Square size={13} fill="#fff" /> Parar e Exportar (Arquivo Único .MD)
                    </BtnParar>
                )}
            </div>

            {sessao && !gravando && totalEventos > 0 && (
                <ExportGrid>
                    <BtnExport $destaque onClick={() => exportarArquivoUnico(sessao)}>
                        <FileText size={12} /> Único (.MD)
                    </BtnExport>
                    <BtnExport
                        onClick={() => {
                            const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
                            baixarArquivo(JSON.stringify(sessao, null, 2), `siap-super-telemetria-${stamp}.json`, "application/json");
                        }}
                    >
                        <FileJson size={12} /> JSON
                    </BtnExport>
                    <BtnExport
                        onClick={() => {
                            const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
                            baixarArquivo(gerarRelatorioHtmlCompleto(sessao), `siap-super-telemetria-${stamp}.html`, "text/html;charset=utf-8");
                        }}
                    >
                        <FileCode2 size={12} /> HTML
                    </BtnExport>
                </ExportGrid>
            )}

            {sessao && totalEventos > 0 && (
                <div style={{ marginTop: 10 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                        <span style={{ fontSize: 10.5, fontWeight: 700, color: "#475569" }}>Últimos eventos ({totalEventos}):</span>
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
                    <ButtonOutline onClick={() => exportarArquivoUnico(sessao)}>
                        <Download size={11} /> Baixar Arquivo Único Novamente
                    </ButtonOutline>
                </div>
            )}
        </Card>
    );
};
