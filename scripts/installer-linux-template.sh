#!/usr/bin/env bash
set -e

EXT_ID="__EXT_ID__"
VERSION="__VERSION__"
INSTALL_DIR="$HOME/.local/share/siap-frequencia"
CRX_DEST="$INSTALL_DIR/siap-frequencia.crx"

NAVEGADORES=(
  "$HOME/.config/google-chrome/External Extensions"
  "$HOME/.config/chromium/External Extensions"
  "$HOME/.config/BraveSoftware/Brave-Browser/External Extensions"
  "$HOME/.config/microsoft-edge/External Extensions"
)

if [ "$1" = "--desinstalar" ] || [ "$1" = "--uninstall" ]; then
  echo "Removendo SIAP Frequência do sistema..."
  for DIR in "${NAVEGADORES[@]}"; do
    rm -f "$DIR/${EXT_ID}.json"
  done
  rm -rf "$INSTALL_DIR"
  echo "Desinstalação concluída com sucesso (zero arquivos restantes)."
  exit 0
fi

echo "Instalando/Atualizando SIAP Frequência (v${VERSION})..."
mkdir -p "$INSTALL_DIR"
cp -f "$(dirname "$0")/siap-frequencia.crx" "$CRX_DEST"

for DIR in "${NAVEGADORES[@]}"; do
  PARENT_DIR="$(dirname "$DIR")"
  if [ -d "$PARENT_DIR" ]; then
    mkdir -p "$DIR"
    cat > "$DIR/${EXT_ID}.json" <<EOF
{
  "external_crx": "${CRX_DEST}",
  "external_version": "${VERSION}"
}
EOF
  fi
done

echo ""
echo "============================================================"
echo " SIAP Frequência v${VERSION} instalado com sucesso!"
echo " Reinicie o navegador (ou abra chrome://extensions) para usar."
echo " Para remover no futuro: clique em 'Remover' no navegador"
echo " ou execute este instalador com: --desinstalar"
echo "============================================================"