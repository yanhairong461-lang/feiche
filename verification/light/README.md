# 风车岛实机验收 · 2026-12-28

[起跑前后对比](compare.png)左栏为用户原始 V2.1 目标图，中、右栏为两个版本在接近 56 km/h 时的网页实拍。发车时刻相差 0.03 秒，挡位回火和镜头姿态会不同。[四段驾驶](island.png)与[车库六车](lineup.png)仅使用 Chrome 截图。图片由 boards.cjs 排版。完整三圈选火宝，按住 W，点击氮气，沿游戏自带赛道辅助行驶，结算时第 2，01:52.01。其余车的单独起跑与旧版入口见 chase.json。

## 画质与可玩性

沿用 Three.js r175、原赛道和 WebSocket。新增岩层图与分区实例、三组花丛和岩台、沿路缘的明暗与磨损、海面静态环境探针和动态波纹、双瀑布水丝与水雾、车漆环境反射、顶点遮蔽及喷口火星。主车在爬坡样本中未挡住仪表。场景大阴影为启动时计算，主车独立更新。远景的宫殿体量、岛体轮廓与花木密度、角色面部和手指仍有明显提升空间。没有逐帧验证所有遮挡或极端姿态。

## 同一台电脑的实测

Chrome / ANGLE D3D11 / Intel UHD，396×704 CSS 视口，DPR 2。计时从起步开始约 10 秒，包含截图开销。六车数据只统计绘制掩码为 63 的帧。环境负载、路线和有效分辨率不同，单次样本不能推断稳定提升幅度。

|记录|画布|平均 FPS|六车 FPS|P95 ms|超过 50 ms 帧数|readyMs|
|---|---|---:|---:|---:|---:|---:|
|[原版 d893f09](before/report.json)|792×1408|53.55|49.30|30.2|8|1217|
|[均衡，Intel 自动](after/report.json)|712×1267|45.28|42.79|30.4|13|1707|
|[高清，强制](high/report.json)|792×1408|31.65|30.52|54.6|17|3264|
|[手机兼容，强制](mobile/report.json)|594×1056|69.43|65.93|18.3|8|1991|

均衡和兼容档绕过全屏后处理，高清档有边缘调色和速度模糊。首版兼容档在 Intel 上仅 29.29 FPS，后续缩小探针、阴影、画布及喷雾批次，简化岩壁着色，单独复测兼容档。手机兼容档仅为桌面浏览器模拟，iPhone 17 Safari 和独显浏览器未测。当前均衡档在集显上仍有性能损失。

## 复核

- 开发前备份为上级 pre_visual_d893f09.bundle。六份母模与岩台工程均保留。此前生成的岩层纹理使用旧驱动下的 CUDA，恢复后没有重复出图。驱动 621.47，Blender 5.3.1 的 64×64 Cycles 探针记录见 [optix.txt](optix.txt)，[六份母模复查](masters.json)不出图。现有 V2.1 制作脚本找不到 RTX 3060 OptiX 会终止。
- 资产校验见 [GLB](../../art/v21/checks/gltf.json)、[握持与局部相交](../../art/v21/checks/motion.json)、[轮胎与 LOD](../../art/v21/checks/road.json)。garden.glb 在 Blender 回读 4 组网格，Khronos 校验无错误与警告。
- [测试套件](regression.txt)、[六车离线音频](sound.json)、[多点触控与音频恢复](controls.json)、[两个本地浏览器席位](rooms.json)。后者为两端通过首个检查点，四辆 AI，未测六人长局。实际扬声器音色、真机前后台切换待验。
- 复测在仓库根目录使用 art/v21/README.md 的 NODE_PATH。本地服务监听 127.0.0.1:8000 后运行 `node verification/light/check.cjs review --finish`。用新的目录名保留既有证据。强制档测试使用 mobile 或 high，写入相应同名目录，重跑前先备份。以 RACE_CHECKS 指向独立目录运行 verification/drive/browser.cjs、verification/drive/sound.cjs、art/v21/rooms.cjs 和 art/v21/chase.cjs。
