# V6.3 西湾水体专项 · 恢复点 c256f1c

仅在独立工作树 TurboIsland_V63 开发。各阶段提交通过 git log --oneline -- reports/v6.3/PROGRESS.md 查找。

## CP01 海报与水体审计、三档六机位基准

真实 Chrome 已采集 18 张基准，见 AUDIT.md 和 camera-presets。西湾六点基准平均高档 34.79、标准 71.30、性能 96.33 FPS。

## CP02 西湾预计算水深和多向波浪

接入局部水深、分波段斜率、太阳方向和菲涅耳。用 NumPy 数值场脚本生成本地 RGBA 数据图，非 Blender 烘焙。标准档实跑 776、802 m 两处，等待浅滩与浪花层。
