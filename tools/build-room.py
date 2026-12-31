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
(root/'Dinner3D.html').write_text(html)

# A personal edition can embed a private illustration without publishing it.
if __name__ == '__main__':
    import argparse
    import base64
    parser = argparse.ArgumentParser()
    parser.add_argument('--family-art',type=Path,help='Local JPEG illustration for Family Night')
    art = parser.parse_args().family_art
    if art:
        encoded = base64.b64encode(art.read_bytes()).decode('ascii')
        personal = html.replace('<!-- private-family-art -->',
            '<img alt="Six regulars and their puppy" src="data:image/jpeg;base64,'+encoded+'">')
        personal = personal.replace('let familyNight=false; // private-edition-default','let familyNight=true;')
        (root/'DinnerFamily.html').write_text(personal)
