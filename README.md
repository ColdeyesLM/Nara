<div align="center">
  <img src="icons/icon128.png" width="96" height="96" alt="Nara Logo" />
  <h1>Nara</h1>
  <p><strong>Apple Music 2026 年度歌单全封面竖向拼图海报浏览器扩展</strong></p>
  <p>
    一键识别 Apple Music 网页版歌单，提取全部高清专辑封面，生成 <strong>「20」在上、「26」在下</strong> 的高清竖向年度音乐海报
  </p>
  <p>
    <img src="https://img.shields.io/badge/Manifest-V3-2692FF?style=flat-square" alt="Manifest V3" />
    <img src="https://img.shields.io/badge/Browser-Edge%20%7C%20Chromium-0062CE?style=flat-square" alt="Edge / Chromium" />
    <img src="https://img.shields.io/badge/Dependencies-Zero-34C759?style=flat-square" alt="Zero Dependencies" />
    <img src="https://img.shields.io/badge/Privacy-100%25%20Local-1D1D1F?style=flat-square" alt="100% Local" />
  </p>
</div>

---

## 简介

**Nara** 是一款纯原生 Manifest V3 浏览器扩展（无需构建工具、零第三方依赖），专为 Microsoft Edge 及 Chromium 内核浏览器打造。打开任意 Apple Music 网页版歌单（包括 **Replay 2026** 年度歌单或个人资料库歌单），Nara 即可自动提取歌单内全部歌曲的高清封面，在本地浏览器 Canvas 中直接合成极具质感的 **`20 / 26`** 竖向海报。

---

## 核心特性

### 1. 歌单有多少首，就拼多少张（双风格切换）
- **像素方块拼图（自适应矩阵 · 封面不裁剪）**：内置 `46 / 50 / 70 / 94 / 104 / 127` 格多档像素网格，并对超过 `127` 首的超大歌单自动执行动态栅格化。无论歌单有 30 首、50 首还是 100+ 首，所有保留封面都能以完整正方形清晰呈现。
- **粗体字形裁剪（几何镂空蒙版）**：采用高对比度超粗几何矢量字形 **`20 / 26`** 作为蒙版，随实际曲目数自动调整网格密度，呈现流畅醒目的大字拼贴视觉。

### 2. 自由删图、防相邻随机与色彩渐变排布
- **单曲封面管理**：在工坊右侧「封面管理」面板中支持搜索歌名/艺人、一键剔除任意不喜欢的封面，并随时恢复已删封面。
- **三种智能排列算法**：
  - **原歌单顺序**：完整保留 Apple Music 歌单原有顺序。
  - **重新随机组合**：删除封面后立即按剩余曲目数自适应重构，并内置防相邻重复算法避免同图贴邻。
  - **色彩渐变排布**：实时提取每张专辑封面主色调，沿对角线平顺过渡出自然色相流光。
- **同专辑去重**：可选合并同一张专辑的重复封面，让画面更加丰富。

### 3. 三种海报背景模式（支持上传个人照片）
- **默认背景**：提供「默认深黑」与「默认极简白」两款纯净画廊底色。
- **6 款高级色彩渐变**：内置多点丝绒流体渐变与微颗粒质感——**封面流光**、**极光暮色**、**绯红流金**、**莫兰迪雾紫**、**碧海曜石**、**晨曦瓷光**。
- **自定义图片背景**：支持上传任意本地照片铺满画布，提供 **背景柔焦模糊**、**明暗遮罩压暗** 与 **文字深浅色调** 调节。

### 4. 全区域精细排版定制
- **中间年度横幅（位于 `20` 与 `26` 之间）**：
  - 自动从 Apple Music 页面提取用户 ID / 昵称生成略小的 `<Username>'s`（支持自由编辑或留空），下方搭配可自定义主文案（默认「年度音乐总结」）。
  - 支持在 **苹方 / Roboto / 微软雅黑** 间切换字体，并支持 **粗体**、**斜体** 与 **`60%–160%` 字号缩放**。
- **顶部眉标 / 标题与底部落款**：
  - 全面支持字体切换、英文大小写转换（**原样 / 全大写 / 全小写**）、标题与落款独立字号，以及字间距与行间距微调。

### 5. 双比例超清直出 & 零数据上传
- 支持 **`9:16`（`1440 × 2560 px` 手机壁纸 / Story）** 与 **`3:4`（`1800 × 2400 px` 社交海报 / 小红书）** 双规格导出。
- 支持一键 **下载无损 PNG** 或 **直接复制到剪贴板**。
- 除 Apple Music 网页提取外，亦内置 **演示歌单** 与 **导入本地图片** 功能，未登录也能即刻体验。

---

## 快速安装

本扩展采用纯原生 ES Modules 编写，无需 `npm install` 或打包构建：

1. 克隆或下载本仓库到本地：
   ```bash
   git clone https://github.com/<your-username>/Nara.git
   ```
2. 在 **Microsoft Edge** 地址栏输入并打开 `edge://extensions/`（Chrome 请打开 `chrome://extensions/`）。
3. 开启页面左侧或右上角的 **开发人员模式（Developer mode）**。
4. 点击 **加载解压缩的扩展（Load unpacked）**，选择本项目的根目录（包含 `manifest.json` 的文件夹）。
5. 建议点击浏览器工具栏右上角的扩展按钮，将 **Nara** 固定到工具栏方便一键调用。

---

## 使用步骤

1. 在浏览器中打开 [Apple Music 网页版](https://music.apple.com/)（兼容 `music.apple.com`、`beta.music.apple.com` 与 `replay.music.apple.com`），进入你的 **Replay 2026** 或任意自定义歌单。
2. 点击工具栏中的 **Nara** 图标，点击 **「提取歌单并生成 2026 海报」**（长歌单保持勾选「自动滚动扫描」即可自动捕获完整曲目）。
3. 在自动打开的 **Nara 封面拼图工坊** 中按喜好微调风格、背景、封面删减、排序与文字排版。
4. 点击右上角 **「下载高清 PNG」** 或 **「复制图片」** 即可保存分享。

---

## 项目结构

```text
Nara/
├── manifest.json                         # Manifest V3 扩展清单与权限配置
├── icons/                                # 扩展多尺寸图标 (16 / 32 / 48 / 128 px)
└── src/
    ├── background/
    │   └── service-worker.js             # 扩展后台服务、标签页通信与封面缓存中转
    ├── content/
    │   ├── page-hook.js                  # 主世界 API 响应被动监听钩子
    │   └── apple-music-extractor.js      # 三层歌单提取引擎（接口监听 + SSR 解析 + 智能滚动）与用户 ID 识别
    ├── popup/
    │   ├── popup.html / popup.css / popup.js
    │   └──                               # 工具栏弹窗：页面检测、扫描进度与快捷入口
    ├── studio/
    │   ├── studio.html / studio.css / studio.js
    │   └──                               # 完整海报工坊界面、封面管理面板与高清导出逻辑
    └── shared/
        ├── artwork-utils.js              # 封面 URL 升清、同专辑去重与选图工具
        ├── color-sort.js                 # 专辑封面主色调提取与对角线色相排序
        ├── digit-layouts.js              # 自适应像素 20/26 矩阵与动态栅格算法
        ├── poster-renderer.js            # 高分辨率 Canvas 海报渲染引擎
        └── demo-covers.js                # 离线演示封面生成器
```

---

## 隐私与声明

- **纯本地运行**：Nara 不包含任何后端服务器、埋点或数据上报。所有歌单扫描、封面主色提取与海报渲染均在你的本地浏览器内完成。
- **最小权限原则**：扩展仅请求 `activeTab`、`scripting`、`storage`、`tabs` 及 Apple Music 网页与封面 CDN（`*.mzstatic.com`）的读取权限，用于提取当前歌单与跨域绘制高清封面。
- **商标声明**：本项目为独立开源工具，与 Apple Inc. 无任何关联。Apple Music 及相关商标归 Apple Inc. 所有。
