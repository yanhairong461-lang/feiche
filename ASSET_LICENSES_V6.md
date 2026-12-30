# V6.0 临海样板素材来源

2026-12-30 检查。只有第一行的外部资源进入网页。运行时所有资源由项目本地提供。

| 资源与作者 | 来源与权利 | 检查与使用 |
|---|---|---|
| Coastal Cliff 01 · Rob Tuytel | [官方模型](https://polyhaven.com/a/coastal_cliff_01) · [Poly Haven 许可](https://polyhaven.com/license) · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 可商用、修改、打包再分发，无强制署名。采用 1K glTF、共用二进制网格、diff、nor_gl、arm。核验五件的字节数与官方校验值。Blender 实际导入 461,824 个三角面，沿岸弯折、清理两端、保留 UV、缩图、重烘焙顶点遮挡与日照，近档 5,300 面，轻档 2,400 面。游戏调整为暖灰到紫灰，不使用实拍背景。 |
| Coastal Cliff 02 · Rob Tuytel | [官方模型](https://polyhaven.com/a/coastal_cliff_02) · [CC0](https://polyhaven.com/license) | 查看作者、正交预览条目、约 2M 面的源规格及 PBR 通道。没有为同一短弯重复下载第二座扫描岩体。 |
| Ultimate Stylized Nature Pack · Quaternius | [作者发布页](https://quaternius.com/packs/ultimatestylizednature.html) · CC0 | 核对 glTF、FBX、OBJ、Blend 和纹理说明，未采用。此处需要大花木槿、棕榈及垂藤的统一配色，复用游戏已有相应植物。 |
| Stylized Nature MegaKit · Quaternius | [作者发布页](https://quaternius.com/packs/stylizednaturemegakit.html) · 免费基础包 CC0 | 核对基础包格式和许可范围。无须引进另一套森林草木材质或引擎工程，未下载。 |

后三项只检查发布页及规格，未逐件导入检查内部网格或压缩包许可。未购买任何资源。未复制网站预览图或宣传图。

[五个实际源文件的直接地址、大小和校验值](art/coast6/provenance.json) 用于复核或重建。将其中每个 url 对应的内容保存在 COAST_SOURCE 下以键为相对路径的位置。成品见 web/dist/assets/coast6，编辑工程见 art/coast6。跨海拱廊、上升绕山廊道、花瓣转子、蓝顶观景塔和草皮裙边由本轮 Blender 脚本制作，花、藤、掌叶、粉顶亭、木栏细节及材质图集来自本项目 art/coast3。比赛海报仅供对照。
