# 极速岛屿 V0.10 ｜ 赤焰号样车

这轮只重制火宝的赛车。旧版位于提交 `37ae9d2`，完整 Git 包和两份未纳入 Git 的旧预览目录保存在项目同级的 `TurboIsland_pre_v010_37ae9d2`。保留原 GLB，未改赛道、驾驶模拟、碰撞、AI、联机协议或另外五辆赛车。

## 美术验收

- [原始六车设定](../../../reference/01_六角色六车设定.png) 左上角的赤焰号为造型依据。[对照页](comparison.png) 将原图局部与 Cycles 前侧视角并排，另列前、侧、后、外露增压器、排气、仪表、火宝乘坐及后方视角。原图没有其余正交视图，驾驶员遮住部分前轴，后轮受画框裁切。轮距和轴距按图中比例及 V0.9 驾驶姿势拟合。头灯中心亮斑、轮辋凹度与原画仍有差异。
- 三孔机械增压器、纵向收窄格栅、左右各四支下弯侧排气、窄前轮和宽后轮、火焰搪瓷侧板构成车身轮廓。前后轮半径 0.414 / 0.542 m，胎宽 0.286 / 0.528 m，轴距 2.268 m。车尾参考图 02 的圆灯、横栅、保险杠和双喷口，保留火宝尾巴与龙翼的活动空间。
- [竖屏对照页](game.png) 对照图 02、选车页、六车起跑和双客户端联机。三张实拍均来自本机 Chrome。起跑时车阵较密，前车存在局部遮挡，风车、宫殿、瀑布的相对位置受现有赛道和相机约束。本轮保留现有追尾镜头和地图。
- [母模](chiyan_master.blend) 已重新打开核验，含 31 个赛车网格，142,468 三角面，已打包三张 512² 贴图和展示灯光。火宝单独载入。游戏版在 [运行资产目录](../../../web/dist/assets/cars/)，近景 14,000 三角面、421,344 字节，远景 8,278 三角面、263,788 字节。两个版本均有 17 个网格节点。按零件单独控制截面和曲线分段，左右轮复用同轴网格。
- [底色](textures/base_color.png) 使用 sRGB，[法线](textures/normal.png) 和 [ORM](textures/orm.png) 为非颜色数据。车漆、钢、铬、橡胶、皮革、碳纤维在共享图集中使用独立区域，风挡、尾灯与前灯分材质。Blender 合并 ORM 通道时提示共用采样器，两级文件已检查贴图、通道和实际加载。Khronos 校验均为零错误、零警告。

## 运行与测量

在项目根目录运行 `npm --prefix web start`。默认使用新车，`?car=v09` 保留旧车与火宝，`?car=low` 固定低档车身，`?huobao=legacy` 还原最早的车手和赛车组合。远离镜头 12 m 后预载远景模型，超过 14 m 切至低档，回到 10 m 内切回近景。车手与车辆 LOD 分开控制。

车轮旋转、前轮转向及氮气沿用现有行驶数据。连杆与减振器跟随轮心垂向位移，方向盘和双手共享转向动作的采样值。游戏没有独立脚刹输入，刹车灯由减速、漂移或完赛状态驱动。加载失败时恢复旧车。故障注入已验证新车缺失与火宝缺失两条路径。

| 本机 Chrome，Intel UHD，792 × 1408 | 六车提交绘制的帧数 | 平均 FPS | P95 帧间隔 | 渲染器就绪 |
|---|---:|---:|---:|---:|
| [旧车](checks/v09.json) | 525 / 525 | 52.45 | 30.2 ms | 1097 ms |
| [新版近景](checks/high.json) | 540 / 540 | 53.95 | 30.3 ms | 595 ms |
| [新版远景](checks/low.json) | 522 / 522 | 52.18 | 30.4 ms | 563 ms |

每组为起跑后连续约 10 秒，同屏计数使用主相机下六台车的网格绘制回调，不保证每辆车完整无遮挡。就绪时间从导航开始算到场景与车手组装完毕，不含首次绘制。单次测试有缓存和调度波动，不能由此推断固定性能提升。手机数据单列，以上均为桌面实测。

- [网页三圈](checks/race.json) 用 396 × 704 触控视口依次选择六名角色，再选火宝，测试转向、漂移和氮气，三圈用时 01:54.11，第 4 名，[结算页](checks/race_finish.png) 有六行。另有 [起跑原图](checks/high_driving.png) 和 [触控输入](checks/race_input.png)。
- [双客户端](checks/rooms.json) 在本机真实 WebSocket 房间运行，两名浏览器玩家加四个 AI。房主和加入者分别收到 85 次比赛同步，双方均观测到火宝通过第一检查点，无页面异常。未测六名真人或公网。
- [动作及接地](checks/verify.json) 检查 217,932 个轮胎接地点，最大垂向误差小于 0.01 mm，最大悬挂位移 49.48 mm。方向盘握点最大偏差约 12.3 mm，漂移约 19.2 mm，低于轮缘截面半径 26 mm。测试还覆盖刹车灯强度、远近切换、胜利挥手及恢复。
- [驾驶间隙](checks/clearance_master.json) 用 Blender BVH 检查驾驶动作 0–90 帧，按顶点主权重定位相交面。母模及两档赛车和两档火宝的四种组合均每帧双手接触方向盘，未检出其他相交。母模初始帧左右脚到踏板最近距离约 0.43 / 4.33 mm，骨盆区域至座面最近约 0.23 mm。检查范围限驾驶动画，不能排除所有实时混合姿态的细微相交。
- [项目回归](checks/npm.log) 覆盖三圈、碰撞、AI、赛道、旧车、其余五车双侧握点、双档新车和房间。其余五车已逐个查看选车页，仍是既有合并式车手，缺少独立足部节点，本轮未对其做逐脚踏板验收。

## 复测

PowerShell 从项目根目录执行，使用本地 Blender 5.3.1。母模或贴图若曾手改，先另存。只在确认可重建这些样车文件后使用 `--replace`。脚本仅生成赤焰号，不重建其他车或地图。

```powershell
$d = 'art/cars/chiyan_v010'
if (!$env:BLENDER_EXE) {
  $env:BLENDER_EXE = (Get-ChildItem "$env:ProgramFiles\Blender Foundation\Blender *\blender.exe" | Sort-Object LastWriteTime -Descending | Select-Object -First 1).FullName
}
& $env:BLENDER_EXE -b --factory-startup --python-exit-code 1 -P "$d/build.py" -- --publish --replace hero front side rear engine pipes dash seat chase
if ($LASTEXITCODE) { throw 'Build failed' }
foreach ($variant in @('', '--lod0', '--lod1', '--lod0 --far-driver', '--lod1 --far-driver')) {
  $flags = $variant.Split(' ', [System.StringSplitOptions]::RemoveEmptyEntries)
  & $env:BLENDER_EXE -b --factory-startup --python-exit-code 1 -P "$d/clearance.py" -- --full @flags
  if ($LASTEXITCODE) { throw 'Clearance failed' }
}
npm --prefix web run test:all
```

额外浏览器验证使用本机 Chrome、可由 Node 解析的 playwright-core 1.58.2 和 gltf-validator 2.0.0-dev.3.10。验证工具无需进入网页包。依次执行以下命令，浏览器脚本运行时会更新对应截图和测量文件。

```powershell
node "$d/verify.cjs"
node "$d/webtest.cjs" race fallback missing v09 high low
node "$d/rooms.cjs"
node "$d/review.cjs"
```

手机复测使用已授权的临时本地服务 `node web/iphone-test.mjs <本机无线局域网IPv4地址>`。服务仅绑定指定私网地址，随机路径有效 30 分钟，不开放联机服务。Safari 选火宝开始比赛，保持前台行驶 20 秒，确认显示「已记录」。检查 `checks/mobile_*.json` 中的设备、Safari、渲染器、车手、车身级别、帧时间及六车帧数。手机型号由测试者确认。
