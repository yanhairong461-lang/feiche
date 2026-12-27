# 极速岛屿 V2.1 人车交付记录

本版以 reference/v21 中用户提供的 00、01、02–07 为准。网页默认使用新车和新驾驶员。旧版 Git 基线为 361bf13，父目录 pre_v21_361bf13.bundle 已验证。访问 /?fleet=legacy 可切回旧 3D 车队。头像和米卡文案仍使用新版。若需完全还原，可在项目根目录执行 `git worktree add --detach ../TurboIsland_361bf13 361bf13`，使用一个尚不存在的输出目录。

## 风车岛光照与人车精修

当前版本的实机截图与结果在 [verification/light](../../verification/light)。下方试装图、母模图和旧检查报告记录初版 V2.1，现行几何数据见 dimensions.json。精修版的母模检查见 [masters.json](../../verification/light/masters.json)。车身和驾驶员的游戏网格在导出时烘焙顶点遮蔽，另有三组花丛与岩台实例使用 garden.glb，岩壁用 limestone.png。

本轮 Cycles 渲染与烘焙仅启用 RTX 3060 OptiX。运行 `& $env:BLENDER_EXE -b --debug-cycles --python-exit-code 1 -P art/v21/optix.py`，核对日志中的 Path tracing on、显卡名、OptiX 和 PASS。设备不可用应停止。garden.py 和 limestone.py 独立生成岛屿资源，已有成果无须重复生成。

## 比例与选型

先看 [初次比例板](scale_first.png)，再看 [定稿尺寸](lineup.png)、[母模](heroes.png)、[六车实际追尾](chase.png) 和 [网页与比赛目标](game.png)。[正面](scale_front.png)、[侧面](scale_side.png)、[背面](scale_rear.png) 从上到下依次为 1.00、1.10、1.15、1.20。试装以骨盆为中心，车辆不动，手臂按轮缘位置跟随。试装图用于比较轮廓。最终采用六套新身材各自的原生尺寸，模型缩放为 1。原版火宝的 1.15 无法直接套到新的骨盆高度。各坐垫和肩部位置已分别建模。单位为米，详细数据见 [dimensions.json](dimensions.json)。

| 人车 | 车长 | 宽度 | 轴距 | 座垫高 | 头部中心高 | 选择依据 |
|---|---:|---:|---:|---:|---:|---|
| 火宝与赤焰号 | 3.108 | 2.120 | 1.755 | .842 | 1.895 | 角尖和双翼保持可辨，翼缘抬高后能让开后围 |
| 米卡与青澜号 | 3.084 | 2.126 | 1.723 | .803 | 1.870 | 面罩和耳机与白色车肩分离，靠背后移 2 cm |
| 闪闪与雷鸣号 | 3.099 | 2.258 | 1.720 | .943 | 1.975 | 头发尖端避开灯架，给手肘留转向空间 |
| 咕噜与月影号 | 2.904 | 2.272 | 1.412 | .896 | 1.723 | 圆身下沉在飞碟内，避免增大后单眼遮挡轮缘 |
| 石墩与林虎号 | 3.238 | 2.324 | 1.790 | .965 | 1.963 | 厚肩高于门板，缩小拳掌包络，避免压到前舱 |
| 泡泡与深蓝号 | 3.128 | 2.146 | 1.590 | .774 | 1.814 | 保留低车鼻和上扬双鳍，靠背后移 2 cm，车长较中位数长 0.78% |

## 制作与复测

从项目根目录运行，Blender 5.3.1，Node 22 以上，Chrome。先保存手工编辑的工程，以下命令重建 V2.1 生成物。退出码和 PASS、VIEW 均需检查。浏览器脚本使用 playwright-core 1.58.2，Khronos 校验使用 gltf-validator 2.0.0-dev.3.10。本机复用了临时验证目录，若该目录已清理，应让 NODE_PATH 指向包含这两个模块的目录。

```powershell
if (-not $env:BLENDER_EXE) {
  $env:BLENDER_EXE = (Get-ChildItem "$env:ProgramFiles\Blender Foundation\Blender *\blender.exe" | Sort-Object LastWriteTime -Descending | Select-Object -First 1).FullName
}
foreach ($job in 'bake','release','motion','icons','beauty','stage') {
  & $env:BLENDER_EXE -b --factory-startup -t 8 --python-exit-code 1 -P "art/v21/$job.py" -- --trials
  if ($LASTEXITCODE) { throw $job }
}
npm --prefix web run test:all
if ($LASTEXITCODE) { throw 'web tests' }
$env:NODE_PATH = "$env:TEMP\windmill_verify_01a2b2c7\node_modules"
node art/v21/validate.cjs
node art/v21/road.cjs
node art/v21/rooms.cjs
node art/v21/webtest.cjs race
node art/v21/chase.cjs
node art/v21/webtest.cjs high fallback
node art/v21/boards.cjs
```

## 验证和边界

- 6 个 BLEND 母模各包含独立的人物和车体节点、贴图、摄影机与灯光。高密度母模与两档运行网格沿相同截面和特征线分别布线。使用参数化重拓扑。Cycles 在六个主头壳和六个轮胎上做高到低切线法线投射，叠加细节浮雕烘焙。其余表面使用共用图集。检查 [bake.json](checks/bake.json) 的源三角数、目标三角数、法线横向分量标准差。材质为 256×256 Base Color、ORM、Normal。AO 通道是中性值。
- 24 个 GLB 经 Blender 回读及 Khronos 校验。近景合计 3,437,380 字节，105,000 三角形。远景合计 2,470,412 字节，67,054 三角形。距相机超过 15 m 时预取，超过 17 m 切换，进入 12 m 恢复。每辆车可独立回退。用 [gltf.json](checks/gltf.json) 和 [masters.json](../../verification/light/masters.json) 复核。
- [motion.json](checks/motion.json) 记录六套近远配对、每档 31 帧的握持交叠与头、手臂、翼缘对车体的三角形检测。躯干、腿和火宝卷尾按坐姿检查，忽略坐垫接触。轮胎贴地按 [road.json](checks/road.json) 的轮心减半径检查 1,307,592 个接地点，覆盖 11 个横向位置和 3 种滑角，另有每车 180 帧握持目标测试。采样通过不保证每个动态姿势都无穿模。
- 初版 [比赛](checks/v21_race.json) 记录触控、三圈及六个结果。[双客户端](checks/rooms.json) 使用本机两个独立 Chrome 页面，双人加四 AI，验证开房加入、发车、加速及通过首个检查点。未测试六台真机联网。故障测试主动拦截米卡近景模型，预期有一次加载失败并回退旧模型。
- 初版 [高分辨率性能](checks/v21_high.json) 来自桌面 Chrome 的 9∶16 测试，包含 GPU、帧时及实际六车绘制计数。本轮没有新 iPhone Safari 数据，不沿用历史成绩。
- 动作由网页节点驱动，包括头部、转向、手臂、刹车灯、呼吸、翼和触角。当前为坐姿驾驶版本，无独立全身蒙皮动作库。相比参考，面颊和手指衔接、石墩苔藓、火宝鳞片、泡泡的水材质和尾部轮廓仍较简化。未制作全身逐件雕刻烘焙。车辆和场景高光的层次也仍有差距。
