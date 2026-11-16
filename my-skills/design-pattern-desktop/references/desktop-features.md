# Recursos de desktop (ativar só se o app pedir)

## Bandeja + fechar-para-bandeja
Cargo: `tauri = { features = ["tray-icon"] }`. No `setup`:
```rust
let menu = Menu::with_items(app, &[&MenuItem::with_id(app, "show", "Abrir", true, None::<&str>)?,
                                   &MenuItem::with_id(app, "quit", "Sair", true, None::<&str>)?])?;
TrayIconBuilder::new()
    .icon(app.default_window_icon().unwrap().clone())
    .menu(&menu)
    .on_menu_event(|app, ev| match ev.id.as_ref() {
        "show" => { if let Some(w) = app.get_webview_window("main") { let _ = w.show(); let _ = w.set_focus(); } }
        "quit" => app.exit(0),
        _ => {}
    })
    .build(app)?;
```
Fechar → bandeja: `.on_window_event(|w, e| if let WindowEvent::CloseRequested { api, .. } = e { api.prevent_close(); let _ = w.hide(); })`.
Linux: bandeja exige `libappindicator3-dev` no build.

## Instância única
`tauri-plugin-single-instance`: segunda execução foca a janela existente. Sempre ative para apps com bandeja ou banco local (evita dois processos no mesmo SQLite).

## Atalho global
`tauri-plugin-global-shortcut`; registrar no Rust (`setup`) lendo o atalho das settings; falha ao registrar (atalho ocupado) **não** derruba o app — logue e siga. Re-registrar ao mudar a setting (unregister antigo → register novo). Capabilities: `global-shortcut:allow-register|unregister|is-registered`.

## Auto-lock / inatividade
- Timer em thread/`tauri::async_runtime::spawn` com `tokio::time::interval(1s)` checando `session.is_expired(timeout)`; ao expirar: zerar sessão e `app.emit("app-locked", ())`.
- Frontend escuta `listen("app-locked")` e volta para a tela de bloqueio; invalida o cache do Query.
- "Atividade" = qualquer command que passe por `with_session` chama `touch()`. Eventos só de UI (mouse) → command leve `touch_session` throttled (1×/15s).
- Bloquear ao minimizar: `WindowEvent::Focused(false)` + `is_minimized()`. Bloquear com sessão do SO bloqueada: Windows `WTSRegisterSessionNotification`/crate `windows`; Linux D-Bus `org.freedesktop.login1` (`zbus`) — justifique a dependência; se não for viável, avise o usuário em vez de fingir suporte.

## Clipboard com limpeza
Trait `ClipboardService { copy_and_schedule_clear(&self, value, secs) }`. Implementação: escreve com o plugin, guarda hash do valor, `spawn` dorme `secs` e só limpa se o clipboard atual ainda tiver o mesmo valor (comparar hash/valor). Nunca devolver o valor ao frontend para copiar — o command `copy_*` faz tudo no Rust.

## Múltiplas janelas
`WebviewWindowBuilder::new(app, "quick", WebviewUrl::App("index.html#/quick".into()))`. Adicione o label em `capabilities` (`"windows": ["main","quick"]`). Uma única bundle de frontend, escolha a tela pelo hash.

## Diálogos de arquivo / import-export
Prefira `tauri-plugin-dialog` para escolher caminho no frontend e **passe só o caminho** ao command Rust, que lê/grava (validando extensão e tamanho máximo). Evite `fs` plugin no frontend.

## Auto-start e updater
`tauri-plugin-autostart` (opt-in na settings, nunca ligado por padrão). Updater: só com chave de assinatura (`tauri signer generate`), endpoint HTTPS e `connect-src` liberado para ele; app 100% offline não usa updater.

## Persistência de janela
`tauri-plugin-window-state` se o usuário espera lembrar tamanho/posição.

## Notificações
`tauri-plugin-notification` + permissão `notification:default`; pedir permissão só na primeira necessidade.
