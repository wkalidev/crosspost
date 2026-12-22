# crosspost terminal demo, rendered with VHS: https://github.com/charmbracelet/vhs
#
#   npm run build
#   vhs docs/demo.tape        → docs/demo.gif (about 20 s)
#
# Runs offline only. A hidden setup copies posts/ into a temporary folder, so
# your .env is never loaded, and sets a fake DEVTO_API_KEY. Nothing here calls
# dev.to or Groq, and no key is ever typed on screen.

Output docs/demo.gif

Require node

Set Shell "bash"
Set FontFamily "JetBrains Mono"
Set FontSize 16
Set Width 1400
Set Height 760
Set Padding 28
Set LineHeight 1.25
Set Framerate 24
Set TypingSpeed 28ms
Set CursorBlink false
Set WindowBar Colorful
Set BorderRadius 12
Set Margin 0
Set Theme { "name": "wkalidev", "background": "#0C1022", "foreground": "#FFFFFF", "cursor": "#D6F048", "selection": "#2A3360", "black": "#0C1022", "red": "#FF6B6B", "green": "#D6F048", "yellow": "#FFD166", "blue": "#7AA2F7", "magenta": "#C792EA", "cyan": "#7DCFFF", "white": "#E6E8F2", "brightBlack": "#8A93B8", "brightRed": "#FF8787", "brightGreen": "#E4F77A", "brightYellow": "#FFE08A", "brightBlue": "#9AB8FF", "brightMagenta": "#D7A8F0", "brightCyan": "#A3E0FF", "brightWhite": "#FFFFFF" }

Hide
Type `export REPO="$PWD" && cd "$(mktemp -d)" && cp -r "$REPO/posts" . && unset GROQ_API_KEY && export DEVTO_API_KEY=demo-not-a-real-key FORCE_COLOR=1 && alias crosspost='node "$REPO/dist/cli.js"' && PS1='\[\e[38;2;214;240;72m\]❯\[\e[0m\] ' && clear`
Enter
Sleep 1s
Show

Type "crosspost --help"
Enter
Sleep 2.5s

Type "clear && crosspost check posts/usdc-fake-liquidity.md"
Enter
Sleep 2.5s

Type "clear && crosspost variants posts/usdc-fake-liquidity.md"
Enter
Wait+Screen@15s /AI Lounge ship/
Sleep 1.5s

Type "crosspost copy usdc-fake-liquidity x --part 4"
Enter
Wait+Screen@15s /Copied/
Sleep 1.5s

Type "clear && crosspost log"
Enter
Wait+Screen@15s /ailounge-ship.json/
Sleep 2.5s
