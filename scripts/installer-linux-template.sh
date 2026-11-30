#!/usr/bin/env bash
set -e

EXT_ID="__EXT_ID__"
VERSION="__VERSION__"

# Diretórios globais exigidos pelas políticas gerenciadas do Chromium/Edge/Chrome/Brave
INSTALL_DIR="/opt/siap-frequencia"
CRX_DEST="$INSTALL_DIR/siap-frequencia.crx"
UPDATE_XML="$INSTALL_DIR/update.xml"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

# Pastas de políticas gerenciadas por navegador no Linux
POLICY_DIRS=(
  "/etc/opt/chrome/policies/managed"
  "/etc/chromium/policies/managed"
  "/etc/brave/policies/managed"
  "/etc/opt/edge/policies/managed"
)

# Pastas antigas de usuário (limpa instalações de versões anteriores via External Extensions)
LEGACY_USER_DIRS=(
  "$HOME/.config/google-chrome/External Extensions"
  "$HOME/.config/chromium/External Extensions"
  "$HOME/.config/BraveSoftware/Brave-Browser/External Extensions"
  "$HOME/.config/microsoft-edge/External Extensions"
)

# Garante execução como root (necessário para gravar em /opt e /etc/.../policies/managed)
if [ "$EUID" -ne 0 ]; then
  echo "Permissão de administrador necessária para configurar a extensão no navegador."
  exec sudo bash "$0" "$@"
fi

# Descobre o usuário real que chamou o sudo (para limpar pastas legadas do usuário)
REAL_USER="${SUDO_USER:-$USER}"
REAL_HOME=$(getent passwd "$REAL_USER" | cut -d: -f6)

limpar_instalacao_legada() {
  if [ -n "$REAL_HOME" ] && [ -d "$REAL_HOME" ]; then
    rm -rf "$REAL_HOME/.local/share/siap-frequencia"
    for DIR in "${LEGACY_USER_DIRS[@]}"; do
      USER_DIR="${DIR/#$HOME/$REAL_HOME}"
      rm -f "$USER_DIR/${EXT_ID}.json" 2>/dev/null || true
    done
  fi
}

# Modo de desinstalação (--desinstalar ou --uninstall)
if [ "${1:-}" = "--desinstalar" ] || [ "${1:-}" = "--uninstall" ]; then
  echo "Removendo SIAP Frequência do sistema..."
  rm -rf "$INSTALL_DIR"
  for PDIR in "${POLICY_DIRS[@]}"; do
    rm -f "$PDIR/siap_frequencia.json" 2>/dev/null || true
  done
  limpar_instalacao_legada
  echo "Desinstalação concluída com sucesso (zero arquivos restantes)."
  exit 0
fi

echo "Instalando/Atualizando SIAP Frequência (v${VERSION})..."

# 1. Limpa resquícios do método antigo em ~/.local e External Extensions
limpar_instalacao_legada

# 2. Instala o .crx e o update.xml em /opt/siap-frequencia com permissões globais de leitura
mkdir -p "$INSTALL_DIR"
cp -f "$SCRIPT_DIR/siap-frequencia.crx" "$CRX_DEST"
chmod 755 "$INSTALL_DIR"
chmod 644 "$CRX_DEST"

cat > "$UPDATE_XML" <<EOF
<?xml version='1.0' encoding='UTF-8'?>
<gupdate xmlns='http://www.google.com/update2/response' protocol='2.0'>
  <app appid='${EXT_ID}'>
    <updatecheck codebase='file://${CRX_DEST}' version='${VERSION}' />
  </app>
</gupdate>
EOF
chmod 644 "$UPDATE_XML"

# 3. Registra a política gerenciada para Chrome, Chromium, Brave e Edge
for PDIR in "${POLICY_DIRS[@]}"; do
  mkdir -p "$PDIR"
  chmod 755 "$PDIR"
  cat > "$PDIR/siap_frequencia.json" <<EOF
{
  "ExtensionSettings": {
    "${EXT_ID}": {
      "installation_mode": "normal_installed",
      "update_url": "file://${UPDATE_XML}"
    }
  }
}
EOF
  chmod 644 "$PDIR/siap_frequencia.json"
done

echo ""
echo "============================================================"
echo " SIAP Frequência v${VERSION} instalado com sucesso!"
echo " Reinicie o navegador (ou abra edge://extensions / chrome://extensions)."
echo " Para remover no futuro, execute este instalador com:"
echo "   ./siap-frequencia-linux-${VERSION}.run -- --desinstalar"
echo "============================================================"