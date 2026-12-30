"""Build the offline edition. No network access or server required."""
from pathlib import Path
import re
root=Path(__file__).resolve().parents[1]/'web'
room=root/'room'
def inline(match):
    code=(room/match[1]).read_text()
    if match[1]=='three.min.js':
        code='/*'+(room/'LICENSE').read_text()+'*/\n'+code
    return '<script>\n'+code.replace('</script','<\\/script')+'\n</script>'
html=re.sub(r'<script src="([\w.]+)"></script>',inline,(room/'index.html').read_text())
assert 'script src=' not in html
(root/'OneStreet.html').write_text(html)
