# ATG for DeepSeek Harness

Type `/atg` in a DeepSeek Harness conversation to bring up 奥特钢, the ATG desktop buddy. It sways harder the busier the agent is, and knocks on the screen when an approval waits for you. It never comes up uncalled. The first `/atg` downloads about 100 MB (Electron and Live2D Cubism Core) and takes a minute or two.

Install: **Plugins** > **Add plugin**, then enter `https://github.com/PYCST-DDZYL/green-buddy`.

The plugin keeps a tiny log per conversation in `~/.atg-plugin/dsh/` with tool names and turn boundaries only. It holds no prompt text, arguments or output, and is deleted after two days.
