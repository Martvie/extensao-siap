import React from "react";
import styled from "styled-components";
import { ButtonOutline, Card, CardTitle, EmptyText, TurmaHeader, TurmaItem } from "../styles/GlobalStyles";
import { ContextoPaginaSIAP, normalizarTurma, TurmaPlanilhaResumo } from "../types";

interface PlanilhaPageProps {
    contexto: ContextoPaginaSIAP | null;
    resumoPlanilha: TurmaPlanilhaResumo[];
    carregandoPlanilha: boolean;
    onAtualizar: () => void;
    onAbrirDia: (turma: string, dia: string) => void;
}

const DiasGrid = styled.div`
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
`;

const DiaChip = styled.button`
    background: #e0e7ff;
    color: #1e40af;
    border: 1px solid #c7d2fe;
    font-size: 10.5px;
    font-weight: 600;
    padding: 3px 6px;
    border-radius: 5px;
    cursor: pointer;

    &:hover {
        background: #2563eb;
        color: #fff;
    }
`;

export const PlanilhaPage: React.FC<PlanilhaPageProps> = ({ contexto, resumoPlanilha, carregandoPlanilha, onAtualizar, onAbrirDia }) => {
    return (
        <Card>
            <CardTitle>
                <span>Turmas e Dias na Planilha</span>
                <ButtonOutline onClick={onAtualizar} disabled={carregandoPlanilha}>
                    {carregandoPlanilha ? "Lendo..." : "Atualizar"}
                </ButtonOutline>
            </CardTitle>

            {resumoPlanilha.length === 0 ? (
                <EmptyText>Nenhuma turma encontrada na planilha ainda.</EmptyText>
            ) : (
                resumoPlanilha.map((item) => {
                    const mesmaTurmaAberta = Boolean(contexto && normalizarTurma(contexto.turma) === normalizarTurma(item.turma));
                    return (
                        <TurmaItem key={item.turma} $ativa={mesmaTurmaAberta}>
                            <TurmaHeader>
                                <strong>{item.turma}</strong>
                                <span style={{ fontSize: 10.5, color: "#64748b" }}>{item.totalAlunos} estudantes</span>
                            </TurmaHeader>
                            {item.dias.length === 0 ? (
                                <span style={{ fontSize: 10.5, color: "#94a3b8" }}>Nenhuma data registrada</span>
                            ) : (
                                <DiasGrid>
                                    {item.dias.map((dia) => (
                                        <DiaChip key={dia} title="Clique para conferir quem faltou neste dia" onClick={() => onAbrirDia(item.turma, dia)}>
                                            {dia}
                                        </DiaChip>
                                    ))}
                                </DiasGrid>
                            )}
                        </TurmaItem>
                    );
                })
            )}
        </Card>
    );
};
