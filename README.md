<div align="center">

# 📋 SIAP — Sincronizador Inteligente de Frequência

**Automação de lançamento de frequência escolar entre diários em PDF, Google Sheets e o sistema SIAP.**

[![Chrome Web Store](https://img.shields.io/badge/Instalar%20via-Chrome%20Web%20Store-16a34a?style=for-the-badge&logo=googlechrome&logoColor=white)](https://chromewebstore.google.com/detail/ebabmfodgcihepnjokipeajkgcjgdfdo?utm_source=item-share-cb)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-2563eb?style=for-the-badge&logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/mv3/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178c6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React 18](https://img.shields.io/badge/React-18-0f172a?style=for-the-badge&logo=react&logoColor=61dafb)](https://react.dev/)

[Instalar na Chrome Web Store](https://chromewebstore.google.com/detail/ebabmfodgcihepnjokipeajkgcjgdfdo?utm_source=item-share-cb) • [Guia para Professores](#-guia-rápido-para-professores) • [Setup para Desenvolvedores](#-guia-para-desenvolvedores)

</div>

---

## 🎯 Principais Recursos

* **Leitura automática do SIAP:** Identifica a turma, a data selecionada e os estudantes ativos diretamente na tela.
* **Detecção inteligente do calendário:** Ignora automaticamente dias já salvos ou sem aula da disciplina no modo em lote.
* **Lançamento Individual ou Sequencial:** Preenche um único dia para conferência ou lança e salva todos os dias pendentes em sequência.
* **Travas de segurança:** Bloqueia envios fora da tela de frequência ou em datas futuras.
* **Atualizações automáticas:** Novas versões são publicadas e distribuídas diretamente pela [Chrome Web Store](https://chromewebstore.google.com/detail/ebabmfodgcihepnjokipeajkgcjgdfdo?utm_source=item-share-cb), sem necessidade de reinstalação manual.

---

## 👩‍🏫 Guia Rápido para Professores

### 1. Instalação
1. Acesse a **[página oficial na Chrome Web Store](https://chromewebstore.google.com/detail/ebabmfodgcihepnjokipeajkgcjgdfdo?utm_source=item-share-cb)**.
2. Clique em **Usar no Chrome** (compatível também com Edge e Brave) e confirme em **Adicionar extensão**.
3. Fixe o ícone da extensão na barra superior do navegador para abrir o painel lateral com 1 clique.

### 2. Como Usar
1. Abra a tela de **Frequência** da turma desejada no portal do SIAP.
2. No painel lateral da extensão, confira a turma e os dias carregados da planilha.
3. Clique em **Lançar e Salvar** e aguarde a barra de progresso concluir.

> **Dica:** Use a aba **Conferir Chamada** para revisar presentes (`P`) e faltosos (`F`) antes de enviar ao SIAP.

### 3. Atualizações e Remoção
* **Atualizações:** O próprio navegador baixa e aplica novas versões da [Chrome Web Store](https://chromewebstore.google.com/detail/ebabmfodgcihepnjokipeajkgcjgdfdo?utm_source=item-share-cb) automaticamente em segundo plano, preservando suas configurações.
* **Desinstalar:** Clique com o botão direito no ícone da extensão e selecione **Remover do Chrome**.

---

## 🛠️ Guia para Desenvolvedores

### Estrutura do Projeto
```text
extensao-siap/
├── .github/workflows/       # Automação de build e publicação (CalVer AAAA.M.D)
├── appscript/
│   └── para-planilha.js     # API Google Apps Script (leitura pública / escrita protegida)
├── src/
│   ├── App.tsx              # Interface React do Side Panel
│   ├── background.ts        # Service Worker e cache da planilha
│   ├── content-siap.ts      # Automação DOM no portal SIAP
│   ├── manifest.json        # Configuração Manifest V3
│   ├── sheets-service.ts    # Cliente HTTP da planilha
│   └── types.ts             # Tipagens e utilitários
├── pdf/                     # Diários em PDF locais (ignorado no Git)
└── sync-frequencia.ts       # CLI local para extração de PDFs -> Google Sheets
```

### Configuração Local

1. **Instale as dependências:**
```bash
npm install
```

2. **Configure o `.env` (baseado no `.env.example`):**
```env
VITE_APPS_SCRIPT_WEBAPP_URL="[https://script.google.com/macros/s/SEU_ID/exec](https://script.google.com/macros/s/SEU_ID/exec)"
APPS_SCRIPT_SYNC_TOKEN="SEU_TOKEN_SECRETO_DE_ESCRITA"
```

3. **Comandos disponíveis:**
```bash
npm run dev         # Servidor de desenvolvimento Vite
npm run build       # Compila a extensão limpa em dist/
npm run sync        # Extrai frequências de pdf/ e envia ao Google Sheets
npm run sync:check  # Valida tipagem do sincronizador CLI
```