import { AlertCircle, Calendar, Layers, Play, ShieldAlert } from "lucide-react";
import React from "react";
import styled from "styled-components";
import { Card, Label, Row } from "../styles/GlobalStyles";
import { ContextoPaginaSIAP, TurmaPlanilhaResumo, validarDataNaoFutura } from "../types";

export interface ProgressoLote {
    atual: number;
    total: number;
    diaAtual: string;
    concluido: boolean;
}

interface LancarPresencasPageProps {
    contexto: ContextoPaginaSIAP | null;
    modoSimulado: boolean;
    resumoPlanilha: TurmaPlanilhaResumo[];
    turmaNaoEncontradaNaPlanilha: boolean;
    turmaPlanilhaSelecionada: string;
    onSelecionarTurmaPlanilha: (turma: string) => void;
    diasDisponiveis: string[];
    diasPendentes: string[];
    diasJaLancadosSIAP: string[];
    diasSemAulaSIAP: string[];
    dataAlvo: string;
    setDataAlvo: (data: string) => void;
    autoSave: boolean;
    setAutoSave: (valor: boolean) => void;
    modoSequencial: boolean;
    selecionarModo: (sequencial: boolean) => void;
    delaySegundos: number;
    setDelaySegundos: (seg: number) => void;
    executando: boolean;
    progressoLote: ProgressoLote | null;
    executar: () => void;
}

const StatusGrid = styled.div`
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
`;

const StatusBox = styled.div<{ $status: "ok" | "warn" }>`
    background: ${(props) => (props.$status === "ok" ? "#f0fdf4" : "#fffbeb")};
    border: 1px solid ${(props) => (props.$status === "ok" ? "#bbf7d0" : "#fde68a")};
    border-radius: 7px;
    padding: 7px;
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
`;

const StatusLabel = styled.span`
    font-size: 9.5px;
    font-weight: 700;
    text-transform: uppercase;
    color: #64748b;
`;

const StatusVal = styled.span`
    font-size: 11.5px;
    font-weight: 700;
    color: #0f172a;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
`;

const StatusSub = styled.span`
    font-size: 10.5px;
    color: #475569;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
`;

const GuideBox = styled.div`
    display: flex;
    gap: 7px;
    align-items: flex-start;
    background: #fffbeb;
    border: 1px solid #fde68a;
    color: #92400e;
    padding: 8px 9px;
    border-radius: 8px;
    font-size: 11px;
    line-height: 1.35;
`;

const AlertBox = styled.div`
    display: flex;
    gap: 8px;
    background: #fef2f2;
    border: 1px solid #fecaca;
    color: #991b1b;
    padding: 9px;
    border-radius: 8px;
    font-size: 11.5px;

    p {
        margin: 2px 0 0 0;
    }
`;

const WarnInline = styled.div`
    display: flex;
    gap: 7px;
    align-items: flex-start;
    background: #fff7ed;
    border: 1px solid #fed7aa;
    color: #9a3412;
    padding: 8px;
    border-radius: 7px;
    font-size: 11px;
    line-height: 1.3;
`;

const ControlsCard = styled(Card)`
    display: flex;
    flex-direction: column;
    gap: 9px;
`;

const ModeSelector = styled.div`
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
`;

const ModeBtn = styled.button<{ $selected: boolean }>`
    border: 1.5px solid ${(props) => (props.$selected ? "#2563eb" : "#cbd5e1")};
    background: ${(props) => (props.$selected ? "#eff6ff" : "#fff")};
    border-radius: 8px;
    padding: 8px 7px;
    text-align: left;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    gap: 3px;
    transition: all 0.15s;
    min-width: 0;

    &:hover:not(:disabled) {
        border-color: ${(props) => (props.$selected ? "#2563eb" : "#93c5fd")};
        background: ${(props) => (props.$selected ? "#eff6ff" : "#f8fafc")};
    }

    &:disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }
`;

const ModeTitle = styled.span`
    font-size: 11.5px;
    font-weight: 700;
    color: #0f172a;
    display: flex;
    align-items: center;
    gap: 4px;
`;

const ModeDesc = styled.span`
    font-size: 10px;
    color: #475569;
    line-height: 1.25;
`;

const SwitchLabel = styled.label`
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 12px;
    cursor: pointer;
    background: #f8fafc;
    padding: 7px 8px;
    border-radius: 7px;
    border: 1px solid #e2e8f0;
`;

const HintAuto = styled.div<{ $variant?: "default" | "running" | "done" }>`
    font-size: 11px;
    color: ${(props) => (props.$variant === "done" ? "#166534" : props.$variant === "running" ? "#1e40af" : "#0369a1")};
    background: ${(props) => (props.$variant === "done" ? "#dcfce7" : props.$variant === "running" ? "#eff6ff" : "#e0f2fe")};
    border: 1px solid ${(props) => (props.$variant === "done" ? "#86efac" : props.$variant === "running" ? "#93c5fd" : "#bae6fd")};
    padding: 8px 9px;
    border-radius: 7px;
    line-height: 1.35;
    display: flex;
    flex-direction: column;
    gap: 6px;
`;

const ProgressMeta = styled.div`
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 10.5px;
    font-weight: 700;
`;

const ProgressWrap = styled.div`
    width: 100%;
    height: 8px;
    background: #cbd5e1;
    border-radius: 99px;
    overflow: hidden;
`;

const ProgressFill = styled.div<{ $done?: boolean; $percent: number }>`
    height: 100%;
    width: ${(props) => props.$percent}%;
    background: ${(props) => (props.$done ? "#16a34a" : "#2563eb")};
    border-radius: 99px;
    transition: width 0.35s ease;
`;

const ButtonPrimary = styled.button`
    margin-top: 2px;
    background: #2563eb;
    color: #fff;
    border: none;
    padding: 10px;
    border-radius: 8px;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 7px;
    box-shadow: 0 2px 4px rgba(37, 99, 235, 0.25);

    &:hover:not(:disabled) {
        background: #1d4ed8;
    }

    &:disabled {
        background: #94a3b8;
        box-shadow: none;
        cursor: not-allowed;
    }
`;

export const LancarPresencasPage: React.FC<LancarPresencasPageProps> = ({ contexto, modoSimulado, resumoPlanilha, turmaNaoEncontradaNaPlanilha, turmaPlanilhaSelecionada, onSelecionarTurmaPlanilha, diasDisponiveis, diasPendentes, diasJaLancadosSIAP, diasSemAulaSIAP, dataAlvo, setDataAlvo, autoSave, setAutoSave, modoSequencial, selecionarModo, delaySegundos, setDelaySegundos, executando, progressoLote, executar }) => {
    const siapPronto = Boolean(contexto?.emTelaFrequencia && contexto.alunosNaTela.length > 0);
    const podeOperar = siapPronto || modoSimulado;
    const semTurmaPlanilhaDefinida = !modoSimulado && (turmaNaoEncontradaNaPlanilha || !turmaPlanilhaSelecionada);
    const diaIndividualNaPlanilha = Boolean(dataAlvo && diasDisponiveis.includes(dataAlvo));
    const diaIndividualSemAula = Boolean(dataAlvo && diasSemAulaSIAP.includes(dataAlvo));
    const diaIndividualJaLancado = Boolean(dataAlvo && diasJaLancadosSIAP.includes(dataAlvo));
    const bloqueadoDataFutura = Boolean(contexto?.dataFuturaBloqueada || (dataAlvo && !validarDataNaoFutura(dataAlvo)));
    const bloquearBotaoExecutar = executando || !podeOperar || semTurmaPlanilhaDefinida || bloqueadoDataFutura || diasDisponiveis.length === 0 || (modoSequencial && diasPendentes.length === 0) || (!modoSequencial && (!diaIndividualNaPlanilha || diaIndividualSemAula));

    const percentualProgresso = progressoLote && progressoLote.total > 0 ? Math.round((progressoLote.atual / progressoLote.total) * 100) : 0;

    return (
        <>
            <StatusGrid>
                <StatusBox $status={siapPronto ? "ok" : "warn"}>
                    <StatusLabel>1. Tela do SIAP</StatusLabel>
                    <StatusVal>{siapPronto ? contexto?.turma : "Fora da chamada"}</StatusVal>
                    <StatusSub>{siapPronto ? `${contexto?.alunosNaTela.length} ativos${contexto?.quantidadeAulasDia && contexto.quantidadeAulasDia > 1 ? ` • ${contexto.quantidadeAulasDia} aulas/dia` : ""}` : "Abra a Frequência"}</StatusSub>
                </StatusBox>

                <StatusBox $status={!semTurmaPlanilhaDefinida && diasDisponiveis.length > 0 ? "ok" : "warn"}>
                    <StatusLabel>2. Planilha</StatusLabel>
                    <StatusVal>{semTurmaPlanilhaDefinida ? "Marque a turma" : diasDisponiveis.length > 0 ? `${diasPendentes.length} pendente(s)` : "Nenhum dia"}</StatusVal>
                    <StatusSub>{semTurmaPlanilhaDefinida ? turmaPlanilhaSelecionada || "Não encontrada" : diasDisponiveis.length > 0 ? `${diasJaLancadosSIAP.length} lançado(s) • ${diasSemAulaSIAP.length} sem aula` : "Sem registros"}</StatusSub>
                </StatusBox>
            </StatusGrid>

            {!podeOperar && (
                <GuideBox>
                    <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                    <div>
                        <strong>Preenchimento bloqueado:</strong> Abra no SIAP a tela <em>Diário Escolar → Frequência</em> da turma para liberar.
                    </div>
                </GuideBox>
            )}

            {podeOperar && turmaNaoEncontradaNaPlanilha && (
                <WarnInline>
                    <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                    <div>
                        <strong>Turma &ldquo;{contexto?.turma}&rdquo; não encontrada na planilha.</strong> Marque abaixo qual turma da planilha corresponde a esta frequência para continuar.
                    </div>
                </WarnInline>
            )}

            {podeOperar && resumoPlanilha.length > 0 && (
                <Card>
                    <Label style={{ marginBottom: 4 }}>Turma da planilha para frequência:</Label>
                    <select value={turmaPlanilhaSelecionada} onChange={(e) => onSelecionarTurmaPlanilha(e.target.value)} disabled={executando}>
                        <option value="">-- Marque a turma da planilha --</option>
                        {resumoPlanilha.map((item) => (
                            <option key={item.turma} value={item.turma}>
                                {item.turma} ({item.dias.length} dia(s))
                            </option>
                        ))}
                    </select>
                </Card>
            )}

            {bloqueadoDataFutura && (
                <AlertBox>
                    <ShieldAlert size={18} style={{ flexShrink: 0 }} />
                    <div>
                        <strong>Data Futura Bloqueada</strong>
                        <p>O SIAP não permite lançar frequência para dias futuros.</p>
                    </div>
                </AlertBox>
            )}

            <ControlsCard>
                <Label>Como deseja lançar?</Label>
                <ModeSelector>
                    <ModeBtn type="button" $selected={!modoSequencial} disabled={executando || !podeOperar || semTurmaPlanilhaDefinida} onClick={() => selecionarModo(false)}>
                        <ModeTitle>
                            <Calendar size={12} /> Apenas 1 Dia
                        </ModeTitle>
                        <ModeDesc>Preenche a data escolhida.</ModeDesc>
                    </ModeBtn>

                    <ModeBtn type="button" $selected={modoSequencial} disabled={executando || !podeOperar || semTurmaPlanilhaDefinida || diasPendentes.length === 0} onClick={() => selecionarModo(true)}>
                        <ModeTitle>
                            <Layers size={12} /> Pendentes ({diasPendentes.length})
                        </ModeTitle>
                        <ModeDesc>{diasJaLancadosSIAP.length > 0 || diasSemAulaSIAP.length > 0 ? "Só dias com aula pendentes." : "Preenche e salva em sequência."}</ModeDesc>
                    </ModeBtn>
                </ModeSelector>

                {!modoSequencial ? (
                    <>
                        <div>
                            <Label style={{ marginBottom: 4 }}>Dia selecionado:</Label>
                            <select value={dataAlvo} onChange={(e) => setDataAlvo(e.target.value)} disabled={executando || !podeOperar || semTurmaPlanilhaDefinida}>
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

                        {podeOperar && !semTurmaPlanilhaDefinida && dataAlvo && !diaIndividualNaPlanilha && (
                            <WarnInline>
                                <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                                <div>
                                    <strong>Este dia ({dataAlvo}) não está presente na planilha.</strong> Escolha uma data da planilha acima ou clique em <strong>Pendentes ({diasPendentes.length})</strong>.
                                </div>
                            </WarnInline>
                        )}

                        {podeOperar && !semTurmaPlanilhaDefinida && diaIndividualNaPlanilha && diaIndividualSemAula && (
                            <WarnInline>
                                <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                                <div>
                                    <strong>Sem aula nesta disciplina ({dataAlvo}):</strong> O calendário do SIAP indica que esta matéria não tem aula neste dia (ou é feriado). Escolha outro dia ou use <strong>Pendentes ({diasPendentes.length})</strong>.
                                </div>
                            </WarnInline>
                        )}

                        {podeOperar && !semTurmaPlanilhaDefinida && diaIndividualNaPlanilha && !diaIndividualSemAula && diaIndividualJaLancado && (
                            <GuideBox>
                                <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                                <div>
                                    <strong>Aviso:</strong> O dia <strong>{dataAlvo}</strong> já aparece como lançado no SIAP. Se clicar abaixo, ele será atualizado novamente.
                                </div>
                            </GuideBox>
                        )}

                        <SwitchLabel>
                            <input type="checkbox" checked={autoSave} onChange={(e) => setAutoSave(e.target.checked)} disabled={executando || !podeOperar || semTurmaPlanilhaDefinida} />
                            <span>Salvar automaticamente após marcar</span>
                        </SwitchLabel>
                    </>
                ) : (
                    <>
                        {progressoLote ? (
                            <HintAuto $variant={progressoLote.concluido ? "done" : "running"}>
                                <ProgressMeta>
                                    <span>{progressoLote.concluido ? "✅ Lançamento concluído!" : `⏳ Aguarde o lançamento (${progressoLote.diaAtual})...`}</span>
                                    <span>
                                        {progressoLote.atual}/{progressoLote.total} ({percentualProgresso}%)
                                    </span>
                                </ProgressMeta>
                                <ProgressWrap>
                                    <ProgressFill $done={progressoLote.concluido} $percent={percentualProgresso} />
                                </ProgressWrap>
                                <span>{progressoLote.concluido ? `Todos os ${progressoLote.total} dia(s) pendente(s) foram salvos no SIAP.` : "Não feche esta janela nem clique fora até finalizar."}</span>
                            </HintAuto>
                        ) : (
                            <HintAuto $variant="default">
                                <span>
                                    <strong>Modo Sequencial ativado:</strong> Vai lançar e salvar <strong>{diasPendentes.length} dia(s) com aula pendente(s)</strong>
                                    {diasJaLancadosSIAP.length > 0 || diasSemAulaSIAP.length > 0 ? ` (pulando ${diasJaLancadosSIAP.length} já lançado(s) e ${diasSemAulaSIAP.length} sem aula nesta matéria).` : "."}
                                </span>
                            </HintAuto>
                        )}

                        <Row>
                            <span style={{ fontSize: 11.5 }}>Espera entre dias (seg):</span>
                            <input type="number" min={1} max={15} value={delaySegundos} onChange={(e) => setDelaySegundos(Number(e.target.value))} disabled={executando} style={{ width: 60 }} />
                        </Row>
                    </>
                )}

                <ButtonPrimary disabled={bloquearBotaoExecutar} onClick={executar}>
                    <Play size={15} />
                    {executando ? (progressoLote ? `Lançando (${progressoLote.atual}/${progressoLote.total})...` : "Preenchendo no SIAP...") : !podeOperar ? "Abra a Frequência no SIAP" : semTurmaPlanilhaDefinida ? "Marque a turma da planilha" : modoSequencial ? (diasPendentes.length === 0 ? "Nenhum dia pendente com aula!" : `Lançar e Salvar Pendentes (${diasPendentes.length})`) : !diaIndividualNaPlanilha ? "Dia não está na planilha" : diaIndividualSemAula ? "Dia sem aula nesta matéria" : autoSave ? `Preencher e Salvar (${dataAlvo})` : `Preencher Dia (${dataAlvo})`}
                </ButtonPrimary>
            </ControlsCard>
        </>
    );
};
