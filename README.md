# 证照盾 · IDSafe

**100% 本地离线、零上传、免登录的多端证件防盗水印、EXIF/GPS 隐私清零、敏感号段打码、1:1 A4 打印拼版与目标 KB 精确压缩工作台。**

[立即在线离线体验（PWA）](https://fuzzylogic112.github.io/idsafe/) · [下载多端原生安装包（Win / macOS / Linux / Android）](https://github.com/FuzzyLogic112/idsafe/releases/latest)

[![证照盾 IDSafe 主界面预览](docs/preview.png)](https://fuzzylogic112.github.io/idsafe/)

---

## 核心解决五大日常隐私与政务痛点

1. **防盗用满铺 / 双斜交叉水印（支持自定义防伪句式）**：内置租房网签、宽带/手机卡开户、入职报到、银行开户、政务考试等 7 套快捷用途模板与 4 套防伪句式模板（支持自由编辑 `{purpose}` 句式）；日历浮层点选授权截止日期，四周边框模式智能防长文案重叠，搭配明暗双色防擦除描边。
2. **手机实拍 90° 旋转 + 非破坏性裁边去桌面背景**：直接纠正手机竖拍/歪拍证件，并在画布上拖拽框选证件实际四边一键裁去杂乱桌面背景（随时可复原原图）。
3. **EXIF / GPS / 用户隐藏备注深度透视与彻底清零**：导入瞬间自动扫描隐藏的 **GPS 经纬度与海拔、拍摄机型、机身/镜头序列号、`ImageDescription`、`UserComment` 二进制备注及 IPTC 城市信息**，去重分级展示；导出时经由本机像素重编码物理剥离，并用 `exifr` 自动复检确保 **0 项隐私残留**。
4. **敏感号段交互式打码（支持 `Ctrl+Z` 撤销）**：在证件画布上拖拽框选身份证尾号、住址或银行卡号，支持 **苹果光学毛玻璃模糊 / 高斯像素马赛克 / 纯色安全遮挡条** 及一键快捷打码。
5. **多规格 1:1 真实物理尺寸拼 A4 打印 PDF（多页翻页预览 + 中文页脚嵌入）**：支持 **二代身份证 (`85.6×54.0 mm`)、驾驶证/行驶证 (`88.0×60.0 mm`)、护照 (`125.0×88.0 mm`)** 精确点距 1:1 排布，以及 **户口本 2×2 四宫格** 与 **营业执照/证书满版 A4**；支持竖拍卡片自动旋转 90° 防拉伸、多页 A4 翻页预览、黑白复印增强、裁切对齐刻度与 PDF 底部中文注释真实嵌入。
6. **政务报名「目标 KB 清晰度优先压缩 + 标准证件照裁切 + 批量导出」**：4K 手机大图智能优先缩放分辨率保清晰度（避免低画质糊字），支持 **JPG / WebP / 无损保留透明通道 PNG** 导出、多页一键批量净图导出，以及 6 位 PIN 防窥锁屏与 **AES-256-GCM `.idsafe`** 离线加密档案。

> **隐私红线**：所有图像解码、Canvas 重绘、PDF 排版与加解密均在你的设备本机内存完成，**无后端服务器、无账号体系、无统计埋点**；Android 发布版显式剔除 `android.permission.INTERNET` 权限并在 CI 构建流程通过 `aapt2 dump permissions` 门禁强校验。

---

## 苹果旗舰级冰雾视觉与交互预览

内置 **6 套冰雾光学材质画风**（冰川银雾、曜石钛黑、青瓷薄雾、沙漠钛金、极夜冰蓝、素宣陶瓷）与自由交互强调色，搭配顶部镜面高光与弹簧触底反馈按键微交互：

| 曜石钛黑深色冰雾 | 1:1 物理 A4 预览与 EXIF 隐私审计 |
| :---: | :---: |
| ![曜石钛黑深色冰雾](docs/preview-dark.png) | ![EXIF 审计与 A4 拼版](docs/preview-exif.png) |

---

## 多端安装与使用方式

- **Windows 电脑**：前往 [Releases](https://github.com/FuzzyLogic112/idsafe/releases/latest) 下载 `IDSafe_*_x64-setup.exe` 或 `.msi`
- **macOS（Apple Silicon / Intel）**：下载对应芯片版本的 `IDSafe_*_aarch64.dmg` 或 `x64.dmg`
- **Linux 桌面**：下载 `.AppImage` 或 `.deb`
- **Android 手机（零网络权限）**：下载 `IDSafe-*-android.apk` 直接安装（已通过 v2/v3 签名与 `aapt2` 零联网核验）
- **iPhone / iPad / 免安装离线版**：用浏览器打开 [在线 PWA](https://fuzzylogic112.github.io/idsafe/)，添加到主屏幕后断网亦可永久离线运行

---

## 致谢开源生态（MIT / ISC）

本项目遵循组件复用原则，集成以下成熟开源项目构建：

- **交互与基础组件**：[`sonner`](https://github.com/emilkowalski/sonner) · [`cmdk`](https://github.com/pacocoursey/cmdk) · [`input-otp`](https://github.com/guilhermerodz/input-otp) · [`@number-flow/react`](https://github.com/barvian/number-flow) · [`embla-carousel-react`](https://github.com/davidjerleke/embla-carousel) · [`@dnd-kit`](https://github.com/clauderic/dnd-kit) · [`react-day-picker`](https://github.com/gpbl/react-day-picker) · [`react-dropzone`](https://github.com/react-dropzone/react-dropzone) · [`@tanstack/react-table`](https://github.com/TanStack/table) · [`@floating-ui/react`](https://github.com/floating-ui/floating-ui)
- **核心引擎与多端底座**：[`exifr`](https://github.com/MikeKovarik/exifr) · [`pdf-lib`](https://github.com/Hopding/pdf-lib) · [`motion`](https://github.com/motiondivision/motion) · [`lucide-react`](https://github.com/lucide-icons/lucide) · [`Tauri v2`](https://github.com/tauri-apps/tauri) · [`Capacitor 7`](https://github.com/ionic-team/capacitor)

---

## 本地开发与测试

```bash
pnpm install
pnpm dev        # 本地开发服务器
pnpm test       # 运行 27 项核心算法 Vitest 单元测试
pnpm typecheck  # TypeScript 严格类型检查
pnpm build      # 构建生产级离线 PWA
```

## License

MIT © FuzzyLogic112，详见 [`LICENSE`](LICENSE)。
