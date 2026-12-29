"""Offline, local CC0 sources only. See sources.json. Run from repository root."""
from pathlib import Path
import os, wave, subprocess, json
import numpy as np
import imageio_ffmpeg as ff

root=Path(__file__).parent
out=Path('web/dist/assets/audio5')
out.mkdir(exist_ok=True, parents=True)
sources={s['id']:s for s in json.loads((root/'sources.json').read_text())}
rate=22050
def clip(name,key,offset=0,duration=1.6,cycle=True):
    source=sources[str(key)]
    assert source['license']=='CC0-1.0'
    f=Path('../../TurboIsland_Free_Asset_Review/audio')/source['name'] if str(key).startswith('oga') else Path(os.environ['TEMP'])/f'ti5_{key}.mp3'
    raw=subprocess.check_output([ff.get_ffmpeg_exe(),'-loglevel','error','-ss',str(offset),'-i',str(f),'-ac','1','-ar',str(rate),'-t',str(duration),'-f','f32le','-'])
    x=np.frombuffer(raw,'<f4').astype(float)
    x-=x.mean()
    n=min(len(x)//5,round(rate*.155))
    if cycle:
        a=np.linspace(0,np.pi/2,n)
        x=np.r_[x[n:-n],x[-n:]*np.cos(a)+x[:n]*np.sin(a)]
    else:
        x[-n:]*=np.linspace(1,0,n)
    x*=min(.215/np.sqrt(np.mean(x*x)),.89/np.max(abs(x)))
    with wave.open(str(out/(name+'.wav')),'wb') as w:
        w.setparams((1,2,rate,0,'NONE',''));w.writeframes((32767*x).astype('<i2').tobytes())
    lines.append(f"|{name}.wav|[{source['author']}]({source['url']})|[{source['name']}]({source['download']})|{offset:g}s + ≤{duration:g}s|CC0 1.0|")

lines=['# V5 录音出处与使用条件','','逐项核对原发布页。下表所有文件均适用 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)，可商用、剪辑、混音、随游戏再分发，无强制署名。每行链接保留自愿署名及下载来源。Freesound 使用作者条目对应的 HQ 预览。六段本地循环均与 OpenGameArt 原文件逐字节相同，另见 [镜像署名](https://github.com/yashimosh/border-run/blob/main/CREDITS.md)，未使用该项目代码。单声道 22.05 kHz，去直流、平衡电平，循环片段首尾交融。无音乐。','','|游戏文件|作者及原页|源文件及下载地址|取样窗口|许可|','|---|---|---|---|---|']
for i in [0,1,3,5]:clip('crank'+str(i),'oga'+str(i))
clip('rotor',824119,.4,.83)
clip('pulse',824119,27,1.1)
clip('turbo',669618,.1)
clip('rally',669618,24)
clip('diesel',535044,1)
clip('mechanism',386793,1)
clip('sport',669623,3)
clip('rev',669623,23)
clip('tire',71736,3.99,.85)
clip('steel',321482,.06,.58,False)
lines+=['','试听筛选记录　六段 OGA 听感从低沉脉动到密集高频，采用四级。Mini 两条分别取接触录音的低转、负载与高转，未循环换挡瞬间。电机取平滑和脉冲两段。卡车低频配偏硬的怠速机械层。轮胎取持续尖啸，钢板取短共振。squareal 237375 带玻璃碎裂，未使用。完整候选见 sources.json。赤焰号 V8、林虎号高转和科幻声均为设计混合，非实车分转速测录。']
(root/'LICENSES.md').write_text('\n'.join(lines)+'\n',encoding='utf8')
