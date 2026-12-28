"""Compose labeled evidence sheets from actual game captures and imported GLB turntables."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont,ImageOps
from os import environ
here=Path(__file__).parent
src=Path(environ['MIKA'])/'input'
def sheet(file,title,rows,w,h):
    margin=24
    canvas=Image.new('RGB',(w*len(rows[0][1])+2*margin+8*(len(rows[0][1])-1),margin*2+56+(h+56)*len(rows)),'#0a1926')
    d=ImageDraw.Draw(canvas)
    def text(x,y,t,size,col):
        d.text((x,y),t,font=ImageFont.truetype('C:/Windows/Fonts/msyhbd.ttc',size),fill=col)
    text(margin,margin,title,32,'#ffffff')
    for i,(label,pics) in enumerate(rows):
        top=margin+56+(h+56)*i
        text(margin,top+9,label,23,'#73e1e6')
        for j,pic in enumerate(pics):
            image=ImageOps.contain(Image.open(here/pic).convert('RGB'),(w,h),Image.Resampling.LANCZOS)
            canvas.paste(image,(margin+(w+8)*j+(w-image.width)//2,top+51+(h-image.height)//2))
    canvas.save(here/file,quality=94,subsampling=0)
sheet('game.jpg','米卡  /  青澜号     ·     风车岛实时画面',[
  ('V2.1     正面   /   侧面   /   背面',[f'v21_{v}.jpg' for v in ['front','side','rear']]),
  ('试验版     相同距离与视场角',[f'pilot_{v}.jpg' for v in ['front','side','rear']]),
  ('试验版     起点斜视   /   行驶转向   /   玩家追尾镜头',['pilot_quarter.jpg','pilot_drive.jpg','pilot_chase.png'])],512,461)
sheet('models.jpg','米卡  /  青澜号     ·     造型核对',[
  ('混元输入原图     角色与三视图',[src/f for f in ['01_mika_character.png','03_mika_car_front.png','02_mika_car_side.png','04_mika_car_rear.png']]),
  ('原始高模     角色与车体分开渲染',[f'driver0.png','kart0.png','kart1.png','kart2.png']),
  ('V2.1     游戏近景 GLB',[f'v21{i}.png' for i in [3,0,1,2]]),
  ('试验版     游戏近景 GLB，和 V2.1 共用正交机位、灯光与比例',[f'pilot{i}.png' for i in [3,0,1,2]])],408,368)
sheet('race.jpg','从选车到完赛     ·     Chrome 竖屏实测',[
  ('试验版     首页   /   六车起跑   /   氮气   /   三圈结算',[f'pilot_{v}.png' for v in ['home','chase','nitro','finish']])],396,704)
