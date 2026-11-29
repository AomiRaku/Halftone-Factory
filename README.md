<div align="center">

<img width="128" alt="HF-Logo" src="https://github.com/user-attachments/assets/9014a970-5bf0-4af3-b116-95fd1936bc14" />

# 半调工厂 Halftone Factory
### 半调网点图像生成器

Made with ❤️ by [羽梦千景 Raku Inkyetta](https://github.com/AomiRaku)

</div>

## 快速开始

#### ⭐方法 1 ：直接访问 [此处](https://aomiraku.github.io/Halftone-Factory/) 开始。这是该项目的 Github Pages，始终保持最新。所有数据不会上传，都在本地处理。

####  方法 2 ：下载源码到本地并解压，直接用浏览器打开 `index.html` ，或启动静态服务器。


## 功能

一个半调网点图像生成工具，可以将素材转换成可调参数的半调 网点/点阵/符号栅格 效果。
面向平面设计、前端实验、视觉方向探索、符号点阵图原型制作等场景。
- 两种模式：**图像**（导入图片/视频转半调）与**创造**（在空白画布上自绘元素再转半调）
- 创造模式为单色网点：可调网点颜色与背景色；背景线性渐变默认一端有色、一端无色，可叠加多个、拖拽两端与中点；圆形/方形/多边形可调浓度、柔边（模糊），多边形可增减边数；文本添加到画布中心（无需再点画布），支持无边界多行文本（换行），可调内容、字体（可读取本机字体）、字号、柔边与浓度。元素控制点默认固定对边缩放，Ctrl 以中心缩放、Shift 保持比例，缩到最小后继续拖会越过对边镜像继续缩放；文本四角等比缩放并实时改变字号。画布尺寸可手动拖拽边缘/四角调整（Shift 锁定比例、Ctrl 以中心缩放），编辑时取消选中、其余控件禁用、元素 60% 透明度，Enter/Esc 或再次点击按钮退出；改变画布尺寸不会缩放已放置的元素，拖拽时限制刷新频率，波点密度和大小保持不变；超密点阵拖动时按屏幕显示分辨率预览，松手后恢复完整分辨率
- 支持导入各种格式的图像
- 圆点、叉号、方块、斜线、加号、三角形 六种形状
- 纯色、灰度、原彩、渐变映射 四种色彩模式
- 可导出 PNG 位图、SVG 矢量图
- 优化的实时预览，上万点仍保持流畅。

<img height="400" alt="HF-Main" src="https://github.com/user-attachments/assets/d96f7c22-221f-472c-8dab-ac57a375984c" />
<img height="400" alt="HF-Sett" src="https://github.com/user-attachments/assets/961c7d24-b249-475d-a7ae-b8848955e4f5" />

## 浏览器支持

- Chrome 80+
- Edge 80+
- Chromium 80+
- Firefox 113+
- Safari 17+

## 实验性功能

- 导入动态视频、GIF **（计划移除）**
- WebM 和 GIF 动态导出 **（计划移除，后期将随其他功能回归）**

## 其他

- 该项目所有数据均在本地处理，没有任何数据上传。根本就没有服务器（）
- 素材如果使用 透明背景图像，或白底、高对比主体图，效果会更佳。
- 创建该项目的起因是，做图的时候发现网上的这类工具全都要付费导出或是限制使用，一气之下干脆自己弄一个。😋
- 该项目为纯 HTML + CSS + JavaScript，由 TRAE 辅助编写。
- 本项目的基础功能，源自 [halftone-lab](https://github.com/vibe-lark/halftone-lab) 的代码并进行了重构和优化改进。
- 本项目采用 [Apache 2.0 协议](LICENSE) 。
