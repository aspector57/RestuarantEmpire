"""Build web/Restaurant3D.html: the 3D room, the rules and the management screens in one offline file.

    python3 -B tools/build-room.py && python3 -B tools/build-linked.py
"""
from pathlib import Path
import base64
import json
import re

web = Path(__file__).resolve().parents[1] / 'web'
page = (web / 'pass.html').read_text()
core = '\n'.join((web / src).read_text() for src in re.findall(r'<script src="(core/[\w]+\.js)"></script>', page))
script = re.findall(r'<script>(.*?)</script>', page, re.S)
assert len(script) == 1
styles = re.search(r'<style>(.*?)</style>', page, re.S)[1]
body = re.sub(r'<script.*?</script>', '', page.split('</style>', 1)[1], flags=re.S)

# The page's styles, rehoused in a panel: its root is the panel and it is always in daylight.
styles = re.sub(r'@media \(prefers-color-scheme: light\)', '@media all', styles)
styles = styles.replace(':root[data-theme="dark"]', ':host([data-theme="dark"])').replace(':root[data-theme="light"]', ':host([data-theme="light"])')
styles = styles.replace(':root', ':host')
styles = re.sub(r'(?m)^( *)body(?=[ {:])', r'\1.pagebody', styles)
styles += '''
:host{ --ground:#efe5d2; --surface:#fffaf0; --raised:#fffdf7; --line:#dacfb9; --ink:#193e36; --muted:#5d6f66; --faint:#8a8f80; --heat:#b84327; --heat-dim:#d98a5c; --paper:#fffdf8; }
:host([hidden]){ display:none }
.desktop{ position:absolute; inset:0; overflow:auto; background:var(--ground) }
.deskbar{ position:sticky; top:0; z-index:5; display:flex; align-items:center; justify-content:space-between; gap:12px; padding:12px 22px; background:#102e2a; color:ivory; border-bottom:1px solid #ba9359 }
.deskbar b{ font:normal 24px Georgia,serif }
.pagebody{ min-height:100% } .masthead, #servicebox, #seedline{ display:none !important }
.pass{ top:78px }
[hidden]{ display:none !important }
'''
assert not re.search(r'(?<![\w.])body(?=[{:])', styles), 'a page style was missed'

room = (web / 'room/backroom.js').read_text()
for mark, text in (('/* PAGE BODY */', json.dumps('<style>' + styles + '</style>' + body)), ('/* CORE */', core), ('/* PAGE */', script[0])):
    assert room.count(mark) == 1, mark
    room = room.replace(mark, text)

html = (web / 'Dinner3D.html').read_text()
def swap(old, new):
    global html
    assert html.count(old) == 1, old
    html = html.replace(old, new)

swap('</style>', '''
#backroom{position:fixed;inset:0;z-index:20}#backroom[hidden]{display:none}
#tools[hidden],#start[hidden],#familyButton[hidden]{display:none}
#story button,#checks button{width:100%;margin-top:6px;text-align:left;padding:10px 12px}
#story button{background:#1c493d;color:#fff9ec}
#story p{line-height:1.4;margin:6px 0 10px}
#story h3,.lesson h3{font:21px/1.2 Georgia;margin:8px 0}
.desk{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin:12px 0}.desk button{text-align:left;padding:12px;min-height:58px;background:#1c5246;color:#fff}.desk button:hover{background:#2a705e}.desk em{color:#ffdb95}
.plain{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}.lesson{padding:12px;background:#e4ebd9;border-radius:7px;margin:0 0 12px}
header b,.row b{white-space:nowrap}.check[disabled]{cursor:default}
@media(max-width:760px){header small{font-size:8px;white-space:nowrap}header>div:nth-of-type(5){display:none}header b{font-size:13px}}
@media(min-width:761px){html,body{height:100%;overflow:hidden}}
.titled header,.titled aside,.titled footer,.titled #hint{display:none}.titled main{display:block;height:100dvh}.titled section{height:100%}
.check b,.check span:last-child{white-space:nowrap}
#title-screen{position:fixed;inset:0;z-index:30;overflow:auto;color:#fff6e4;background:linear-gradient(90deg,#0c211eF2 0,#0c211ed9 30%,#0c211e66 58%,#0c211e1a 100%)}
.titlebox{display:flex;flex-direction:column;gap:9px;width:min(480px,94vw);min-height:100%;justify-content:center;padding:30px 0 30px clamp(20px,6vw,90px)}
.titlebox.credits{width:min(730px,94vw)}
.titlebox h1{font:400 clamp(60px,9vw,104px)/.95 Georgia,serif;margin:2px 0 26px;letter-spacing:-2px;text-shadow:0 4px 30px #0009}
.titlebox h2{font:400 27px Georgia,serif;margin:0 0 6px}.titlebox small{color:#ebbe84;font-size:12px;letter-spacing:3px}
.titlebox button{background:#fff6e412;color:#fff6e4;border:1px solid #ffffff2b;border-radius:10px;padding:13px 18px;font:600 16px system-ui;text-align:left}
.titlebox button:hover,.titlebox button:focus-visible{background:#fff6e42e;border-color:#ebbe84;outline:0}
.titlebox button.main{background:#b84327;border-color:#d66a4a}.titlebox button.main:hover,.titlebox button.main:focus-visible{background:#cd5233}
.titlebox button.hot{background:#8f2413}.titlebox em{color:#f3dcb6;font-size:13px;font-weight:400;margin-top:5px}
.titlebox .slot{padding:13px 16px;border:1px solid #ffffff2b;border-radius:10px;background:#0000003d}.titlebox .slot b{font:400 21px Georgia,serif}
.titlebox .acts{display:flex;gap:7px;margin-top:10px}.titlebox .acts button{padding:7px 13px;font-size:13px}
.titlebox .titlenote{background:#ebbe84;color:#2b2118;padding:10px 14px;border-radius:8px;margin:0;font-weight:600}
.titlebox pre{white-space:pre-wrap;font:13px/1.5 system-ui;max-height:52vh;overflow:auto;background:#0000003d;padding:16px;border-radius:10px;margin:0;user-select:text}
header strong{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:34vw;display:block}
</style>''')
swap('<div><small>Dinner</small><b id="clock">', '<div><small>Bank</small><b id="bank">—</b></div><div><small>Time</small><b id="clock">')
swap('<div><small>The Pass</small><strong>One Street</strong></div>', '<div><small id="streetName">One Street</small><strong id="houseName">The Pass</strong></div>')
swap('<button id="nextCam" onclick="turn(1)">Rotate ↷</button>', '<button id="nextCam" onclick="turn(1)">Rotate ↷</button><button id="soundButton" onclick="SOUND.start();SOUND.settings()">Sound</button><button id="menuButton" onclick="TITLE.show()" title="Title screen (Esc)">Menu</button>')
# The credits as the title screen shows them: the same file, without its marks.
plain = re.sub(r'\*\*|`|^#+ ', '', (web / 'room/CREDITS.md').read_text(), flags=re.M)
boot = 'edit();requestAnimationFrame(frame);'
linked = (web / 'room/sound.js').read_text() + '\n' + ''.join((web / f'room/{f}.js').read_text() for f in ('art', 'real', 'people')) + room + '\n' + (web / 'room/walls.js').read_text() + (web / 'room/title.js').read_text().replace("/* CREDITS */''", json.dumps(plain)) + (web / 'room/linked.js').read_text()
swap(boot, linked.replace('</script', '<\\/script'))
swap('Open Dinner3D.html in a browser', 'Open this file in a browser')
# The studio's card comes first in the page, so it is on screen while everything after it is still being read.
card = base64.b64encode((web / 'room/studio.webp').read_bytes()).decode()
swap('<header>', f'''<div id="studio" role="img" aria-label="Spector Brothers Studios"><i></i></div>
<style>#studio{{position:fixed;inset:0;z-index:60;background:#0d0b14;transition:opacity .7s;cursor:pointer}}#studio.gone{{opacity:0;pointer-events:none}}
#studio i{{position:absolute;inset:0;background:url(data:image/webp;base64,{card}) center/cover;animation:studio 2.6s ease-out both}}
@keyframes studio{{from{{opacity:0;transform:scale(1.05)}}35%{{opacity:1}}to{{opacity:1;transform:none}}}}
@media(max-aspect-ratio:1/1){{#studio i{{background-size:175vw auto;background-repeat:no-repeat}}}}@media(prefers-reduced-motion:reduce){{#studio i{{animation:none}}}}</style>
<script>(()=>{{ // gone once the game is ready and it has been seen, or at a click
 const card=document.getElementById&&document.getElementById('studio');let again=false,seen=0;
 if(!card||!card.remove)return;
 try{{again=!!sessionStorage.getItem('one-street-go')||sessionStorage.getItem('one-street-studio')}}catch(_){{}}
 if(again||/play|software/.test(location.hash)){{card.remove();return}}
 const go=()=>{{if(card.classList.contains('gone'))return;card.classList.add('gone');setTimeout(()=>card.remove(),750);try{{sessionStorage.setItem('one-street-studio','1')}}catch(_){{}}}};
 requestAnimationFrame(()=>requestAnimationFrame(()=>{{seen=Date.now()}}));      // its time counts from when it is really on the screen
 const wait=()=>seen&&Date.now()-seen>2900?go():setTimeout(wait,60);
 addEventListener('load',()=>{{wait();card.onclick=go;addEventListener('keydown',go,{{once:true}})}});
}})()</script>
<header>''')
# Shapes, pictures and motion travel as text the scripts unpack.
sounds = {f.name: base64.b64encode(f.read_bytes()).decode() for f in sorted((web / 'room/sound').glob('*.mp3'))}
sounds['manifest.json'] = base64.b64encode((web / 'room/sound/manifest.json').read_bytes()).decode()
html = html.replace('<script>', '<script type="text/plain" id="sound-pack">' + json.dumps(sounds) + '</script>\n<script>', 1)
for name in ('room', 'people'):
    art = base64.b64encode((web / f'room/{name}.bin').read_bytes()).decode()
    html = html.replace('<script>', f'<script type="text/plain" id="{name}-art">{art}</script>\n<script>', 1)
out = web / 'Restaurant3D.html'
html = html.replace('<script', '<!--\n' + (web / 'room/CREDITS.md').read_text().replace('--', '- -') + '-->\n<script', 1)
assert 'Copyright (c) 2020 Microsoft' in html
out.write_text(html)
print('wrote', out.relative_to(web.parent), f'{out.stat().st_size / 1e6:.1f} MB')
