import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const manifestPath = path.resolve("src/manifest.json");
const conteudoOriginal = fs.readFileSync(manifestPath, "utf8");
const manifestOriginal = JSON.parse(conteudoOriginal);

const sufixoDev = " (Versão desenvolvimento)";
const nomeBase = String(manifestOriginal.name || "")
    .replace(/\s*\(Versão desenvolvimento\)\s*$/i, "")
    .trim();

const manifestDev = {
    ...manifestOriginal,
    name: `${nomeBase}${sufixoDev}`,
};

try {
    fs.writeFileSync(manifestPath, `${JSON.stringify(manifestDev, null, 4)}\n`, "utf8");
    execSync("tsc && vite build", { stdio: "inherit" });
} finally {
    fs.writeFileSync(manifestPath, conteudoOriginal, "utf8");
}
