#!/usr/bin/env bash
set -euo pipefail

destino=${1:?Informe um diretório de destino novo ou vazio}
if [[ -e "$destino" ]] && [[ -n "$(ls -A -- "$destino")" ]]; then
  echo "O diretório de destino precisa estar vazio." >&2
  exit 1
fi

mkdir -p -- "$destino"/{prototipo,motor/catalogo,motor/regras,simulacao,cartas}
cp -R -- catalogo "$destino/catalogo"
cp -- manifest.webmanifest service-worker.js "$destino/"
mkdir -p -- "$destino/pwa"
cp -- pwa/icone-{32,180,192,512,mascara-512}.png "$destino/pwa/"
cp -R -- prototipo/{index.html,estilo.css,enquadramentos.css,logo-nexoferas.png,pwa.mjs,interface,partida} "$destino/prototipo/"
cp -R -- prototipo/trilhas "$destino/prototipo/"
cp -- motor/catalogo/{index,csv}.mjs "$destino/motor/catalogo/"
cp -- motor/regras/{cartas,efeitos,rodada}.mjs "$destino/motor/regras/"
cp -- simulacao/{sorteio,estrategia}.mjs "$destino/simulacao/"
cp -- cartas/{condicoes,habilidades,itens,monstros,treinadores}.csv "$destino/cartas/"

for categoria in monstros habilidades condicoes treinadores itens; do
  for imagem in "imagens/$categoria/"*.png; do
    [[ -f "$imagem" && ${imagem##*/} =~ ^[0-9]+\.png$ ]] || continue
    mkdir -p -- "$destino/imagens/$categoria"
    cp -- "$imagem" "$destino/imagens/$categoria/"
  done
done

cat > "$destino/index.html" <<'EOF'
<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta http-equiv="refresh" content="0; url=./prototipo/">
  <link rel="icon" type="image/png" sizes="32x32" href="./pwa/icone-32.png?v=2">
  <title>Nexoferas</title>
</head>
<body>
  <a href="./prototipo/">Abrir a mesa de jogo</a>
</body>
</html>
EOF
