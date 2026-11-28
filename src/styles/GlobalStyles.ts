import styled, { createGlobalStyle } from "styled-components";

export const GlobalStyle = createGlobalStyle`
  :root {
    font-family: Inter, system-ui, sans-serif;
    font-size: 13.5px;
    color: #1e293b;
    background: #f8fafc;
  }

  * {
    box-sizing: border-box;
  }

  body {
    margin: 0;
    padding: 0;
    min-width: 320px;
    overflow-x: hidden;
  }

  select,
  input[type="url"],
  input[type="number"] {
    padding: 7px;
    border: 1px solid #cbd5e1;
    border-radius: 7px;
    font-size: 12.5px;
    width: 100%;
    background: #fff;
  }
`;

export const Card = styled.div`
    background: #fff;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 10px;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
`;

export const CardTitle = styled.div`
    font-size: 12px;
    font-weight: 700;
    color: #334155;
    margin: 0 0 8px 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
`;

export const Label = styled.label`
    display: flex;
    align-items: center;
    gap: 5px;
    font-weight: 600;
    font-size: 11.5px;
    color: #334155;
`;

export const Row = styled.div`
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    padding: 3px 0;
    font-size: 12.5px;
`;

export const ButtonOutline = styled.button`
    background: #f1f5f9;
    color: #0f172a;
    border: 1px solid #cbd5e1;
    padding: 4px 7px;
    border-radius: 6px;
    font-size: 10.5px;
    font-weight: 600;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    white-space: nowrap;

    &:hover:not(:disabled) {
        background: #e2e8f0;
    }

    &:disabled {
        opacity: 0.6;
        cursor: not-allowed;
    }
`;

export const TurmaItem = styled.div<{ $ativa?: boolean }>`
    border: 1px solid ${(props) => (props.$ativa ? "#2563eb" : "#e2e8f0")};
    background: ${(props) => (props.$ativa ? "#eff6ff" : "transparent")};
    border-radius: 7px;
    padding: 7px 9px;
    margin-bottom: 7px;
    display: flex;
    flex-direction: column;
    gap: 5px;
`;

export const TurmaHeader = styled.div`
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 6px;
    font-size: 12px;
`;

export const EmptyText = styled.p`
    font-size: 11.5px;
    color: #64748b;
    margin: 0;
`;
