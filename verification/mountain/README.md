# 风车岛立体赛道验收

[打开本机游戏](http://127.0.0.1:8000/) · [1080 × 1920 驾驶实拍](windmill12.png) · [三圈结算](finalLapFinish.png) · [比赛参考](../../reference/02_竖屏比赛目标画面.png)

| 瀑布入口 | 下穿拱顶 | 宫殿高架 |
| --- | --- | --- |
| ![入口](finalLap44.png) | ![下穿](finalLap76.png) | ![高架](finalLap294.png) |

| 下坡 | 连续弯 | 海岸回程 |
| --- | --- | --- |
| ![下坡](finalLap412.png) | ![急弯](finalLap578.png) | ![海岸](finalLap734.png) |

## 路线与制作

一圈水平长度 858.15 米，高差 33.97 米，中心线最大坡度约 15.2%。从海滨发车，在两道水帘之间穿过拱顶，绕宫殿爬坡，在高架上跨过来路，经过连续山弯和下坡返回海滨。旧景观环路已从新地图移除。小地图浅蓝色段标记高架，黄框标记下一检查点，箭头跟随玩家。每圈有 11 处计时门和 9 处加速带。

浏览器、服务端共用 [路线](../../web/dist/course.js) 和 [模拟](../../web/dist/race.js)。Blender 用同一组 1,651 个断面生成道路、路肩、桥梁和护栏。车辆碰撞使用沿赛道的环形距离、横向间距与曲率，接地按当前路层高度筛选三角面。追尾镜头参考前后坡度，在急弯抬高并限制横向偏移。原生渲染回退保留简化景物并沿用新路线。

## 复测记录

- Chrome 单人比赛用键盘输入自动纠偏、漂移和氮气，全程跟踪三圈的 33 个检查点。另测六车车库切换、触屏转向与漂移、氮气、暂停恢复、原生渲染起步。
- 两个本机 Chrome 客户端加四辆 AI 跑完三圈。咕噜 116.13 秒，泡泡 113.10 秒，两个客户端均收到顺序完整的检查点和圈数，WebGL 错误码均为 0。另用六个本机 WebSocket 客户端测试满房、首门同步及断线 AI 接管。未进行公网或实体手机性能测试。
- Blender 5.3.1 重开源文件、导入 GLB。地图 35 个网格、754,562 个三角形、23,845,264 字节。glTF Validator 为 0 错误、0 警告。95,758 个路面探测点、两侧护栏和风车扫掠范围检查通过。
- Node 自动测试读取实际 GLB，覆盖六车 1,253,109 个轮胎标称接地点，误差小于 0.1 毫米。另测闭环、检查点防跳过、加速带、同层跨圈碰撞、不同层隔离和挤压护栏。接地检查按轮胎半径进行，车辆间测试按车身核心区域计算。抽样通过不能保证每个装饰件在所有操作下绝无相交。

## 命令与备份

在项目根目录运行 `npm --prefix web start`。修改地形时先另存手工修改过的源工程。以下步骤仅重建新地图，不导出角色或车辆。

```powershell
$blender = $env:BLENDER_EXE
if (!$blender) { $blender = (Get-Item "$env:ProgramFiles\Blender Foundation\Blender 5.3\blender.exe").FullName }
node art/export_track.mjs
& $blender -b --factory-startup -t 8 --python-exit-code 1 -P art/p1/build.py -- --replace --mountain
& $blender -b --factory-startup --python-exit-code 1 -P art/mountain/check.py
npm --prefix web run test:all
```

可编辑工程在 [art/mountain](../../art/mountain/windmill_mountain.blend)，网页加载 [windmill_mountain.glb](../../web/dist/assets/windmill_mountain.glb)。原版提交为 `1753a18`。项目上级目录的 `TurboIsland_pre_mountain_1753a18.bundle` 已通过 Git 校验。要在独立目录恢复旧版，可在项目根目录执行下列命令。

```powershell
git clone --branch backup/pre-mountain-1753a18 ../TurboIsland_pre_mountain_1753a18.bundle ../TurboIsland_restored
```
