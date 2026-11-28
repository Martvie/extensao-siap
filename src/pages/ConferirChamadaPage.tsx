import { FlaskConical } from "lucide-react";
import React from "react";
import styled from "styled-components";
import { ButtonOutline, Card, CardTitle, EmptyText, Label } from "../styles/GlobalStyles";
import { LoteFrequenciaDia, TurmaPlanilhaResumo } from "../types";

interface ConferirChamadaPageProps {
    resumoPlanilha: TurmaPlanilhaResumo[];
    modoSimulado: boolean;
    onAlternarSimulado: () => void;
    turmaPresencaSel: string;
    diaPresencaSel: string;
    loteVisualizado: LoteFrequenciaDia | null;
    carregandoLote: boolean;
    onCarregarChamada: (turma: string, dia: string, forcarRefresh?: boolean) => void;
    onAplicarDiaNoLancamento: (turmaPlanilha: string, dia: string) => void;
}

const ButtonSim = styled.button`
    background: #7e22ce;
    color: #fff;
    border: none;
    padding: 4px 8px;
    border-radius: 6px;
    font-size: 10.5px;
    font-weight: 600;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    white-space: nowrap;

    &:hover {
        background: #6b21a8;
    }
`;

const Grid2 = styled.div`
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
    margin-bottom: 8px;
`;

const PreviewStats = styled.div`
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 6px;
    margin-bottom: 8px;
    font-size: 10.5px;
`;

const StatPresente = styled.span`
    background: #dcfce7;
    color: #166534;
    padding: 2px 7px;
    border-radius: 99px;
    font-weight: 700;
`;

const StatFalta = styled.span`
    background: #fee2e2;
    color: #991b1b;
    padding: 2px 7px;
    border-radius: 99px;
    font-weight: 700;
`;

const ChamadaList = styled.div`
    max-height: 210px;
    overflow-y: auto;
    border: 1px solid #e2e8f0;
    border-radius: 6px;
`;

const ChamadaRow = styled.div<{ $falta?: boolean }>`
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 6px;
    padding: 5px 7px;
    font-size: 11px;
    border-bottom: 1px solid #f1f5f9;
    background: ${(props) => (props.$falta ? "#fef2f2" : "transparent")};

    &:last-child {
        border-bottom: none;
    }
`;

const StatusPresenteText = styled.span`
    color: #16a34a;
    font-weight: 700;
    white-space: nowrap;
`;

const StatusFaltaText = styled.span`
    color: #dc2626;
    font-weight: 700;
    background: #fee2e2;
    padding: 1px 5px;
    border-radius: 4px;
    white-space: nowrap;
`;

export const ConferirChamadaPage: React.FC<ConferirChamadaPageProps> = ({ resumoPlanilha, modoSimulado, onAlternarSimulado, turmaPresencaSel, diaPresencaSel, loteVisualizado, carregandoLote, onCarregarChamada, onAplicarDiaNoLancamento }) => {
    const turmaObjAtual = resumoPlanilha.find((t) => t.turma === turmaPresencaSel);
    const diasDaTurmaSel = turmaObjAtual?.dias || [];
    const totalPresentes = loteVisualizado?.alunos.filter((a) => a.status === "PRESENTE").length ?? 0;
    const totalFaltas = loteVisualizado?.alunos.filter((a) => a.status === "FALTA").length ?? 0;

    return (
        <Card>
            <CardTitle>
                <span>Conferir Chamada</span>
                <ButtonSim onClick={onAlternarSimulado}>
                    <FlaskConical size={11} /> {modoSimulado ? "Sair Simulação" : "Simular"}
                </ButtonSim>
            </CardTitle>

            {resumoPlanilha.length === 0 ? (
                <EmptyText>
                    Nenhuma turma carregada. Clique em <strong>Simular</strong> acima para testar com uma turma fictícia.
                </EmptyText>
            ) : (
                <>
                    <Grid2>
                        <div>
                            <Label style={{ marginBottom: 3 }}>Turma:</Label>
                            <select
                                value={turmaPresencaSel}
                                onChange={(e) => {
                                    const novaTurma = e.target.value;
                                    const obj = resumoPlanilha.find((t) => t.turma === novaTurma);
                                    const primeiroDia = obj?.dias[obj.dias.length - 1] || "";
                                    onCarregarChamada(novaTurma, primeiroDia, false);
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
                            <Label style={{ marginBottom: 3 }}>Data:</Label>
                            <select value={diaPresencaSel} onChange={(e) => onCarregarChamada(turmaPresencaSel, e.target.value, false)} disabled={diasDaTurmaSel.length === 0}>
                                {diasDaTurmaSel.map((d) => (
                                    <option key={d} value={d}>
                                        {d}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </Grid2>

                    {carregandoLote && <p style={{ fontSize: 11.5, color: "#475569", textAlign: "center", margin: "10px 0" }}>Carregando lista...</p>}

                    {!carregandoLote && loteVisualizado && (
                        <>
                            <PreviewStats>
                                <div style={{ display: "flex", gap: 4 }}>
                                    <StatPresente>P: {totalPresentes}</StatPresente>
                                    <StatFalta>F: {totalFaltas}</StatFalta>
                                </div>
                                <ButtonOutline onClick={() => onAplicarDiaNoLancamento(loteVisualizado.turmaId, loteVisualizado.data)}>Lançar dia</ButtonOutline>
                            </PreviewStats>

                            <ChamadaList>
                                {loteVisualizado.alunos.length === 0 ? (
                                    <div style={{ padding: 10, fontSize: 11, color: "#64748b" }}>Nenhum estudante encontrado nesta data.</div>
                                ) : (
                                    loteVisualizado.alunos.map((aluno) => (
                                        <ChamadaRow key={`${aluno.ordem}-${aluno.nome}`} $falta={aluno.status === "FALTA"}>
                                            <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>
                                                <strong>{String(aluno.ordem).padStart(2, "0")}.</strong> {aluno.nome}
                                            </span>
                                            {aluno.status === "FALTA" ? <StatusFaltaText>FALTA</StatusFaltaText> : <StatusPresenteText>PRESENTE</StatusPresenteText>}
                                        </ChamadaRow>
                                    ))
                                )}
                            </ChamadaList>
                        </>
                    )}
                </>
            )}
        </Card>
    );
};
