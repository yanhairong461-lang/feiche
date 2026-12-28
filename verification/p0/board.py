"""Place unretouched browser screenshots and their telemetry side by side."""
from pathlib import Path
from PIL import Image,ImageFont,ImageDraw
import json,math
here=Path(__file__).parent
def read(name):return json.loads((here/f'{name}.json').read_text(encoding='utf-8-sig'))
def text(x,y,s,size,color='#f2fbff'):
    font=ImageFont.truetype('C:/Windows/Fonts/msyhbd.ttc',size)
    draw.text((x,y),s,font=font,fill=color)
def panel(x,y,key,w):
    im=Image.open(here/f'{key}.jpg')
    assert im.width*16==im.height*9
    page.paste(im.resize((w,w*16//9),Image.Resampling.LANCZOS),(x,y))
page=Image.new('RGB',(1416,1050),'#081e32')
draw=ImageDraw.Draw(page)
text(24,15,'赤焰号   /   风车岛首段盘山弯',32)
text(931,22,'Chrome  ·  单车练习  ·  约 171 m',23,'#8fc8df')
for j,(key,label) in enumerate([('normal','普通转向'),('drift','长漂'),('clean','长漂 · 关闭轮迹和烟雾')]):
    x=24+460*j
    r=read(key)['apex']
    text(x,71,label,24,'#67e9e5')
    panel(x,120,key,450)
    text(x,937,f"侧滑 {abs(math.degrees(r['slip'])):.1f}°    时速 {r['vel']*3.6:.1f} km/h",23)
    text(x,979,f"横向偏移 {r['lat']:+.2f} m     集气 {r['energy']:.0%}",21,'#ffdf81')
page.save(here/'comparison.jpg',quality=95,subsampling=0)
page=Image.new('RGB',(1644,808),'#081e32')
draw=ImageDraw.Draw(page)
for j,(key,label) in enumerate([('grid-drift','六车竞速  /  漂移集气'),('four','四指操作  /  满槽手动释放'),('grid-nitro','六车竞速  /  出弯喷射'),('finish','三圈结算')]):
    x=12+408*j
    text(x,22,label,23,'#67e9e5')
    panel(x,78,key,396)
page.save(here/'race.jpg',quality=94,subsampling=0)
