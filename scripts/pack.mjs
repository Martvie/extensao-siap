import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const srcManifestPath = path.join(rootDir, "src", "manifest.json");
const packageJsonPath = path.join(rootDir, "package.json");
const distDir = path.join(rootDir, "dist");
const releaseDir = path.join(rootDir, "release");

function calcularProximaVersaoCalVer(versaoAtual) {
    // Obtém ano, mês e dia sem zero à esquerda no fuso de Brasília/Goiás
    const partes = new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Sao_Paulo",
        year: "numeric",
        month: "numeric",
        day: "numeric",
    }).formatToParts(new Date());

    const ano = partes.find((p) => p.type === "year")?.value;
    const mes = String(Number(partes.find((p) => p.type === "month")?.value));
    const dia = String(Number(partes.find((p) => p.type === "day")?.value));
    const baseHoje = `${ano}.${mes}.${dia}`;

    // Se já gerou uma versão hoje (ex: 2026.12.6 ou 2026.12.6.1), incrementa o 4º bloco
    if (versaoAtual === baseHoje) {
        return `${baseHoje}.1`;
    }
    if (versaoAtual.startsWith(`${baseHoje}.`)) {
        const sufixo = Number(versaoAtual.slice(baseHoje.length + 1)) || 0;
        return `${baseHoje}.${sufixo + 1}`;
    }

    return baseHoje;
}

if (!fs.existsSync(srcManifestPath)) {
    console.error("Erro: src/manifest.json não encontrado.");
    process.exit(1);
}

const srcManifest = JSON.parse(fs.readFileSync(srcManifestPath, "utf-8"));
const novaVersao = calcularProximaVersaoCalVer(srcManifest.version || "");

// 1. Atualiza versão no src/manifest.json
srcManifest.version = novaVersao;
fs.writeFileSync(srcManifestPath, JSON.stringify(srcManifest, null, 4) + "\n", "utf-8");

// 2. Sincroniza versão no package.json
if (fs.existsSync(packageJsonPath)) {
    const pkg = JSON.parse(fs.readFileSync(packageJsonPath, "utf-8"));
    pkg.version = novaVersao;
    fs.writeFileSync(packageJsonPath, JSON.stringify(pkg, null, 4) + "\n", "utf-8");
}

console.log(`📅 Versão CalVer atualizada automaticamente para: ${novaVersao}\n`);

// 3. Executa o build da extensão
execSync("npm run build", { stdio: "inherit" });

// 4. Compacta o conteúdo de dist/ para release/
const distManifestPath = path.join(distDir, "manifest.json");
if (!fs.existsSync(distManifestPath)) {
    console.error("Erro: dist/manifest.json não foi gerado pelo build.");
    process.exit(1);
}

fs.mkdirSync(releaseDir, { recursive: true });
const zipName = `siap-frequencia-v${novaVersao}.zip`;
const zipPath = path.join(releaseDir, zipName);

if (fs.existsSync(zipPath)) {
    fs.unlinkSync(zipPath);
}

if (process.platform === "win32") {
    execSync(`powershell -NoProfile -Command "Compress-Archive -Path '${distDir}\\*' -DestinationPath '${zipPath}' -Force"`, { stdio: "inherit" });
} else {
    execSync(`cd "${distDir}" && zip -r "${zipPath}" .`, { stdio: "inherit" });
}

console.log(`\n✅ Pacote pronto para subir na Chrome Web Store: release/${zipName}`);
