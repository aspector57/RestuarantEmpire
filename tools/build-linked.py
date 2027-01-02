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

# Keep the four skylines in a single offline asset.
market_art = base64.b64encode((web / 'market-cities.jpg').read_bytes()).decode('ascii')
styles = styles.replace('url("market-cities.jpg")', 'url("data:image/jpeg;base64,' + market_art + '")')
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
# The menu's pictures travel inside the file: url(menu/x.webp) in title.css, MENU_ART['x.webp'] in title.js.
KINDS = {'.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2'}
menu_art = {f.name: f'data:{KINDS[f.suffix]};base64,' + base64.b64encode(f.read_bytes()).decode() for f in sorted((web / 'room/menu').glob('*')) if f.suffix in KINDS}
title_css = re.sub(r'/\*.*?\*/', '', (web / 'room/title.css').read_text(), flags=re.S)
lost = set(re.findall(r'url\(menu/([^)]+)\)', title_css)) - set(menu_art)
assert not lost, f'title.css names pictures that are not in web/room/menu: {lost}'
title_css = re.sub(r'url\(menu/([^)]+)\)', lambda m: f'url({menu_art[m[1]]})', title_css)
title_css += re.sub(r'/\*.*?\*/', '', (web / 'room/story.css').read_text(), flags=re.S)       # conversations
title_css += re.sub(r'/\*.*?\*/', '', (web / 'room/creators.css').read_text(), flags=re.S)
assert '</style' not in title_css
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
#unsaved{position:fixed;left:max(8px,min(36vw,calc(100vw - 460px)));top:94px;z-index:45;max-width:min(440px,92vw);padding:12px 16px;background:#7c2316;color:#fff9ec;border-radius:8px;font-size:14px;line-height:1.4}#unsaved[hidden]{display:none}#unsaved button{margin-left:8px;background:none;border:1px solid #fff9ec;color:inherit;border-radius:5px;padding:3px 9px}
#overheard{position:absolute;left:50%;top:68px;transform:translateX(-50%);z-index:6;max-width:min(480px,90%);padding:10px 16px;border-radius:10px;background:#102823d9;color:#fff6e4;font:16px/1.4 Georgia,serif;pointer-events:none}.titled #overheard{display:none}
header strong{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:34vw;display:block}
''' + title_css + '</style>')
swap('<div><small>Dinner</small><b id="clock">', '<div><small>Bank</small><b id="bank">—</b></div><div><small>Time</small><b id="clock">')
swap('<div><small>The Pass</small><strong>One Street</strong></div>', '<div><small id="streetName">One Street</small><strong id="houseName">The Pass</strong></div>')
swap('<button id="nextCam" onclick="turn(1)">Rotate ↷</button>', '<button id="nextCam" onclick="turn(1)">Rotate ↷</button><button id="soundButton" onclick="SOUND.start();SOUND.settings()">Sound</button><button id="menuButton" onclick="TITLE.show()" title="Title screen (Esc)">Menu</button>')
# The credits as the title screen shows them: the same file, without its marks.
plain = re.sub(r'\*\*|`|^#+ ', '', (web / 'room/CREDITS.md').read_text(), flags=re.M)
boot = 'edit();requestAnimationFrame(frame);'
linked = (web / 'room/sound.js').read_text() + '\n' + ''.join((web / f'room/{f}.js').read_text() for f in ('art', 'seasons', 'front', 'real', 'people', 'looks')) + room + '\n' + (web / 'room/walls.js').read_text() + ''.join((web / f'room/{f}.js').read_text() for f in ('camera', 'story', 'noticing', 'guide', 'creators', 'door')) + 'const MENU_ART=' + json.dumps(menu_art) + ';\n' + (web / 'room/title.js').read_text().replace("/* CREDITS */''", json.dumps(plain)) + (web / 'room/linked.js').read_text()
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
