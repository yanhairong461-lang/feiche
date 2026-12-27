# 极速岛屿 V0.9 · 火宝独立角色与赤焰号

[完整对照图](huobao_v09_review.png)　[人物美术基准](../../../CHARACTER_ART_BIBLE.md)　[Blender 母模](huobao_master.blend)　[近景 GLB](../../../web/dist/assets/characters/huobao_v09_lod0.glb)　[远景 GLB](../../../web/dist/assets/characters/huobao_v09_lod1.glb)

## 版本和回退

基线分支 `art/huobao-standalone` 停在 `9192004`，本阶段使用 `art/v09-huobao`。项目上级的 [TurboIsland_pre_v09_9192004.bundle](../../../../TurboIsland_pre_v09_9192004.bundle) 已用 git bundle verify 校验，含全部六个版本引用和完整 Git 历史。上级另存了旧版忽略目录 proofs 的副本。恢复时可在新目录使用 `git clone -b art/huobao-standalone ../TurboIsland_pre_v09_9192004.bundle ../TurboIsland_restore_v08`。原母模、旧材质和脚本、独立展示 GLB、原车、其余五车、赛道和联机代码均保留。

游戏默认加载新版。原生网页入口不变。查询参数 `?huobao=legacy` 使用原车内置人物，`?huobao=low` 固定使用远景模型。测试中阻断新版 GLB 请求后，旧版人物正常显示，Three.js 后端仍可用。新角色和车身分别加载，旧版头、眼、身体和翼由原节点控制可见性。驾驶动画沿用原车方向盘尺寸，不改变车轮、路面采样、物理或网络协议。角色距离相机超过 13 米时按需加载远景版，回到 10 米内切回近景。两个层级沿用同一时间和转向状态，原版车身仍随车参与加载。

## 制作记录

沿用原始曲面控制笼和 37 骨层级，单独版本化本阶段脚本。重排眼眶、上吻、笑口和下颌的环线，眉眼枢轴随眼位微调。指节增加折弯环，肘膝及尾端调整环线和过渡权重，鞋底分出橡胶沟槽。服装保留夹克、方格袖、火焰、腰扣和工装短裤，增加褶皱、拉片、缝线、鞋带和金属鞋孔。近景优先保留面部、夹克拼接和鞋底轮廓。手指受手部骨骼整体驱动，握拳曲线由网格塑造，未另加指骨。

[纹理](textures/) 含 sRGB 基础色、线性微表面法线、ORM 与近景烘焙法线，均为 1024 方图。ORM 按红绿蓝通道存储微表面遮蔽、粗糙度和金属度。材质图集源于皮肤、鳞纹、角质、皮革、布料、金属、翼膜等分区。通过 Blender Cycles 将 55 个母模部件与近景低模成对移开，防止射线在相邻器官间串色。在近景独立 UV0 上执行高模到低模的切线法线烘焙，UV1 保留色彩及 ORM 分区。对薄膜背面和掠射角采样做限幅。[烘焙记录](transfer.json) 中有 680,963 个明显偏离平面的像素。远景沿用轻量微表面法线。基础色和 ORM 采用材质图集，未单独烘焙整身 AO。

[正面](views/front.png)　[侧面](views/profile.png)　[背面](views/back.png)　[三分之四](views/hero.png)　[面部](views/face.png)　[握盘](views/drive.png)　[庆祝](views/victory.png)

[之前的全身](views/before_hero.png)和[之前的脸部](views/before_face.png)均重新打开旧版母模渲染，相机、棚灯、色彩变换与新版统一。握盘棚拍使用原方向盘坐标生成量规，游戏内仍是旧车真实轮圈。

## 验收实测

| 项目 | 数据 |
| --- | --- |
| Blender 5.3.1 | 母模 55 个独立部件，渲染级 525,728 个三角形 |
| 近景 | 16,117 个三角形，3,625,224 字节，2,398 个多骨骼权重顶点 |
| 远景 | 9,327 个三角形，1,798,256 字节，1,120 个多骨骼权重顶点 |
| 动作 | huobao_standing_idle、huobao_drive、huobao_victory，各 3 秒，30 fps |
| 重新导入 | 每层每段 91 帧，共 546 帧。37 骨名和层级回读一致，检查 UV、法线纹理、ORM、权重、姿态坐标及首尾闭合 |
| 握盘与接地 | 两层驾驶握点对目标点最大误差 3.315 毫米。站姿及庆祝足底误差约 0.0003 毫米 |
| 浏览器动作 | 在原赛车和新版人物上调用网页动画控制器，普通转向握点到轮圈近似最大距离 1.94 毫米，漂移 6.88 毫米。两者测量的是到轮圈的距离，与 Blender 的目标点误差定义不同 |
| 远近切换 | 8、24、11、8 米依次使用近、远、远、近，每次可见一个蒙皮网格。另用测试输入触发胜利举拳，未在本次第四名结算中触发 |
| GLB 校验 | 已修复近景 3 个退化 UV 角的切线，Khronos Validator 对旧展示版及新版两层均为 0 错误、0 警告。Blender 导出器对骨架非直接父级及共享纹理采样有提示，已用回读及浏览器加载验证 |
| 网页实测 | [车库](checks/garage.png)、[漂移及氮气](checks/race_input.png)、[单人比赛](checks/race_clean.png)、[三圈结算](checks/race_finish.png)。六车选择后，火宝第 4 名，01:54.11 |
| 双端联机 | 两个隔离 Chrome 上下文分别选火宝、米卡。各收到 85 个运行中快照，均确认火宝通过第一个检查点。2 个真人席位由自动化控制，另有 4 辆 AI。[房主画面](checks/online_host.png)和[访客画面](checks/online_guest.png) |
| 自动回归 | npm --prefix web run test:all 通过，覆盖模拟、地图、车队、1,253,109 次轮胎接触与双 WebSocket 客户端 |

[回读明细](checks.json)　[网页姿态](checks/poses.json)　[联机记录](checks/rooms.json)　[GLB 和单角色对照](checks/compare.json)

## 性能与限制

- [iPhone 17 真机原始记录](checks/mobile_1798344144418.json)。机型由用户提供。Safari 在真实游戏中以 804 × 1428 渲染，使用新版近景火宝。车辆起步后采样 20.008 秒，共 1,109 帧，平均 55.43 FPS，P95 为 19 毫秒，3 帧超过 50 毫秒。浏览器 requestAnimationFrame 统计包含整场景、脚本和浏览器调度。仅做了这一段手机采样，不能据此保证整场稳定 60 FPS。试用结束后已关闭本机临时 Wi-Fi 服务，未改防火墙。
- 桌面 Chrome，Intel UHD，396 × 704 画布，同一开场各跑约 10 秒。[原版车内人物](checks/legacy.json) 133.15 FPS，[新版近景](checks/near.json) 128.45 FPS，[固定远景](checks/low.json) 136.75 FPS。属于单次短样本。桌面截图与 iPhone 数据在对照图中独立标识。
- 旧 9,790 面 GLB 是独立站姿，原网页使用的是旧车内置人物。另在相同 804 × 1428 桌面画布对三款独立模型各做两次站姿测试。40 帧预热后每次计 240 帧，三者均接近 165 FPS 显示刷新上限，角色单次场景绘制均为一次调用。该对照无法说明三者 GPU 开销相等。
- 近景脸部轮廓和手指仍有进一步手工雕刻空间，尾根与座舱边界需在更多转角和视角复核。握点和骨骼检查无法证明手指、衣物及车辆所有三角形全程没有相交。本阶段未制作其余五人，等待用户验收。

## 在项目目录复现

使用本机 Chrome、Node、已有 playwright-core 1.58.2 和 gltf-validator 2.0.0-dev.3.10。NODE_PATH 可指向具备两项依赖的本地 node_modules。游戏运行无须安装这两个测试依赖。手改母模和纹理请先另存。仅在重新生成本阶段工程和两份游戏资产时运行 build.py 的 --publish --replace。

```powershell
if (!$env:BLENDER_EXE) {
  $env:BLENDER_EXE = (Get-ChildItem "$env:ProgramFiles\Blender Foundation\Blender *\blender.exe" | Sort-Object LastWriteTime -Descending | Select-Object -First 1).FullName
}
$d='art/characters/huobao_v09'
# 仅在已有版本备份后解除下一行的注释
# & $env:BLENDER_EXE -b --factory-startup --python-exit-code 1 -P "$d/build.py" -- --publish --replace
& $env:BLENDER_EXE -b --factory-startup --python-exit-code 1 -P "$d/check.py" -- --proof
& $env:BLENDER_EXE -b --factory-startup --python-exit-code 1 -P "$d/render.py" --
$env:NODE_PATH="$env:TEMP\windmill_verify_01a2b2c7\node_modules"
node "$d/compare.cjs"
node "$d/pose_test.cjs"
node "$d/webtest.cjs" near legacy low missing race
node "$d/rooms.cjs"
node "$d/review.cjs"
npm --prefix web run test:all
```

日常运行采用 `npm --prefix web start`。在本机打开 `/?bench=1` 可测量桌面性能。需要重新进行实体手机测试时，先确认本地 Wi-Fi 监听获准，再执行 `node web/iphone-test.mjs 本机局域网IPv4地址`。临时服务仅提供静态游戏及受限的性能记录接口，不提供联机功能。使用打印的随机链接，保持 Safari 前台驾驶 20 秒。新记录保存在 checks/mobile_时间戳.json。对照图固定引用本次真机记录，以防后续测试覆盖证据。
