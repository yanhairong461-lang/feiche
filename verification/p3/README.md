# 风车岛六车实测

[角色与车辆设定](../../reference/01_六角色六车设定.png) · [比赛构图目标](../../reference/02_竖屏比赛目标画面.png) · [本机游戏](http://127.0.0.1:8000/)

本机 Chrome 以 432 × 768 竖屏加载项目的 Three.js 渲染器。下表每行是一次独立选车、起跑、驾驶并完成三圈的记录。截图来自游戏车库和比赛第二圈。计时为游戏内结算时间。自动驾驶通过转向、漂移和氮气输入控制，未直接改写车辆位置、计时或名次。

| 车手与车辆 | 车库 | 实际驾驶 | 三圈 | 三角形 | 轮数 |
| --- | --- | --- | ---: | ---: | ---: |
| 火宝 · 赤焰号 | ![火宝](garage0.png) | ![赤焰号](turn0.png) | 53.03 秒 | 14,124 | 4 |
| 米卡 · 青澜号 | ![米卡](garage1.png) | ![青澜号](turn1.png) | 54.29 秒 | 13,710 | 3 |
| 闪闪 · 雷鸣号 | ![闪闪](garage2.png) | ![雷鸣号](turn2.png) | 53.01 秒 | 14,220 | 4 |
| 咕噜 · 月影号 | ![咕噜](garage3.png) | ![月影号](turn3.png) | 53.26 秒 | 14,567 | 4 |
| 石墩 · 林虎号 | ![石墩](garage4.png) | ![林虎号](turn4.png) | 54.81 秒 | 14,575 | 4 |
| 泡泡 · 深蓝号 | ![泡泡](garage5.png) | ![深蓝号](turn5.png) | 53.06 秒 | 13,126 | 4 |

## 资产与动作

五辆新车合计 1,349,572 字节。三角形数按网页加载后的索引计算，包含镜像复用的轮胎。旧版五车、赤焰号和风车岛的工程与 GLB 均保留。网页只加载当前六车与地图。原渲染器仍可通过 `?renderer=classic` 起步，使用旧版几何。

| 车手 | 独立特征 | 文件 |
| --- | --- | --- |
| 米卡 | 电子笑脸、单前轮双叉、后轮罩与环形轮毂 | [工程](../../art/p3/mika.blend) · [GLB](../../web/dist/assets/fleet/mika.glb) |
| 闪闪 | 闪电发冠、越野胎、防滚架、螺旋弹簧与备胎 | [工程](../../art/p3/shanshan.blend) · [GLB](../../web/dist/assets/fleet/shanshan.glb) |
| 咕噜 | 独眼、触角、透明穹顶与环形灯组 | [工程](../../art/p3/gulu.blend) · [GLB](../../web/dist/assets/fleet/gulu.glb) |
| 石墩 | 石质下颌、花叶、方形轮拱、木栏货斗与拖钩 | [工程](../../art/p3/shidun.blend) · [GLB](../../web/dist/assets/fleet/shidun.glb) |
| 泡泡 | 鳍耳、渐变水发、双侧水翼和旋转涡轮 | [工程](../../art/p3/paopao.blend) · [GLB](../../web/dist/assets/fleet/paopao.glb) |

五套新模型使用独立部件节点，网页按实时输入驱动方向盘、双臂、头部、眨眼和车轮。GLB 单独在查看器打开时为静止姿态。火宝保留原有头部、双翼与车轮动作。相比设定图，人物按坐姿制作，服装纹理、发丝和小型装饰作了简化。

## 验证与复现

- 在项目根目录执行 `npm --prefix web run test:all`。模拟、原几何、六车资产和房间测试通过。新增测试使用网页随附的 GLTFLoader 及道路采样代码，检查轮轴、三角形数、手腕跟随、涡轮和轮胎接地。
- 实测发现路肩台阶会让倾斜悬挂跨过采样点。现将竖直校正转到车辆坐标系，并在护栏旁收小车身显示偏角。沿 577 个位置、11 个横向偏移和三种偏航输入共检查 437,943 个轮胎标称接地点，全部命中，误差小于 0.1 毫米。此项为标称半径的数值测试，未模拟橡胶变形。
- Blender 5.3.1 重新打开五份源工程并重新导入五份 GLB。glTF Validator 共 0 错误、0 警告。六次 Chrome 完赛均触发漂移和加速，WebGL 错误码均为 0。双指触控、暂停恢复和原版入口起步通过。
- 两个本机 Chrome 客户端用咕噜和泡泡创建、加入房间并同时开赛，两端收到氮气加速，WebGL 错误码均为 0。未测试公网、六名真人或实体手机性能。
- 在项目根目录执行 `npm --prefix web start` 启动本机游戏。只重建某一辆车时先备份手改工程，再执行以下命令。省略 `--only mika` 会重新生成五辆车。

```powershell
$blender = $env:BLENDER_EXE
if (!$blender) { $blender = (Get-Item "$env:ProgramFiles\Blender Foundation\Blender 5.3\blender.exe").FullName }
& $blender -b --factory-startup -t 8 --python-exit-code 1 -P art/p3/fleet.py -- --only mika --replace
```
