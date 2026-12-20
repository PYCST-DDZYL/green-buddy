<h1 align="center">ATG plugin · 奥特钢</h1>

<p align="center">Un pequeño personaje verde, «奥特钢» (Aotegang), que vive en tu escritorio y trabaja junto a tu agente de programación con IA.<br>Es el hermano verde del naranja <a href="https://github.com/PYCST-DDZYL/DA-plugin">奥德刚 (DA plugin)</a>: puedes instalar y usar los dos a la vez.</p>

<p align="center">
  <a href="README.md"><img alt="简体中文" src="https://img.shields.io/badge/%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-555?style=for-the-badge"></a>
  <a href="README.en.md"><img alt="English" src="https://img.shields.io/badge/English-555?style=for-the-badge"></a>
  <a href="README.es.md"><img alt="Español" src="https://img.shields.io/badge/Espa%C3%B1ol-12946e?style=for-the-badge"></a>
</p>

<p align="center">
  <img src="docs/wobble.webp" width="220" alt="Cuanto más trabaja la IA, más se bambolea 奥特钢">
  <img src="docs/knock.webp" width="220" alt="Golpea la pantalla cuando la IA te espera">
  <img src="docs/sleep.webp" width="220" alt="Si tardas demasiado, se duerme">
</p>
<p align="center"><sub>Cuanto más trabaja la IA, más se bambolea 奥特钢 · Golpea la pantalla cuando la IA te espera · Si tardas demasiado, se duerme</sub></p>

---

## Qué hace

- Cuanto más trabaja la IA, más se bambolea 奥特钢; celebra cuando termina
- Cuando la IA espera a que permitas algo, 奥特钢 golpea la pantalla; si tardas, rebota, y si tardas más, se duerme
- Cuando está libre, de vez en cuando mira a los lados, guiña un ojo, tararea, hace globos de chicle o se echa una siesta
- Haz clic en él y reacciona
- Solo sigue la conversación desde la que lo llamaste, en esa app; el trabajo de otras apps no lo mueve. Llámalo en otro sitio para cambiar

## Cómo llamarlo

| Dónde | Escribe |
| --- | --- |
| Claude Code | `/atg` |
| Codex | `$ATG` |
| DeepSeek Harness | `/atg` |
| Antigravity | `/atg`, elige atg en el menú que aparece y pulsa Enter para enviar; la primera vez pide permiso para el comando: elige «always allow» y no vuelve a preguntar |

La primera llamada descarga unos 100 MB: espera un minuto o dos. Nunca aparece por su cuenta: solo cuando lo llamas.

## Visualización

Clic derecho → «显示方式» (Display) → «在所有软件里都显示» (mostrar en todas las apps):

- **Activado** (por defecto): aparece sobre cualquier app
- **Desactivado**: solo aparece con un agente de programación (Claude Code, Codex, DeepSeek Harness, Antigravity) al frente

## Instalación (Claude Code)

Envía esto a Claude Code:

```
Instálame este plugin de Claude Code: https://github.com/PYCST-DDZYL/green-buddy
Ejecuta en orden:
claude plugin marketplace add PYCST-DDZYL/green-buddy
claude plugin install atg-plugin@atg-plugin
(Si no encuentras el comando claude, usa el programa al que apunta la variable de entorno CLAUDE_CODE_EXECPATH)
```

Luego abre una conversación nueva y escribe `/atg` para llamarlo.

## Instalación (Codex)

En la app de ChatGPT cambia a **Codex** (no Chat ni Work) y envía esto:

```
Instálame este plugin de Codex: https://github.com/PYCST-DDZYL/green-buddy
Ejecuta en orden (si el sandbox bloquea alguno, pide ejecutarlo fuera del sandbox):
codex plugin marketplace add PYCST-DDZYL/green-buddy
codex plugin add atg-plugin@atg-plugin
Después ejecuta una vez codex/start.ps1 del plugin (con powershell -ExecutionPolicy Bypass -File;
macOS / Linux: codex/start.sh), fuera
del sandbox: descarga lo que 奥特钢 necesita (unos 100 MB) y hace aparecer a 奥特钢
Al terminar, dime que $ATG lo llama
```

Una vez instalado, escribe `$ATG` para llamarlo. También se recomienda confiar en sus hooks (opcional; funciona sin ello): en la app de Codex abre ATG plugin en la página Plugins y pulsa «Trust all» en Hooks; en la CLI escribe `/hooks`.

## Instalación (DeepSeek Harness)

En la app de escritorio de DeepSeek Harness, envía esto:

```
Instálame este plugin: https://github.com/PYCST-DDZYL/green-buddy
Usa install_bundle de plugin_manager con target github:PYCST-DDZYL/green-buddy
```

Después abre una conversación nueva y escribe `/atg` para llamarlo. También puedes instalarlo tú: Plugins → Add plugin, e introduce `github:PYCST-DDZYL/green-buddy`.

## Instalación (Antigravity)

En Antigravity (la app de escritorio o la CLI agy), envía esto:

```
Instálame este plugin de Antigravity: https://github.com/PYCST-DDZYL/green-buddy
Clónalo con git en ~/.gemini/config/plugins/atg-plugin (en Windows %USERPROFILE%\.gemini\config\plugins\atg-plugin; si ya está, haz git pull dentro)
Luego ejecuta una vez su antigravity/install.ps1 (con powershell -ExecutionPolicy Bypass -File; en macOS / Linux: sh antigravity/install.sh)
```

Después abre una conversación nueva y escribe `/atg` para llamarlo.

## Más

Mover: arrastrar · Tamaño: rueda del ratón · Ajustes: clic derecho · No lo encuentras: llámalo otra vez y salta a la pantalla donde está el ratón

Probado en Windows. macOS y Linux usan el mismo código que 奥德刚 y deberían funcionar, pero 奥特钢 aún no se ha probado allí.

Si algo falla: 奥特钢 anota por qué se cerró en `%USERPROFILE%\.atg-plugin\atg.log` (macOS / Linux: `~/.atg-plugin/atg.log`); adjúntalo a un issue.

## Cambiar su aspecto (Live2D)

Los archivos fuente de Live2D están en [`live2d/`](live2d/): `aotegang.cmo3` (proyecto de Cubism Editor, con las texturas dentro) y `aotegang.psd` (ilustración por capas).
Ábrelos con Live2D Cubism Editor, edítalos, expórtalos como moc3 y ponlos en `app/model/`; consulta [live2d/README.md](live2d/README.md). Úsalos y cámbialos libremente.

## Créditos y licencia

- El código viene de [奥德刚 (DA plugin)](https://github.com/PYCST-DDZYL/DA-plugin), GPL-3.0.
- El rig (mallas, deformadores, física) sigue el modelo libre 刚的门 de Xnmk029: [Xnmk029/L2D_library](https://github.com/Xnmk029/L2D_library), GPL-3.0.
- Todo el repositorio es GPL-3.0 ([LICENSE](LICENSE)): úsalo, cámbialo y compártelo libremente; mantén abiertas las versiones modificadas.
- Live2D Cubism Core no está en el repositorio: se descarga de Live2D la primera vez, bajo la licencia propia de Live2D.
