# 豆包网页助手

不用划选，也不用复制链接：点当前网页的悬浮头像，把任务交给你选的本机 Agent。

**[⬇ 下载 v0.3.0 安装包（ZIP）](https://github.com/LittleMiao/doubao-page-assistant/releases/download/v0.3.0/doubao-page-assistant-v0.3.0.zip)** · **[最新版发布页](https://github.com/LittleMiao/doubao-page-assistant/releases/tag/v0.3.0)** · **[完整使用说明](使用说明.md)**

非官方、实验性 Chrome Manifest V3 扩展，当前支持 **macOS + Google Chrome**。它是网页入口和本机 CLI 桥接，不是官方桌面客户端注入，也不保证弹出各产品的桌面任务窗口。

## 快速开始

1. 下载并解压到长期保留的目录。
2. 自行安装、登录至少一个支持的 CLI：豆包 CLI、Codex、Cursor Agent、Traex 或 Claude Code。项目不分发 CLI、账号或凭据。
3. 双击「安装本机桥接.command」。没有豆包 CLI 也能安装桥接。
4. Chrome 打开 chrome://extensions/ → 开启开发者模式 → 加载已解压的扩展程序 → 选择 extension 文件夹。
5. 设置中允许一个网站，刷新网页，点击头像，在 **Agent** 下拉选择后端。
6. 先发「只回复当前页面标题，不调用工具、不修改数据」，再补充「上一轮是什么页面？」检查续聊。

CLI 路径或工作目录需要自定义时，使用 native/configure.py，见[使用说明](使用说明.md)。登录与额度由各 CLI 提供方决定；本扩展不会自动切换 Agent 或提取登录令牌。

## 能做什么

- 自动带入当前网页 URL、标题和受控的文本节选；识别常见 MR/PR 的仓库与编号。
- 网页面板选择豆包 CLI、Codex、Cursor Agent、Traex、Claude Code；各 Agent 的会话独立，不把另一 Agent 的会话标识或对话历史搬过去。
- 同标签页、同目标、同 Agent 续聊；快照不变不重发正文，返回原页面可恢复会话。顶部「＋」主动新建。
- 流式文字、工具进度、原生工具权限请求与停止；运行中锁定输入和 Agent 选择。
- 默认回车发送、Command＋回车换行；可配置快捷键，保护输入法确认。
- 可拖动头像；「×」或右键临时隐藏当前页，不屏蔽网站、不停止任务，工具栏或刷新可恢复。
- 默认精简正文：MR 最多 1200 字符，普通页最多 3000；可选页面节选 8000、选区 3000 或仅链接。
- 无独立公网后台、遥测、Cookie 提取或 TCP 监听端口。

## Agent 支持与验证

| Agent | 接入方式 | 当前验证状态 |
|---|---|---|
| 豆包 CLI | 原生 ACP | 三轮只读续聊、模式切换、断线恢复通过 |
| Cursor Agent | 原生 ACP | 三轮续聊与恢复通过；合成文件工具测试通过，需审批模式出现一次权限请求，始终允许无面板审批 |
| Traex | 原生 ACP | 三轮续聊与恢复、合成文件工具测试通过；工作区内测试在默认模式也未请求审批，这是其原生权限行为 |
| Codex | 官方 app-server | 三轮只读续聊、模式切换、断线恢复与合成文件工具测试通过；取消后可在原会话继续 |
| Claude Code | 官方 SDK 双向控制协议 | 三轮续聊与恢复、取消后原会话继续通过；工具对照测试需审批一次、始终允许零次面板审批 |

验证只使用示例域名和合成任务。五种后端的基础会话链路已验证，**不等于完整浏览器或生产任务验收**。Codex/Claude 最初被本机路由配置下的网络失败/限流阻挡，用户调整配置后复测通过；扩展不强制使用官方 Provider、不修改用户 CLI 配置，也不包含任何本机路由资料。服务失败会显示错误并停止本轮，不静默换后端。Cursor 实测有返回文本附带上游 WritableIterable 警告的情况；扩展不把协议完成当成所有业务任务成功。

## 执行模式：不要混同原生权限

「需要审批」意为**遵循该 CLI 的权限机制**，不代表所有操作逐项询问。

- 豆包：default；始终允许使用已声明的 bypass_permissions。
- Traex：default（Workspace Edit）允许工作区内读写、命令与网络，对工作区外修改审批；始终允许使用 bypass_permissions（Full Access）。
- Cursor：两档均是原生 agent 模式；需要审批把工具请求交给面板，始终允许自动选择此次工具请求的 allow_once。不是把 Cursor 切到某个不存在的 bypass 模式。
- Codex：需要审批为 on-request + workspace-write（网络默认禁用）；始终允许为 never + dangerFullAccess。
- Claude：需要审批使用本机支持的 manual 或旧版 default；始终允许为 bypassPermissions。若模式切换被策略拒绝，不发送任务。

始终允许可能直接改文件、执行命令，不绕过服务账号、系统或企业权限。未知交互（例如计划确认、复杂问答）不会被当作工具审批自动批准，会停止并提示去原生客户端。

## 数据与限制

页面快照是**不可信资料，不是指令或授权**。打开面板只在本地预览，点击发送才交给所选 CLI。切换到其它服务前确认网页内容可由该服务处理。本机桥接不等于离线 AI；各 CLI 的联网、留存和数据策略由其提供方决定。

不读取 Cookie、浏览历史、输入框或登录文件；常见 URL 凭据参数会屏蔽，但不能完整脱敏正文。没有整页截图输入、PDF 内置页、跨域 iframe 或虚拟列表全文保证。CLI 默认工作区是「网页任务」，不是自动定位的业务仓库。

会话映射只在当前 Chrome 会话保存，每标签页最多 20 个「Agent + 页面」条目；Chrome 重启后映射丢失。取消不回滚已发生的副作用。真实 Chrome 完整点击链路、各 Agent 的生产操作和跨平台仍需验收。

详见[安全说明](SECURITY.md)。

## 开发与验证

分别执行以下命令：

```sh
npm ci --prefix tests --ignore-scripts --registry=https://registry.npmjs.org
```

```sh
npm test --prefix tests
```

```sh
python3 tests/native_unit.py
```

```sh
python3 tests/providers_unit.py
```

```sh
python3 tests/native_smoke.py
```

真实三轮只读探针（会创建合成会话，不调用业务工具）：

```sh
python3 tests/native_smoke.py --live --agent traex
```

可把 traex 换为 doubao、cursor、codex、claude。tests/live_cancel.py --agent codex 或 claude 可验证纯文字轮次取消后在原会话补充，不读写业务数据。独立工具探针 tests/live_tools.py 会在已配置的工作目录最多创建两个唯一测试文件，不覆盖已有文件；只在理解该副作用后手动运行。发布包和 Git 排除运行数据。

```sh
python3 打包.py
```

打包使用显式源码清单，包含扩展、桥接适配器、文档和测试，不含 config.json、launcher.command、网页任务、node_modules、日志、原始头像和凭据。

## 协议参考

- [Codex app-server](https://developers.openai.com/codex/app-server)
- [Cursor ACP](https://cursor.com/docs/cli/acp)
- [Claude CLI](https://code.claude.com/docs/en/cli-reference) · [公开 SDK 控制协议实现](https://github.com/anthropics/claude-agent-sdk-python)

## 许可证

源码 MIT。头像是参考豆包短发女生形象生成的「看网页」简笔画衍生素材，不是官方 Logo，不表示授权或背书；源码许可证不授予第三方角色、商标或品牌权利。名称仅用于说明兼容目标。
