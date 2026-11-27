<div align="center">

# 📋 SIAP — Sincronizador Inteligente de Frequência

**Automação completa de lançamento de frequência escolar entre diários em PDF, Google Sheets e o sistema SIAP.**

[![Manifest V3](https://img.shields.io/badge/Chrome%20%2F%20Edge-Manifest%20V3-2563eb?style=for-the-badge&logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/mv3/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178c6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React 18](https://img.shields.io/badge/React-18-0f172a?style=for-the-badge&logo=react&logoColor=61dafb)](https://react.dev/)
[![Release Multiplataforma](https://img.shields.io/badge/Instaladores-Windows%20%26%20Linux-16a34a?style=for-the-badge)](https://github.com/Martvie/extensao-siap/releases)

[Baixar Última Versão](https://github.com/Martvie/extensao-siap/releases/latest) • [Guia para Professores](#-guia-rápido-para-professores) • [Arquitetura e Setup Dev](#-guia-para-desenvolvedores-e-administradores)

</div>

---

## 🎯 O que este projeto resolve?

Lançar chamadas manualmente dia após dia no sistema **SIAP** consome tempo precioso e está sujeito a erros de digitação — especialmente quando há dezenas de estudantes, alunos transferidos ou vários dias acumulados.

O **SIAP — Sincronizador Inteligente de Frequência** automatiza todo o fluxo em uma interface lateral moderna no navegador:

* **Leitura automática da tela do SIAP:** Identifica a turma aberta, a data selecionada no calendário e os estudantes ativos.
* **Detecção inteligente de dias já lançados:** Verifica no calendário mensal do SIAP quais datas já constam como salvas e as ignora automaticamente no modo em lote.
* **Lançamento Individual ou Sequencial:** Permite preencher um único dia para conferência visual ou lançar e salvar todos os dias pendentes em sequência com barra de progresso em tempo real.
* **Travas de segurança nativas:** Bloqueia o envio caso o usuário saia da tela de frequência ou tente lançar datas futuras não permitidas pelo sistema.
* **Aviso automático de atualizações:** Verifica discretamente se há versões mais recentes publicadas no repositório e oferece download direto com 1 clique.

---

## 👩‍🏫 Guia Rápido para Professores

Você **não precisa** configurar código, terminal ou pastas técnicas. Basta instalar o aplicativo compatível com o seu computador.

### 1. Como Instalar

Acesse a página de **[Releases (Lançamentos)](https://github.com/Martvie/extensao-siap/releases/latest)** e baixe o arquivo do seu sistema:

#### 🪟 No Windows (`siap-frequencia-windows-AAAA.MM.DD.exe`)
1. Baixe o arquivo `.exe` e dê **duplo clique**.
   > *Nota:* Caso o Windows exiba o aviso azul *"O Windows protegeu o computador"*, clique em **Mais informações** → **Executar assim mesmo**.
2. Siga a instalação padrão (não exige senha de administrador).
3. Feche e abra novamente o **Google Chrome** ou **Microsoft Edge** e ative a extensão quando solicitado.

#### 🐧 No Linux (`siap-frequencia-linux-AAAA.MM.DD.run`)
1. Baixe o arquivo `.run` na pasta `Downloads`.
2. Abra o terminal na pasta e execute:
   ```bash
   chmod +x siap-frequencia-linux-*.run
   ./siap-frequencia-linux-*.run
   ```
   *(Suporta Google Chrome, Chromium, Brave e Microsoft Edge no diretório do usuário, sem `sudo`).*
3. Reinicie o navegador para ativar a extensão.

---

### 2. Como Usar no Dia a Dia

1. **Abra o SIAP** no navegador e navegue até **Diário Escolar → Frequência** da turma desejada.
2. Clique no ícone da extensão **SIAP Frequência** na barra superior do navegador (ela abrirá como um painel lateral fixo).
3. Confira os dois cartões de status no topo:
   * **1. Tela do SIAP:** Deve exibir o nome da turma aberta e o total de estudantes.
   * **2. Planilha:** Mostra quantos dias estão pendentes de lançamento.
4. Escolha o modo de lançamento:
   * **Apenas 1 Dia:** Seleciona uma data específica da planilha, marca as presenças/faltas na tela e permite conferir antes de salvar (ou salvar automaticamente).
   * **Pendentes (Modo Sequencial):** Navega sozinho pelos dias pendentes no calendário do SIAP, marca a chamada, salva cada dia e pula automaticamente os dias que já foram lançados anteriormente.
5. Clique no botão azul **Lançar e Salvar** e aguarde a barra de progresso concluir.

> **Dica:** Use a aba **Conferir Chamada** a qualquer momento para visualizar a lista completa de presentes (`P`) e faltosos (`F`) de qualquer turma antes de enviar ao SIAP.

---

### 3. Como Atualizar ou Desinstalar

* **Atualizar:** Quando uma nova versão estiver disponível, um aviso verde aparecerá no topo da extensão com o botão **Baixar**. Basta baixar o novo instalador e executá-lo por cima da versão atual — suas configurações são preservadas.
* **Desinstalar (Zero Resíduos):**
  * **Pelo navegador:** Abra `chrome://extensions/`, localize **SIAP - Sincronizador de Frequência** e clique em **Remover**. O navegador apaga imediatamente todos os dados internos da extensão.
  * **Limpeza completa do instalador:** No Windows, utilize *Adicionar ou Remover Programas* (ou `Desinstalar.exe` em `%LocalAppData%\SIAP-Frequencia`). No Linux, execute `./siap-frequencia-linux-*.run --desinstalar`.

---

## 👨‍💻 Guia para Desenvolvedores e Administradores

### Arquitetura do Ecossistema

O projeto é dividido em três camadas desacopladas para garantir que credenciais administrativas e dados brutos de PDFs nunca sejam empacotados na extensão distribuída aos docentes:

```text
extensao-siap/
├── .github/workflows/
│   └── release.yml                  # Pipeline manual (CalVer) -> gera .crx, .exe e .run
├── appscript/
│   └── para-planilha.js             # API Google Apps Script (leitura pública / escrita protegida)
├── scripts/
│   ├── installer-linux-template.sh  # Instalador portátil Linux (~/.local/share)
│   └── installer-win.nsi            # Instalador NSIS Windows (%LocalAppData%)
├── src/
│   ├── App.tsx                      # Interface React do Side Panel
│   ├── background.ts                # Service Worker, cache e ponte com Google Sheets
│   ├── content-siap.ts              # Automação DOM e tolerância a postbacks ASP.NET do SIAP
│   ├── manifest.json                # Configuração Manifest V3
│   ├── sheets-service.ts            # Cliente HTTP da planilha e modo simulador
│   ├── types.ts                     # Tipagens e normalização de turmas/datas
│   └── update-checker.ts            # Verificador de releases por data via API do GitHub
├── pdf/                             # Diários em PDF locais (ignorado no .gitignore)
└── sync-frequencia.ts               # CLI local para extração de PDFs -> Google Sheets
```

---

### Configuração do Ambiente Local

1. **Instale as dependências:**
   ```bash
   npm install
   ```

2. **Configure as variáveis de ambiente:**
   Copie `.env.example` para `.env` e preencha:
   ```env
   VITE_APPS_SCRIPT_WEBAPP_URL="[https://script.google.com/macros/s/SEU_ID/exec](https://script.google.com/macros/s/SEU_ID/exec)"
   APPS_SCRIPT_SYNC_TOKEN="SEU_TOKEN_SECRETO_DE_ESCRITA"
   ```
   * `VITE_APPS_SCRIPT_WEBAPP_URL`: Embutida no build da extensão para que os professores já recebam o instalador conectado à planilha da escola.
   * `APPS_SCRIPT_SYNC_TOKEN`: Utilizada **exclusivamente** pelo script local `sync-frequencia.ts` para gravar dados na planilha (nunca incluída no build da extensão).

3. **Comandos úteis de desenvolvimento:**
   ```bash
   npm run dev         # Inicia o servidor Vite para desenvolvimento da extensão
   npm run build       # Compila a extensão limpa em dist/
   npm run sync        # Extrai frequências da pasta pdf/ e envia ao Google Sheets
   npm run sync:check  # Verifica tipagem do sincronizador CLI
   ```

---

### Pipeline de Release e Versionamento (CalVer)

As versões seguem o padrão **Calendar Versioning (`AAAA.MM.DD`)** no fuso horário `America/Sao_Paulo` e são disparadas **exclusivamente sob demanda** via `workflow_dispatch`:

1. Cadastre nos **Secrets** do repositório (`Settings → Secrets and variables → Actions`):
   * `EXT_PRIVATE_KEY`: Chave privada RSA (`.pem`) usada pelo `crx3` para assinar a extensão e manter o **ID fixo** entre atualizações.
   * `VITE_APPS_SCRIPT_WEBAPP_URL`: URL `/exec` do Apps Script da planilha oficial.
2. Na aba **Actions** do GitHub, execute o workflow **Gerar Release (Windows e Linux)**.
3. O pipeline injeta automaticamente a data atual em `src/manifest.json` e `package.json`, compila apenas `dist/`, assina o pacote `.crx` e publica os executáveis `.exe` (Windows) e `.run` (Linux) na aba **Releases**.