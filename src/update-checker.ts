const GITHUB_REPO = "Martvie/extensao-siap";
const CACHE_KEY = "siap_github_update_cache";
const TTL_MS = 24 * 60 * 60 * 1000; // 24 horas

export interface InfoAtualizacao {
    temAtualizacao: boolean;
    versaoAtual: string;
    versaoNova: string;
    urlDownload: string;
    nomeArquivo: string;
}

function compararVersoesData(atual: string, remota: string): boolean {
    const limpar = (v: string) =>
        v
            .replace(/^v/i, "")
            .trim()
            .split(".")
            .map((n) => Number(n) || 0);
    const a = limpar(atual);
    const r = limpar(remota);
    const len = Math.max(a.length, r.length);
    for (let i = 0; i < len; i++) {
        const va = a[i] ?? 0;
        const vr = r[i] ?? 0;
        if (vr > va) return true;
        if (vr < va) return false;
    }
    return false;
}

function detectarSistemaOperacional(): "windows" | "linux" {
    const ua = navigator.userAgent.toLowerCase();
    return ua.includes("win") ? "windows" : "linux";
}

export async function verificarAtualizacaoGitHub(forcar = false): Promise<InfoAtualizacao | null> {
    const versaoAtual = chrome.runtime.getManifest().version;

    try {
        if (!forcar) {
            const stored = await chrome.storage.local.get([CACHE_KEY]);
            const cache = stored[CACHE_KEY] as { timestamp: number; dados: InfoAtualizacao } | undefined;
            if (cache && Date.now() - cache.timestamp < TTL_MS) {
                return {
                    ...cache.dados,
                    versaoAtual,
                    temAtualizacao: compararVersoesData(versaoAtual, cache.dados.versaoNova),
                };
            }
        }

        const resp = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`, {
            headers: { Accept: "application/vnd.github+json" },
        });
        if (!resp.ok) return null;

        const release = await resp.json();
        const versaoNova = String(release.tag_name || release.name || "")
            .replace(/^v/i, "")
            .trim();
        if (!versaoNova) return null;

        const so = detectarSistemaOperacional();
        const assets: { name: string; browser_download_url: string }[] = release.assets || [];
        const assetCompativel = so === "windows" ? assets.find((a) => a.name.toLowerCase().endsWith(".exe")) : assets.find((a) => a.name.toLowerCase().endsWith(".run"));

        const info: InfoAtualizacao = {
            temAtualizacao: compararVersoesData(versaoAtual, versaoNova),
            versaoAtual,
            versaoNova,
            urlDownload: assetCompativel?.browser_download_url || release.html_url || `https://github.com/${GITHUB_REPO}/releases/latest`,
            nomeArquivo: assetCompativel?.name || `Versão ${versaoNova}`,
        };

        await chrome.storage.local.set({
            [CACHE_KEY]: { timestamp: Date.now(), dados: info },
        });

        return info;
    } catch {
        return null;
    }
}
