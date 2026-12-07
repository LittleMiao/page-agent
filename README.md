# 豆包网页助手

一句话，从当前网页发起任务。

**[⬇ 下载 v0.2.0 安装包（ZIP）](https://github.com/LittleMiao/doubao-page-assistant/releases/download/v0.2.0/doubao-page-assistant-v0.2.0.zip)** · **[发布页与升级说明](https://github.com/LittleMiao/doubao-page-assistant/releases/tag/v0.2.0)** · **[安装与使用指南](使用说明.md)**

下载后解压，加载其中的 extension 文件夹；完整安装步骤见下方“快速开始”。当前版本为实验性预览版。

一个**非官方、实验性** Chrome Manifest V3 扩展：悬浮头像 → 输入任务 → 自动携带当前页面上下文 → 通过本机 Native Messaging 接入豆包 CLI 的 ACP → 在网页中接收结果。

**当前平台：macOS + Google Chrome。**需要自行安装、登录并获得支持 ACP 的豆包 CLI。本项目不分发 CLI、账号、令牌或内部资源，不保证任何特定账号拥有相应能力。

## 快速开始

1. [下载 v0.2.0 安装包](https://github.com/LittleMiao/doubao-page-assistant/releases/download/v0.2.0/doubao-page-assistant-v0.2.0.zip)，解压到一个长期保留的目录。
2. 确认本机 doubao 可用并已登录，帮助支持 acp serve。
3. 双击“安装本机桥接.command”。
4. Chrome 打开 chrome://extensions/，开启开发者模式 → 加载已解压的扩展程序 → 选择 extension 文件夹。
5. 设置里允许一个网站（推荐先单网站），刷新网页，点击右下角头像。
6. 首次测试：“只回复当前页面标题，不调用工具、不修改数据”。

详细安装、任务示例、权限、故障排查、更新和卸载见 **[使用指南](使用说明.md)**。

## 从 0.1.1 升级

先等待或停止旧任务。在原项目目录更新源码，再到 Chrome 扩展管理页点“重新加载”，刷新使用页面即可；扩展公钥不变。若放到新目录，需从旧目录卸载桥接、在新目录安装，再重新选择新 extension 目录。升级不会自动续接 0.1.1 已有的单轮任务；新版发起后才按页面保存持续会话。

## 能做什么

- 页面标题、URL、已加载顶层正文和选区按需采集。
- 自动识别常见 MR/PR 路径中的仓库与编号。
- 发送前刷新上下文，任务绑定源标签页，避免把其它页面当目标。
- 通过已登录的 CLI 执行真实任务，返回文字流、进度和权限请求。
- 精简默认：MR 正文最多 1200 字符，普通页面最多 3000；去重并排除代码差异。可选页面节选（最多 8000）、仅选区（最多 3000）或仅链接。
- 同一页面完成后继续原 ACP 会话；未变化的快照不重复发送。切换页面隔离会话，返回页面可恢复；顶部“＋”主动新建。
- 运行中锁定输入和模式，完成后自动清空输入并恢复；“需要审批 / 始终允许”可配置。
- 无独立公网后台、遥测或 TCP 监听端口。

## 不是什么

- 不是官方 Chrome 扩展，也不是桌面客户端界面注入工具。
- 不是完全离线 AI；CLI 可能将页面数据交给其服务处理。
- 不保证自动跳转到桌面会话；支持当前标签页同目标持续会话，但重启 Chrome 会丢失扩展端会话映射。
- “解决 Conflict”是任务提示，不是某个代码平台修复能力的保证；需要 CLI 的实际工具与仓库权限。
- 不保证读取跨域 iframe、内置 PDF、未加载差异、虚拟列表完整数据或封闭 Shadow DOM。

## 权限与安全

核心权限：storage、nativeMessaging、activeTab、scripting。HTTP/HTTPS 网站常驻权限单独申请，也可以只点工具栏临时使用。

不读取 Cookie、浏览历史、密码或输入框值。常见 URL 凭据参数会屏蔽，但**不能自动发现全部敏感内容**。发送前自行检查范围和预览，不发送未经允许的数据。运行时本机配置与工作区已被 Git 忽略；打包使用明确文件清单，不收集 Git 历史、依赖目录、日志和运行数据。

详见 [安全说明](SECURITY.md)。

## 验证状态

- 自动测试：采集范围、MR 解析、SPA 路由、输入/隐藏区域排除、URL 参数屏蔽、合成点击防护、重复注入、任务重复发送防护、权限选项校验、完成状态与新任务。
- 原生桥接：真实三轮只读会话通过，包括第二轮记忆、执行模式切换、断开重连后 session/load 恢复第三轮。
- v0.2.0 输入锁定、上下文去重上限、持久端口、页面隔离与回到原页面续聊有自动回归测试。
- 尚未验收：真实用户 Chrome 的完整安装/点击/权限链路、生产 MR 冲突修复、其它操作系统与浏览器。

不把单元测试或 CLI 回包等同于完整浏览器体验验收。

## 开发与测试

在项目根目录分别执行：

```sh
npm ci --prefix tests --ignore-scripts --registry=https://registry.npmjs.org
```

```sh
npm test --prefix tests
```

```sh
/usr/bin/python3 tests/native_smoke.py
```

```sh
/usr/bin/python3 tests/native_unit.py
```

真实 CLI 测试需先安装本机桥接；执行 /usr/bin/python3 tests/native_smoke.py --live 会创建测试会话，依次验证三轮只读对话、模式切换和原会话恢复。

打包：

```sh
python3 打包.py
```

打包包含 extension、原生桥接源码、文档和测试，不包含本机 config.json、launcher.command、任务工作区、node_modules、源码参考图或任何凭据。

## 结构

- extension/：浏览器扩展、设置和图标。
- native/：原生宿主及安装器；配置与启动器安装时本机生成。
- tests/：浏览器逻辑单测与原生通道测试。
- 安装本机桥接.command / 卸载本机桥接.command：macOS 入口。
- 使用说明.md：完整使用文档。

## 许可证与素材

源码采用 MIT。头像是参考豆包短发女生形象生成的“看网页”简笔画衍生素材，不是官方 Logo，不表示授权或背书；源码许可证不授予第三方角色、商标或品牌权利。项目名称仅用于说明兼容目标。
