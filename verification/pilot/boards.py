"""Arrange unretouched Blender renders, supplied artwork and browser captures as labelled evidence."""
from PIL import Image, ImageFont, ImageDraw,ImageOps
from pathlib import Path
import sys
here=Path(__file__).resolve().parent
src=Path(sys.argv[1])
def im(n):return Image.open(here/(n+'.png')).convert('RGB')
def crop(image,rect):
    return image.crop(tuple(int(t*image.size[k%2]) for k,t in enumerate(rect)))
def board(name,title,labels,rows,w=500,h=397):
    gap=10
    canvas=Image.new('RGB',(gap+(gap+w)*len(labels),108+len(rows)*(h+gap)),(14,26,43))
    d=ImageDraw.Draw(canvas)
    def label(x,y,n,size,color):
        d.text((x,y),n,font=ImageFont.truetype('C:/Windows/Fonts/msyhbd.ttc',size),fill=color)
    label(16,9,title,31,'#f9fbff')
    for i,heading in enumerate(labels):
        x=gap+(gap+w)*i
        label(x+4,61,heading,22,'#ffbe54' if i==len(labels)-1 else '#afc5e0')
        for j,row in enumerate(rows):
            item=row[i]
            if type(item)==str:item=im(item)
            cell=ImageOps.pad(item.convert('RGB'),(w,h),color=item.convert('RGB').getpixel((1,1)))
            canvas.paste(cell,(x,108+(h+gap)*j))
    canvas.save(here/(name+'.jpg'),quality=94,subsampling=0)
ref=Image.open(src/'reference/02_red_roadster_V21.png')
def cell(n):return crop(ref,((n%2)*.5,(n//2)*.475,(n%2)*.5+.5,.473 if n<2 else 1))
dragon=Image.open(src/'input/01_huobao_character.png').convert('RGBA')
white=Image.new('RGB',dragon.size,(240,240,243));white.paste(dragon,mask=dragon.getchannel('A'))
board('review','极速岛屿   /   火宝与赤焰号      ·      近景 GLB 回读',['原始设定图','V2.1     9135bb4','PILOT     单组试验'],[
 [crop(white,(.29,0,.72,.445)),'v21face','pilotface'],[cell(3),'v214','pilot4']]+[[cell(j),'v21shell'+str(j),'pilotshell'+str(j)] for j in range(3)],520,374)
board('angles','火宝驾驶姿态     /     同镜头 · 同灯光 · RTX 3060 OptiX',['V2.1     9135bb4','PILOT     单组试验'],[['v21'+str(i),'pilot'+str(i)] for i in [0,1,2,3]],570,460)
board('raw','生成高模检查     /     原始 GLB · 未绑定',['正面','侧面','背面','斜前方'],[[n+str(j) for j in range(4)] for n in ['huobao','chiyan']],410,384)
board('game','实机网页     /     Chrome · 同一赛道 · 竖屏',['原版   ·   车库','试验版   ·   车库','原版   ·   追尾','试验版   ·   追尾'],[['v21_garage','pilot_garage','v21_nitro','pilot_nitro']],396,704)
board('chase','风车岛     /     追尾构图对照',['构图目标   ·   原画','原版   ·   Chrome','试验版   ·   Chrome'],[[Image.open(next((here.parents[1]/'reference/v21').glob('00*'))),'v21_chase','pilot_chase']],396,704)
