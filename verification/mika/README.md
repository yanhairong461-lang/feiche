# 米卡与青澜号 · 第二组试验

从 d17299d 增量制作。打开 [本机试验版](http://127.0.0.1:8021/?fleet=pilot)，点首页右上方米卡，再选开始比赛。无参数仍为 V2.1。首页只新增 mika_pilot.webp，试验火宝和其余四套资源沿用原文件，8020 未改。

[实机同尺度对比](game.jpg) · [输入、原高模和游戏 GLB](models.jpg) · [完整竖屏流程](race.jpg) · [驾驶转向](pilot_drive.jpg) · [原始追尾截图](pilot_chase.png) · [母模](../../art/mika/mika.blend)

## 造型判断

对照 reference/v21/01_characters.png、03_mika_tech_kart.png 和混元输入三视图，保留圆润白银机壳、青蓝笑脸和耳灯、黑色柔性连接部、车身 S 形光带与四轮。前脸为双侧窄灯和下进气口，尾部为横向灯组和原高模的单侧喷口。试验版的驾驶员视线更高，座椅遮住下背，转向时不会把头盔整体拉伸。

原始高模是融合表面。以肩、颈、座椅、方向盘、尾灯和轮拱分区切分，保留原始曲面和 UV，重新投射面罩；取原始单侧手臂镜像实例化、弯曲定位和补肩轴。原轮胎与翼子板粘连，保留发光轮毂及中心盖，重做可转动胎面和转向余量，补转向柱、座垫。按部件分配 QEM 预算，使用颜色、法线、粗糙度/金属度、发光贴图和顶点遮蔽。轴距 1.723 m，轮距 1.696 m，轮半径 0.398 m，静态全长约 3.08 m、宽约 2.12 m。

局限：肩壳边缘、手套分指、耳灯圆度、翼子板内侧及车尾接缝近看仍有融合网格痕迹。青色光带局部偏暗。屏幕笑脸固定，手臂为肩轴刚性跟随与伸缩，无分指、独立肘部 IK 或踏板动画。没有对每个动态悬挂极限、身体与自身各零件逐三角校验。美术待验收。

## 证据范围

- [母模](master.json) 已重开，786398 三角面，9 个刚性控制骨，8 张有效贴图内嵌。检查帧 1、16、46、61。网页使用拆件节点实时求姿，不传整套高模和离线动作。
- [glTF 校验](gltf.json) 检查两档布局、同组纹理一致性、面数、体积与 Khronos 规则。近景人/车 7105 / 14541 三角面，500632 / 504232 字节。远景 5121 / 8367 三角面，416380 / 361132 字节。
- [姿态](motion.json) 重新导入两档，各测 31 个姿态。双手均与轮缘有几何接触，未检出轮胎与外壳、头部与双臂或驾驶员与座椅车身的相交。坐垫间隙字段为静态中央顶点抽样，非整个曲面的最小距离。[道路](road.json) 使用网页真实路面，217932 次接地采样、180 帧握点跟随，含转向、漂移、氮气、制动灯及远近切换。握点误差为数学锚点距离，不代表每根手指贴合度。
- [实机机位](steering.json) 只在 Playwright 诊断页临时调整摄像机并隐藏 HUD，V2.1 和试验版共用焦距和机位。检查前后轮四元数、方向盘和手臂。正常比赛与性能测试没有注入机位。
- [浏览器性能](comparison.json) 桌面 Chrome、Intel UHD、均衡档 712×1267，各一次起步约 10 秒。默认平均 52.11 FPS，六车同屏 54.69 FPS。试验平均 59.18 FPS，六车同屏 54.04 FPS（444 帧、8.216 秒），P95 24.3 ms。两套试验人车同时启用，不能据此推断单个模型加速或真机帧率。
- [三圈结算](final.json) 从首页点选米卡，以 W 持续加速和游戏原有辅助驾驶完成，米卡 3/3 圈第 3 名，用时 01:54.41。[控制](touch/controls.json) Chrome 触屏模拟四指油门、方向、漂移、氮气，倒车、暂停恢复及自动油门。[移动档与故障隔离](fallback.json) 模拟缺失米卡文件，只回退米卡，仍能开赛。[联机](online/rooms.json) 本机两 Chrome 客户端首检查点、同步和氮气。[原测试集](suite.txt) 包含旧版三轮车历史资源测试，与新四轮试验车分开。iPhone Safari、长时温升、弱网和多人全程未经验证。

## 复现

源目录为桌面 TurboIsland_3D_Mika，环境变量 MIKA 指向该目录。原始 GLB 保存在 raw，不覆盖。mika_raw.glb 481664 面，mika_tech_kart_raw.glb 499482 面。原件 SHA256 见 sources.txt。

在试验树根目录用 Blender 5.3.1 后台参数 -b --factory-startup --debug-cycles --python-exit-code 1 -P 执行 art/mika 下脚本。依次 source.py、cut.py、visor.py，再用系统 Python（NumPy、Pillow）执行 maps.py。随后用 Blender 运行 release.py -- master、check_master.py、release.py、fit.py、proof.py、art/pilot/cards.py -- mika_pilot。生成前另存手改母模。切分和面罩中间件写入 TEMP。渲染使用 art/v21/optix.py 仅允许 RTX 3060 OptiX，[设备日志](optix.txt) 摘自三次任务的路径追踪与输出行。

网页测试使用项目已有 Node、Playwright Core、Chrome 和 gltf-validator。启动 8021 后运行以下命令，最后用系统 Python 执行 verification/mika/board.py 汇总截图。

~~~powershell
npm --prefix web run test:all
node verification/mika/validate.cjs
node art/v21/road.cjs --mika
node verification/mika/compare.cjs --finish
node verification/mika/angles.cjs
node verification/mika/fallback.cjs
$env:RACE_CHECKS=(Resolve-Path verification/mika/touch).Path
node verification/drive/browser.cjs --mika
$env:RACE_CHECKS=(Resolve-Path verification/mika/online).Path
node art/v21/rooms.cjs --pilot
~~~
