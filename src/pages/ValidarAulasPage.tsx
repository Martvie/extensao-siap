import { AlertCircle, BookOpenCheck, Calendar, CheckCircle2, Layers, Play, Square } from "lucide-react";
import React from "react";
import styled from "styled-components";
import { Card, Label, Row } from "../styles/GlobalStyles";
import { ContextoConteudoSIAP, LIMITE_TEXTO_OUTROS_MATERIAL, MATERIAIS_APOIO_SIAP, MaterialApoioOpcao, StatusCalendarioConteudoSIAP } from "../types";

export interface ProgressoValidacaoLote {
    atual: number;
    total: number;
    diaAtual: string;
    concluido: boolean;
    validados: number;
    pulados: number;
}

interface ValidarAulasPageProps {
    contextoConteudo: ContextoConteudoSIAP | null;
    statusCalendario: StatusCalendarioConteudoSIAP;
    materialApoio: MaterialApoioOpcao;
    onChangeMaterialApoio: (valor: MaterialApoioOpcao) => void;
    textoMaterialOutros: string;
    onChangeTextoMaterialOutros: (texto: string) => void;
    dataAlvo: string;
    setDataAlvo: (data: string) => void;
    modoLote: boolean;
    onSelecionarModoLote: (lote: boolean) => void;
    delaySegundos: number;
    setDelaySegundos: (seg: number) => void;
    executando: boolean;
    progresso: ProgressoValidacaoLote | null;
    onExecutar: () => void;
    onCancelar: () => void;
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

const WarnBox = styled.div`
    display: flex;
    gap: 7px;
    align-items: flex-start;
    background: #fff7ed;
    border: 1px solid #fed7aa;
    color: #9a3412;
    padding: 8px;
    border-radius: 7px;
    font-size: 11px;
    line-height: 1.35;
`;

const InfoBox = styled.div<{ $variant?: "default" | "running" | "done" }>`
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

const FieldGroup = styled.div`
    display: flex;
    flex-direction: column;
    gap: 4px;
`;

const InputText = styled.input`
    padding: 7px;
    border: 1px solid #cbd5e1;
    border-radius: 7px;
    font-size: 12px;
    width: 100%;
    background: #fff;
`;

const CharCounter = styled.span`
    font-size: 10px;
    color: #64748b;
    align-self: flex-end;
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

const ActionsRow = styled.div`
    display: flex;
    gap: 6px;
    margin-top: 2px;
`;

const ButtonPrimary = styled.button`
    flex: 1;
    background: #2563eb;
    color: #fff;
    border: none;
    padding: 10px;
    border-radius: 8px;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 6px;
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

const ButtonStop = styled.button`
    background: #dc2626;
    color: #fff;
    border: none;
    padding: 10px 12px;
    border-radius: 8px;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 5px;

    &:hover {
        background: #b91c1c;
    }
`;

export const ValidarAulasPage: React.FC<ValidarAulasPageProps> = ({ contextoConteudo, statusCalendario, materialApoio, onChangeMaterialApoio, textoMaterialOutros, onChangeTextoMaterialOutros, dataAlvo, setDataAlvo, modoLote, onSelecionarModoLote, delaySegundos, setDelaySegundos, executando, progresso, onExecutar, onCancelar }) => {
    const telaPronta = Boolean(contextoConteudo?.emTelaConteudo && contextoConteudo?.painelPronto);
    const pendentes = statusCalendario.diasPlanejadosPendentes || [];
    const executados = statusCalendario.diasJaExecutados || [];
    const semPlanejamento = statusCalendario.diasSemPlanejamento || [];

    const diaAtualSemPlanejamento = Boolean(dataAlvo && semPlanejamento.includes(dataAlvo) && !pendentes.includes(dataAlvo)) || Boolean(telaPronta && contextoConteudo && !contextoConteudo.dataSelecionadaPlanejada && contextoConteudo.qtdPlanejadosPendentes === 0 && contextoConteudo.qtdConteudosRealizados === 0);

    const bloquearExecucao = executando || !telaPronta || (modoLote ? pendentes.length === 0 : !dataAlvo || diaAtualSemPlanejamento);
    const percentual = progresso && progresso.total > 0 ? Math.round((progresso.atual / progresso.total) * 100) : 0;

    return (
        <>
            <StatusGrid>
                <StatusBox $status={telaPronta ? "ok" : "warn"}>
                    <StatusLabel>1. Conteúdo SIAP</StatusLabel>
                    <StatusVal>{telaPronta ? contextoConteudo?.turma : "Fora da tela"}</StatusVal>
                    <StatusSub>{telaPronta ? `${contextoConteudo?.componenteCurricular || "Componente"}${contextoConteudo?.quantidadeAulasDia && contextoConteudo.quantidadeAulasDia > 1 ? ` • ${contextoConteudo.quantidadeAulasDia} aulas` : ""}` : "Abra Conteúdo Programático"}</StatusSub>
                </StatusBox>

                <StatusBox $status={pendentes.length > 0 ? "ok" : "warn"}>
                    <StatusLabel>2. Calendário ({statusCalendario.mesVisivel || "Mês"})</StatusLabel>
                    <StatusVal>{pendentes.length > 0 ? `${pendentes.length} pendente(s)` : "Sem pendentes"}</StatusVal>
                    <StatusSub>{`${executados.length} validado(s) • ${semPlanejamento.length} sem plano`}</StatusSub>
                </StatusBox>
            </StatusGrid>

            {!telaPronta && (
                <AlertBox>
                    <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                    <div>
                        <strong>Abra a tela de Conteúdo Programático no SIAP</strong>
                        <p>
                            Navegue até <em>ConteudoProgramaticoEdicao.aspx</em> para validar os conteúdos planejados e materiais de apoio.
                        </p>
                    </div>
                </AlertBox>
            )}

            <Card style={{ display: "flex", flexDirection: "column", gap: 9 }}>
                <FieldGroup>
                    <Label htmlFor="select-material-apoio">
                        <BookOpenCheck size={13} /> Material de Apoio Padrão:
                    </Label>
                    <select id="select-material-apoio" value={materialApoio} onChange={(e) => onChangeMaterialApoio(e.target.value as MaterialApoioOpcao)} disabled={executando}>
                        {MATERIAIS_APOIO_SIAP.map((opcao) => (
                            <option key={opcao} value={opcao}>
                                {opcao}
                            </option>
                        ))}
                    </select>
                </FieldGroup>

                {materialApoio === "Outros" && (
                    <FieldGroup>
                        <Label htmlFor="input-texto-material-outros">Descrição para "Outros" (máx. {LIMITE_TEXTO_OUTROS_MATERIAL} caracteres):</Label>
                        <InputText id="input-texto-material-outros" type="text" maxLength={LIMITE_TEXTO_OUTROS_MATERIAL} placeholder="Ex.: Material desenvolvido pelo docente" value={textoMaterialOutros} onChange={(e) => onChangeTextoMaterialOutros(e.target.value.slice(0, LIMITE_TEXTO_OUTROS_MATERIAL))} disabled={executando} />
                        <CharCounter>
                            {textoMaterialOutros.length}/{LIMITE_TEXTO_OUTROS_MATERIAL}
                        </CharCounter>
                    </FieldGroup>
                )}

                <ModeSelector>
                    <ModeBtn type="button" $selected={!modoLote} onClick={() => onSelecionarModoLote(false)} disabled={executando}>
                        <ModeTitle>
                            <Calendar size={12} /> Dia Único
                        </ModeTitle>
                        <ModeDesc>Valida apenas o dia selecionado no calendário</ModeDesc>
                    </ModeBtn>

                    <ModeBtn type="button" $selected={modoLote} onClick={() => onSelecionarModoLote(true)} disabled={executando}>
                        <ModeTitle>
                            <Layers size={12} /> Pendentes do Mês ({pendentes.length})
                        </ModeTitle>
                        <ModeDesc>Valida dias planejados não executados em sequência</ModeDesc>
                    </ModeBtn>
                </ModeSelector>

                {!modoLote ? (
                    <>
                        <FieldGroup>
                            <Label htmlFor="select-dia-validar-conteudo">Data do Dia no Calendário:</Label>
                            <select id="select-dia-validar-conteudo" value={dataAlvo} onChange={(e) => setDataAlvo(e.target.value)} disabled={executando || !telaPronta}>
                                {!dataAlvo && <option value="">Selecione uma data no calendário</option>}
                                {Array.from(new Set([dataAlvo, ...pendentes, ...executados, ...semPlanejamento].filter(Boolean))).map((d) => (
                                    <option key={d} value={d}>
                                        {d} {pendentes.includes(d) ? "(Pendente)" : executados.includes(d) ? "(Validado)" : semPlanejamento.includes(d) ? "(Sem planejamento)" : ""}
                                    </option>
                                ))}
                            </select>
                        </FieldGroup>

                        {telaPronta && diaAtualSemPlanejamento && (
                            <WarnBox>
                                <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                                <div>
                                    <strong>Dia sem planejamento ({dataAlvo || "atual"}):</strong> Não há conteúdo planejado para validar neste dia. A extensão bloqueia o salvamento automático de dias não planejados.
                                </div>
                            </WarnBox>
                        )}
                    </>
                ) : (
                    <>
                        {progresso ? (
                            <InfoBox $variant={progresso.concluido ? "done" : "running"}>
                                <ProgressMeta>
                                    <span>
                                        {progresso.concluido ? (
                                            <>
                                                <CheckCircle2 size={12} style={{ verticalAlign: "middle", marginRight: 3 }} />
                                                Validação concluída!
                                            </>
                                        ) : (
                                            `⏳ Validando ${progresso.diaAtual}...`
                                        )}
                                    </span>
                                    <span>
                                        {progresso.atual}/{progresso.total} ({percentual}%)
                                    </span>
                                </ProgressMeta>
                                <ProgressWrap>
                                    <ProgressFill $done={progresso.concluido} $percent={percentual} />
                                </ProgressWrap>
                                <span>
                                    Validados: <strong>{progresso.validados}</strong> • Pulados (sem plano): <strong>{progresso.pulados}</strong>
                                </span>
                            </InfoBox>
                        ) : (
                            <InfoBox $variant="default">
                                <span>
                                    <strong>Lote sequencial:</strong> Percorre <strong>{pendentes.length} dia(s)</strong> com planejamento pendente no mês visível, aplica <strong>{materialApoio}</strong> e salva cada aula.
                                </span>
                            </InfoBox>
                        )}

                        <Row>
                            <span style={{ fontSize: 11.5 }}>Espera entre dias (seg):</span>
                            <input type="number" min={1} max={15} value={delaySegundos} onChange={(e) => setDelaySegundos(Number(e.target.value))} disabled={executando} style={{ width: 60 }} />
                        </Row>
                    </>
                )}

                <ActionsRow>
                    <ButtonPrimary type="button" disabled={bloquearExecucao} onClick={onExecutar}>
                        <Play size={14} />
                        {executando ? (progresso ? `Validando (${progresso.atual}/${progresso.total})...` : "Validando no SIAP...") : !telaPronta ? "Abra Conteúdo no SIAP" : modoLote ? (pendentes.length === 0 ? "Nenhum dia pendente!" : `Validar Pendentes (${pendentes.length})`) : diaAtualSemPlanejamento ? "Dia sem planejamento" : `Validar Dia (${dataAlvo || "Atual"})`}
                    </ButtonPrimary>

                    {executando && (
                        <ButtonStop type="button" onClick={onCancelar} title="Parar execução imediatamente">
                            <Square size={13} /> Parar
                        </ButtonStop>
                    )}
                </ActionsRow>
            </Card>
        </>
    );
};
