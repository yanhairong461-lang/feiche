"""Encode the continuous browser compositor recording without interpolation or speed changes."""
from pathlib import Path
from imageio_ffmpeg import get_ffmpeg_exe
import subprocess
import re,json,sys
base=Path(__file__).resolve().parent/'recordings'
def ff(*args):
    return subprocess.run([get_ffmpeg_exe(),'-hide_banner','-nostdin',*args],cwd=base,stdout=subprocess.PIPE,stderr=subprocess.PIPE,check=True).stderr.decode('utf8',errors='replace')
ff('-y','-f','concat','-safe','0','-i',sys.argv[1],'-an','-c:v','libx264','-threads','3','-crf','19','-preset','veryfast','-pix_fmt','yuv420p','-fps_mode','vfr','-movflags','+faststart','west.mp4')
log=ff('-i','west.mp4','-vf','showinfo','-f','null','-')
timestamps=[float(v) for v in re.findall(r'pts_time:\s*([0-9.]+)',log)]
duration=json.loads((base/'west.json').read_text())['info']['ms']*.001
print(len(timestamps),timestamps[-1],duration)
assert len(timestamps)>50 and timestamps[-1]>duration-.5
result={'frames':len(timestamps),'firstPTS':timestamps[0],'lastPTS':timestamps[-1],'maxGap':round(max(b-a for a,b in zip(timestamps,timestamps[1:])),4),'bytes':(base/'west.mp4').stat().st_size}
print(result)
(base/'decoded.json').write_text(json.dumps(result)+'\n',encoding='utf8')
