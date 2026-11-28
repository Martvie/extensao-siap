import React from "react";
import styled from "styled-components";
import { ButtonOutline, Card, CardTitle, EmptyText, Row, TurmaHeader, TurmaItem } from "../styles/GlobalStyles";
import { ContextoPaginaSIAP, normalizarTurma, TurmaPlanilhaResumo } from "../types";

interface TurmasSiapPageProps {
    contexto: ContextoPaginaSIAP | null;
    resumoPlanilha: TurmaPlanilhaResumo[];
    onRelerTela: () => void;
    onTrocarTurma: (turmaId: string) => void;
}

const PillOk = styled.span`
    background: #dcfce7;
    color: #166534;
    font-size: 9.5px;
    font-weight: 700;
    padding: 2px 6px;
    border-radius: 99px;
    white-space: nowrap;
`;

const PillMiss = styled.span`
    background: #f1f5f9;
    color: #64748b;
    font-size: 9.5px;
    font-weight: 600;
    padding: 2px 6px;
    border-radius: 99px;
    white-space: nowrap;
`;

export const TurmasSiapPage: React.FC<TurmasSiapPageProps> = ({ contexto, resumoPlanilha, onRelerTela, onTrocarTurma }) => {
    return (
        <Card>
            <CardTitle>
                <span>Turmas no SIAP</span>
                <ButtonOutline onClick={onRelerTela}>Reler Tela</ButtonOutline>
            </CardTitle>

            {!contexto || contexto.turmasDisponiveisNoSIAP.length === 0 ? (
                <EmptyText>
                    Nenhuma turma detectada. Abra a lista de diários ou a chamada no SIAP e clique em <strong>Reler Tela</strong>.
                </EmptyText>
            ) : (
                contexto.turmasDisponiveisNoSIAP.map((t) => {
                    const naPlanilha = resumoPlanilha.find((p) => normalizarTurma(p.turma) === normalizarTurma(t.nome));
                    return (
                        <TurmaItem key={t.id} $ativa={t.ativa}>
                            <TurmaHeader>
                                <strong>{t.nome}</strong>
                                {naPlanilha ? <PillOk>{naPlanilha.dias.length} dia(s)</PillOk> : <PillMiss>Sem planilha</PillMiss>}
                            </TurmaHeader>
                            <Row style={{ padding: 0 }}>
                                <span style={{ fontSize: 10.5, color: "#64748b" }}>{t.ativa ? "Aberta agora no SIAP" : "Disponível para abrir"}</span>
                                {!t.ativa && <ButtonOutline onClick={() => onTrocarTurma(t.id)}>Selecionar</ButtonOutline>}
                            </Row>
                        </TurmaItem>
                    );
                })
            )}
        </Card>
    );
};
