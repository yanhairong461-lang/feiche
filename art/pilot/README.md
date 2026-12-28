# 火宝与赤焰号单组试验

基线为 9135bb4。当前工作树独立运行，保持 8020、正式版和旧头脸研究版不动。只在 8021 的 [?fleet=pilot](http://127.0.0.1:8021/?fleet=pilot) 加载试验组合。无参数加载 V2.1，?fleet=legacy 保留。页面 #world 的 data-fleet、data-car 和 data-huobao 应均为 pilot。资源失败会回退到 V2.1，验收脚本同时断言请求路径与实际数据标记。

## 输入与复建

从项目目录使用现有 Blender 5.3.1、Python（NumPy、Pillow）、Node、Chrome、playwright-core、gltf-validator。原始文件留在桌面试验包，未进网页目录。重跑前先另存手改文件，脚本写同名输出。Blender 使用本机 3060 OptiX 设备白名单，未匹配即抛错。几何处理、纹理采样与文件打包不执行路径追踪。

```powershell
$p=Join-Path $HOME 'Desktop/TurboIsland_3D_Pilot/TurboIsland_3D_Pilot'
$env:PILOT_RAW=Join-Path $p raw
$env:PYTHONDONTWRITEBYTECODE='1'
if (!$env:BLENDER_EXE) { $env:BLENDER_EXE=(Get-ChildItem "$env:ProgramFiles/Blender Foundation" -Filter blender.exe -Recurse | Where-Object FullName -Match 'Blender 5.3' | Select-Object -First 1).FullName }
function Invoke-PilotBuild($script,$mode='') {
  & $env:BLENDER_EXE -b --debug-cycles --factory-startup --python-exit-code 1 -P "art/pilot/$script.py" -- $mode
  if ($LASTEXITCODE -ne 0) { throw $script }
}
Invoke-PilotBuild inspect_models
python art/pilot/atlas.py $p
Invoke-PilotBuild sculpt
Invoke-PilotBuild release_pilot
Invoke-PilotBuild release_pilot master
Invoke-PilotBuild check_source
Invoke-PilotBuild fit
Invoke-PilotBuild proof
node verification/pilot/validate.cjs
node art/v21/road.cjs --pilot
npm --prefix web run test:all
$env:PORT='8021'
$env:LAN='0'
npm --prefix web start
```

另一终端执行 node verification/pilot/compare.cjs --finish 和 python verification/pilot/boards.py $p。多指测试用 $env:RACE_CHECKS 指定独立输出目录，运行 node verification/drive/browser.cjs --pilot --finish。联机另指定空目录后运行 node art/v21/rooms.cjs --pilot。避免三种测试同时抢占显卡。

## 可编辑范围

- pilot.blend 为一套分件母模。1 米制，Z 向上，车头朝 -Y。角色和车各自独立对象，13 个刚性骨区及 Blink，1–61 帧为转向、翼尾、眨眼控制样例。可直接调骨骼。运行资产由同源脚本分档生成，手改 BLEND 不会自动反写脚本。
- sculpt.py 从 raw 中提取一侧脸与翼膜，校正偏航、处理中间多出的角、沿中线镜像、按区域简化。lids.py 按眼眶 UV 反投影布置可闭合眼皮。眼珠、眉和口内仍有纹理信息，视线随头，没有独立眼球追踪或口型表演。driver.py 重新布置驾驶躯体、指节、脚爪和折向座内的尾巴。保留部分原始三角拓扑，没有全身手工四边面重拓扑。
- roadster.py 取参考轮廓重新放样，不加载融合车体。沿用轴位、轮胎半径、喷口、抓握半径和 V2.1 触地逻辑。双独立图集，角色使用 1024 基色、256 ORM、512 法线，车使用 512 的基色、ORM、法线。贴图使用原法线重采样、车漆与胎纹程序化材质及顶点遮蔽，未做全身重新投射烘焙。
- 网页用分件节点和 Blink 形态键代替逐帧传输骨架动画，沿用游戏驱动的方向盘、手臂、漂移、翅膀、车轮和制动灯。近远几何共享同名节点和完全相同的图集，车手和车体各一个 GLB。性能与已知限制见 [报告](../../verification/pilot/README.md)。
