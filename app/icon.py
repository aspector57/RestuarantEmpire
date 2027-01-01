"""Draw app/icon.png and app/icon.icns: a dish under its cover, on the pass. Needs Pillow."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
N = 2048; here = Path(__file__).parent
def layer(): i = Image.new('RGBA', (N, N)); return i, ImageDraw.Draw(i)
def shade(mask, top, bottom):
    g = Image.linear_gradient('L').resize((N, N)); out = Image.composite(Image.new('RGBA', (N, N), bottom), Image.new('RGBA', (N, N), top), g)
    out.putalpha(mask); return out
def mask(draw): m = Image.new('L', (N, N)); draw(ImageDraw.Draw(m)); return m
tile = mask(lambda d: d.rounded_rectangle((200, 200, 1848, 1848), 370, fill=255))
im = Image.new('RGBA', (N, N))
shadow = Image.new('RGBA', (N, N), (0, 0, 0, 0)); shadow.paste((0, 0, 0, 110), (0, 24), tile); im.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(28)))
im.alpha_composite(shade(tile, '#2f7a63', '#0d2c27'))
glow, d = layer(); d.ellipse((480, 420, 1568, 1508), fill=(255, 205, 120, 120)); glow = glow.filter(ImageFilter.GaussianBlur(190)); im.alpha_composite(Image.composite(glow, Image.new('RGBA', (N, N)), tile))
table = mask(lambda d: d.rectangle((200, 1400, 1848, 1848), fill=255)); table = Image.composite(table, Image.new('L', (N, N)), tile); im.alpha_composite(shade(table, '#d98b52', '#4b2414'))
cast, d = layer(); d.ellipse((430, 1385, 1618, 1505), fill=(20, 8, 2, 170)); im.alpha_composite(cast.filter(ImageFilter.GaussianBlur(24)))
im.alpha_composite(shade(mask(lambda d: d.ellipse((410, 1290, 1638, 1450), fill=255)), '#fff3d8', '#c9a25f'))
im.alpha_composite(shade(mask(lambda d: (d.pieslice((540, 700, 1508, 1940), 180, 360, fill=255), d.ellipse((540, 1270, 1508, 1380), fill=255))), '#fff9ea', '#c08a3c'))
shine = Image.new('RGBA', (N, N), (255, 255, 255, 0)); d = ImageDraw.Draw(shine); d.arc((630, 790, 1410, 1900), 196, 246, fill=(255, 255, 255, 210), width=56); im.alpha_composite(shine.filter(ImageFilter.GaussianBlur(12)))
im.alpha_composite(shade(mask(lambda d: (d.ellipse((944, 560, 1104, 720), fill=255), d.rectangle((990, 680, 1058, 730), fill=255))), '#fff3d8', '#b47a30'))
im = im.resize((1024, 1024), Image.LANCZOS); im.save(here / 'icon.png', optimize=True); im.save(here / 'icon.icns'); im.save(here / 'icon.ico', sizes=[(s, s) for s in (16, 32, 48, 256)])
