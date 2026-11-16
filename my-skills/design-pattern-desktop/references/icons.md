# Ícone do app

Todo app sai com ícone próprio — o padrão do template Tauri (logo Tauri) parece app inacabado.

## Fluxo
1. **Fonte**: um PNG quadrado ≥ 1024×1024, fundo transparente (ou SVG). Prioridade:
   a. arquivo que o usuário já forneceu;
   b. senão, **gerar um SVG simples** (glifo + cantos arredondados + cor do accent do tema) em `assets-src/icon.svg` e rasterizar: `rsvg-convert -w 1024 -h 1024 icon.svg -o app-icon.png` (ou `magick -background none icon.svg -resize 1024x1024 app-icon.png`; se nenhum existir, instale `librsvg2-bin` ou use `bunx sharp-cli`);
   c. diga ao usuário que o ícone é provisório e que ele pode trocar o PNG e rodar o comando de novo.
   Design: forma reconhecível em 16 px, 1 cor de destaque + neutro, sem texto, ~10% de margem segura.
2. **Gerar todos os tamanhos**: `bun tauri icon app-icon.png` (cria `src-tauri/icons/`: `32x32.png`, `128x128.png`, `128x128@2x.png`, `icon.icns`, `icon.ico`, `icon.png`, Square*Logo e mobile). Apague as pastas `android/` e `ios/` se o app é só desktop (reduz ruído no repo).
3. **Referenciar** em `tauri.conf.json` → `bundle.icon`: `icons/32x32.png`, `icons/128x128.png`, `icons/128x128@2x.png`, `icons/icon.icns`, `icons/icon.ico`.
4. **Frontend**: copie para `public/favicon.png` e referencie no `index.html` (`<link rel="icon" href="/favicon.png">`); remova `vite.svg`/`tauri.svg`. Se houver logo na UI (tela de unlock/sobre), use o mesmo arquivo.
5. **Bandeja**: `app.default_window_icon()` já usa este ícone. No Linux/macOS um glifo monocromático legível em fundo claro e escuro costuma ficar melhor — se o app usa bandeja, gere também `icons/tray.png` (32×32, silhueta) e carregue com `Image::from_bytes(include_bytes!("../icons/tray.png"))`.
6. Guarde a fonte (`assets-src/icon.svg` + `app-icon.png`) no repo para regenerar depois.

## Verificação
`ls src-tauri/icons` mostra `icon.ico` e `icon.icns`; `bun tauri dev` mostra o ícone na janela/taskbar; sem referências ao logo padrão do Tauri no `index.html`/`public/`.
