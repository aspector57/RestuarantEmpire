"""Independent offline playtest against a pinned management engine."""
from pathlib import Path
import re
web=Path(__file__).resolve().parents[1]/'web'
# Vendored, byte-for-byte snapshot from Claude's branch. See docs/claude-snapshot.
files="rules difficulty books rival guests shifts events scenes openings people career franchise projects firsts streets years advisor floor sim".split()
core='\n'.join((web/'core'/f'{k}.js').read_text() for k in files)
html=(web/'Dinner3D.html').read_text()
html=html.replace('</style>',"""
#tools[hidden],#start[hidden],#familyButton[hidden]{display:none}
#story button,#checks button{width:100%;margin-top:6px;text-align:left;padding:10px 12px}
#story button{background:#1c493d;color:#fff9ec}
#story p{line-height:1.4;margin:6px 0 10px}
#story h3{font:24px Georgia;margin:10px 0}
</style>""",1)
boot='edit();requestAnimationFrame(frame);'
assert html.count(boot)==1
bridge=(web/'room/linked.js').read_text()
assert bridge.count('/* CORE */')==1
html=html.replace(boot,bridge.replace('/* CORE */',core).replace('</script','<\\/script'))
(web/'DinnerLinked.html').write_text(html)
