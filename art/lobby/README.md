# 首页资产约定

入口在 web/dist/game.js，独立画布 stage。比赛 world、V3、调试场都不依赖首页模型。车辆用现有 GLB，不替换比赛文件。编号 0–5 对应 lineup.js 的 names 和 race.js 的 RACERS；UI 读现有车名，存档键 turbo-selected。默认 V2.1，混元试验入口使用 ?fleet=pilot。

| ID | 角色 / 车 | 试验入口站姿 | 头像 |
|---|---|---|---|
|0|火宝 / 赤焰号|混元全身，lobby/huobao.glb|pilot.webp|
|1|米卡 / 青澜号|混元全身，lobby/mika.glb|mika_pilot.webp|
|2|闪闪 / 雷鸣号|V2.1 临时站姿|shanshan.webp|
|3|咕噜 / 月影号|V2.1 临时站姿|gulu.webp|
|4|石墩 / 林虎号|V2.1 临时站姿|shidun.webp|
|5|泡泡 / 深蓝号|V2.1 临时站姿|paopao.webp|

1. 站姿专用 glTF 为 Y 向上、面朝 +Z，采用原始坐标系制作局部形态变化。载入后对全身统一缩放并以脚底接地。两份混元源文件按原目录保留在桌面，也可通过 HUOBAO_SOURCE 和 MIKA_SOURCE 指定文件。只有明确需要重建时才运行 Blender 5.3.1 后台处理 art/lobby/standing.py，会写入两个同名展示 GLB。脚本只做网格与纹理处理，不开启渲染。重度 Blender 渲染仍只准 RTX 3060 OptiX。
2. 首页专用近景允许比赛车驾驶员 LOD0 更高的几何预算，同一帧只显示一组。保留原图 UV 和三套 PBR 通道，色图 1024，法线和金属粗糙度 512。默认/低档车辆沿用 _kart0 / _kart1，V2.1 人物沿用 _driver0 / _driver1，仅在首页副本对腿、臂、眼和附属器官重新定位。两份混元站姿暂用同一档，不在比赛中加载。
3. 新的混元资产须先检查坐标与 UV，建立适配各自结构的动画遮罩或骨骼，更新 lobby-cast.js，不能把火宝的空间遮罩直接套用其他角色。新绑定或抓地不合格时保留原展示入口。重新运行 node art/lobby/icons.cjs 从真实网格渲染 288×288 透明头像，更新图标与模型一起提交。脚本依赖本机 Chrome、可用的 playwright-core 和 8021。
4. 测试与当前差距见 ../../verification/lobby/README.md。低档使用 ?fleet=pilot&quality=low，关动态阴影、背景独立缓冲，保留接触阴影；手机使用最近三个角色缓存，桌面最多六个。离开首页时停预览音、移除监听、取消渲染循环并释放资源。
