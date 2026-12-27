# 火宝 · 第一阶段独立站姿

[对照图](huobao_review.png) 左上仅展示原设定图一的局部。其余画面均来自本目录 Blender 工程或重新导入的 GLB。图中 C 使用导出文件的首帧，B 和 D 至 G 使用母模的首帧。所有渲染使用同一套正交相机与四盏面光源。参见[六人美术规范](../../../CHARACTER_ART_BIBLE.md)。

## 交付和判断

- [母模](huobao_master.blend) 保留 55 个独立网格、曲面控制笼、细分与蒙皮修改器。应用渲染级细分后共 475,360 个三角形。关节过渡处有 2,397 个顶点使用多骨骼权重。角色原点在双脚之间，含冠刺高约 1.975 米。这是本次采用的独立展示尺寸，座舱校准待定。
- [模板](../character_template.blend) 保留米制场景、摄影棚、正交相机和火宝骨架，未包含车手模型和车辆。为其他物种另存后按身体结构改骨架和附肢。相机见 stage.py，建模辅助及 PBR 节点见 atelier.py，面部、服装和翼尾分别在 portrait.py、wardrobe.py、appendages.py。对象名前两位为部件序号，骨名后缀 .L / .R 按角色左右。母模以当前站姿为绑定姿势。
- [运行候选](../../../public/assets/characters/huobao.glb) 保留同一套骨骼与待机片段。袖口、夹克和鞋头沿色块边缘保留轮廓线，其余按部件分配预算，将控制笼顶点向细分曲面位置投影后减面。运行版合并为单个蒙皮网格，附肢仍可独立驱动。它位于项目的 public/assets 目录，当前服务器只发布 web/dist。
- [贴图](textures/) 已嵌入两个角色文件。1024 方形 UV 图集按不同表面共用分区。基础色为 sRGB，切线法线和 ORM 为线性数据。ORM 的红通道表达微表面遮蔽，绿色为粗糙度，蓝色为金属度。没有制作独占全身 UV 或整身高模到低模的遮蔽烘焙。日后单独绘制左右不对称色斑和褶皱时应展开对应区域。
- [控制与动画](rig.py) 采用 root、pelvis、spine、chest、neck、head 主链，双臂、双腿各三节，左右眼球、眼睑、眉、耳各有控制骨，另有下颌、双翼各两节、六节尾链。时间轴第 1 至 91 帧，30 fps，第 32 帧闭眼，第 46 帧吸气。GLB 从 0 秒播放，首尾重合。待机包含呼吸、头颈、眉眼、下颌、手臂和翼尾的微动。拳头目前以单个手骨驱动，后续握方向盘需要另做手指控制。
- 旧版保留在 Git 提交 c647a83。首轮只制作火宝。其余五人、驾驶坐姿、走路、上下车、漂移、氮气、碰撞、胜负动画和车库、比赛中的替换均等待造型验收。

## 与原始设定比较

| 检查 | 当前观察 |
| --- | --- |
| 身份和体态 | 右手靠腰，左拳高举，保留双角、后掠冠刺、尖耳、橙色翼膜、浅色尾腹和红黑夹克。相较原图站姿更直，肩腰扭转较小，角尖朝上更多。背部和远侧翼的轮廓由单视图推断。 |
| 表情 | 具备独立眼睑、虹膜、牙齿、舌头和下颌。比原图眼睛更圆，眉心更紧，鼻吻偏厚。要进一步贴近设定里的得意笑容，优先调整眼角、脸颊和嘴角联动。 |
| 曲面与质感 | 鳞片、棉布、金属扣与翼膜的高光有差异。现有截面曲面和渐变权重可控，但接近镜头时下颌与面颊仍可见分界，鳞片和服装褶皱的疏密变化有限。若做近景，应局部连续重拓扑、加表情修形和定向烘焙。 |
| 运行模型 | 与母模同视角可见指节、袖章、尾尖及鞋底边缘的折线。按一万三角形预算制作。未评估六车同屏或真机性能。 |

## 实测记录

1. [母模检查](source_check.json) 重新打开模板与母模，检查骨架、贴图、尺寸单位、UV 和部件。对待机 9 个采样帧检查颈、嘴、臂、腿、翼尾的细分预览网格。大于 1 毫米的边相对首帧长度在 0.8494 至 1.1566 倍之间。初版左肘最低 0.7572 倍，已收小前臂与翼指摆幅。此检查不能排除所有相交，膝关节本段没有做大角度弯曲。
2. [GLB 重新导入](readback.json) 工厂空场景导入，关闭导入器的辅助骨形。逐帧检查 91 帧的蒙皮坐标、首尾误差与足底，另检查 UV、权重、法线贴图、切线、骨数、材质和三张贴图。修正过鞋底减面抬高和闭眼高光穿透。最终 9,790 个三角形，7,897 个导入顶点，37 根骨骼，1,464,368 字节。足底误差约 0.00034 毫米，首尾位移差为 0。
3. [浏览器验证](web_check.json) Khronos glTF 校验器 0 错误、0 警告。Chrome 独立页面使用游戏内 Three.js r175 和 GLTFLoader。5 个采样点均有有效画面，单角色每次绘制 1 次，WebGL 错误码为 0。动画已消除初版开头 1/30 秒偏移，实测 3 秒。导出器对非父级骨架和共享纹理采样器有提示，已验证单一骨架、AO 与粗糙度及金属度的纹理加载。OptiX 在当前驱动下不可用，棚拍使用 Cycles 的 CUDA 路径。
4. 原版网页回归单独执行 npm --prefix web run test:all，模拟、地图、六车、1,253,109 次轮胎接触和双 WebSocket 客户端同步测试均通过。另在本机 Chrome 396 × 704 触摸模拟视口，选米卡再选火宝，触控转向、漂移和氮气，三圈用时 01:54.11，第 4 名，结算 6 辆车。页面加载原版 p1，结果仅代表原版功能基线。未将新模型接入网页比赛或联机房间。

## 复现

从 TurboIsland_V08 目录运行。已测 Blender 5.3.1。先用以下命令只检查已保存的文件。加 --review 会重新渲染 GLB 对照视角。

```powershell
if (!$env:BLENDER_EXE) {
    $env:BLENDER_EXE = (Get-ChildItem "$env:ProgramFiles\Blender Foundation\Blender *\blender.exe" | Sort-Object LastWriteTime -Descending | Select-Object -First 1).FullName
}
$d = 'art/characters/huobao'
& $env:BLENDER_EXE -b --factory-startup --python-exit-code 1 -P "$d/test_source.py" --
if ($LASTEXITCODE -ne 0) { throw 'Blender verification failed' }
```

仅在确认母模、模板、贴图和 GLB 可从脚本重建后使用 --replace。手改工程先另存。--draft 为快速审片，单独使用不写母模。--publish 仅写本地文件。脚本会在当前 Blender 进程清空场景，请用独立后台进程执行。

```powershell
& $env:BLENDER_EXE -b --factory-startup --python-exit-code 1 -P "$d/build.py" -- --publish --replace --review hero front profile back face blink
if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
& $env:BLENDER_EXE -b --factory-startup --python-exit-code 1 -P "$d/test_source.py" --
```

浏览器脚本需本机 Chrome、playwright-core 1.58.2 和 gltf-validator 2.0.0-dev.3.10。当前机器复用了已有临时测试依赖。若该缓存已清理，请将 NODE_PATH 指向具备这两个包的本地 node_modules。游戏本身不依赖这些检查工具。

```powershell
$env:NODE_PATH = "$env:TEMP\windmill_verify_01a2b2c7\node_modules"
node "$d/test_web.cjs"
if ($LASTEXITCODE -ne 0) { throw 'Web verification failed' }
node "$d/review.cjs"
npm --prefix web run test:all
```
