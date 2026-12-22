# crosspost terminal demo, rendered with VHS: https://github.com/charmbracelet/vhs
#
#   vhs docs/demo.tape        → docs/demo.gif (about 20 s)
#
# Run it from the repo root after `npm run build`, with DEVTO_API_KEY in .env.
# The devto step creates one dev.to draft the first time, then updates that same
# draft on every re-recording (crosspost finds it in .crosspost/log.json).

Output docs/demo.gif

Require node

Set Shell "bash"
Set FontFamily "JetBrains Mono"
Set FontSize 17
Set Width 1200
Set Height 680
Set Padding 28
Set LineHeight 1.25
Set TypingSpeed 35ms
Set CursorBlink false
Set WindowBar Colorful
Set BorderRadius 12
Set Margin 0
Set Theme { "name": "wkalidev", "background": "#0C1022", "foreground": "#FFFFFF", "cursor": "#D6F048", "selection": "#2A3360", "black": "#0C1022", "red": "#FF6B6B", "green": "#D6F048", "yellow": "#FFD166", "blue": "#7AA2F7", "magenta": "#C792EA", "cyan": "#7DCFFF", "white": "#E6E8F2", "brightBlack": "#8A93B8", "brightRed": "#FF8787", "brightGreen": "#E4F77A", "brightYellow": "#FFE08A", "brightBlue": "#9AB8FF", "brightMagenta": "#D7A8F0", "brightCyan": "#A3E0FF", "brightWhite": "#FFFFFF" }

Hide
Type "alias crosspost='node dist/cli.js' && clear"
Enter
Show

Type "crosspost check posts/usdc-fake-liquidity.md"
Sleep 300ms
Enter
Sleep 2.5s

Type "crosspost devto posts/usdc-fake-liquidity.md"
Sleep 300ms
Enter
Sleep 4s

Type "clear && crosspost variants posts/usdc-fake-liquidity.md"
Sleep 300ms
Enter
Sleep 3.5s

Type "crosspost copy usdc-fake-liquidity x --part 4"
Sleep 300ms
Enter
Sleep 3s
