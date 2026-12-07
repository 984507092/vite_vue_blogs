---
title: "项目HTTP：会话、CRUD与跨用户验证"
description: "从真实Next路由执行登录、创建、更新、冲突和越权，核对SSR内容。"
track: nextjs
stage: 06-知识笔记项目
order: 35
date: 2026-12-04
sources:
  - https://nextjs.org/docs/app/api-reference/file-conventions/route
---

# 项目HTTP：会话、CRUD与跨用户验证

<MechanismDiagram id="nextjs-action-security" title="Server Action的重新授权与变更" />

**读图：** 每次Action先读取当前会话，再检查可信Origin、字段与资源归属；仓库在变更边界比较revision，成功提交后再失效和跳转。预期校验或冲突返回表单错误，保留用户输入；不能在catch里吞掉redirect控制流。pending和确认弹窗改善交互，但不能替代服务器拒绝。

真实Next页面可用后，还需要直接HTTP验证协议，否则菜单没显示可能掩盖API越权。前置是Route Handler、会话和仓库。本课运行独立HTTP验收，明确每个请求的预期状态、数据关联和清理范围，不操作用户已有笔记。

## 脚本针对真实框架入口

test/http-check.mjs请求3600上的/api/health、/api/session、/api/notes和详情页面。它不是把函数模拟成HTTP，也不启动另一个内存仓库。服务必须先按README运行，测试登录码与服务器一致。

脚本限制目标为localhost或127.0.0.1，避免误对远程服务写入。创建的记录有验收标题与独立id，finally尝试读取当前版本后删除，不清空整个.data目录。测试数据隔离是可靠验收的一部分。

## 完整运行方式

先在项目终端配置环境并npm run dev，另开PowerShell：

```powershell
$env:TEACHING_LOGIN_CODE = 'local-learning-password'
$env:NEXT_LAB_BASE_URL = 'http://127.0.0.1:3600'
npm run test:http
```

该值是公开教学码，实际以服务器本机配置为准；SESSION_SECRET不需要交给测试客户端。预期输出真实Next HTTP会话、校验、CRUD、revision冲突、归属和SSR通过，退出码零。

## 请求序列与必要断言

先健康并核对版本，再分别登录Alice和Bob取得Cookie。无会话列表401，非法创建400；4000个常见中文正好12000 UTF-8字节，合法创建201；4001个因业务超限400，远超32KiB传输的正文413。Bob读Alice的id404。随后Alice读取详情HTML，确认服务器输出标题，而不是仅API有对象。

更新revision1得到2，使用旧revision删除409，正确版本删除200，再读取404。每个状态对应业务结果，不能只检查请求没有抛网络异常。fetch对HTTP错误通常仍成功返回Response，测试必须断言status。

## Origin与Cookie的真实组合

服务器Request.url可能因框架或代理使用内部地址，浏览器Origin仍是公开入口。早期实测发现直接比较内部URL造成合法请求403，因此项目用APP_ORIGIN明确定义可信源。不能为让测试通过改成允许任意Origin。

Cookie由服务器Set-Cookie产生，客户端只提取相应cookie发送。HttpOnly不妨碍正常浏览器请求，脚本处理响应头只是协议测试。不要把SESSION_SECRET或签名算法放浏览器模拟登录，必须真实走服务器入口。

## 错误类与打包边界

开发热更新可能保留全局仓库对象，而新模块中的Error类身份已改变。真实HTTP曾暴露NotFound被错误映射500，修复使用稳定领域code识别。这个例子说明纯仓库instanceof测试通过，不代表框架bundle边界相同。

测试应覆盖真正请求路径，而不是为了绿灯只调整断言接受500。状态语义是产品契约，不能把跨用户404改成任何错误都算成功。修复后重启与当前代码确认，旧进程结果不沿用。

## 与浏览器验收分开

HTTP脚本验证删除和SSR文本，不验证按钮焦点、确认弹窗、pending或样式。浏览器目前验证Alice登录、创建、编辑revision1到2、刷新保持，/lab慢片段与计数可交互；删除只验证弹窗并取消。两份报告各自准确。

正式生产还要检查TLS、代理、cookie域、流式缓冲和服务器容量。本机loopback协议通过不证明公开服务抗攻击，也不证明真实认证和多实例持久化，项目边界继续保留。

## 练习与验收

增加一个跨Origin写入断言403，和超限UTF-8请求413，确认没有新记录。将脚本目标误设远程域名，应在写入前拒绝。验收报告包括服务版本、命令、真实状态、测试id清理和未覆盖浏览器范围，不把多次运行累加成更多功能。

官方资料核验日 2026-12-04。[官方参考](https://nextjs.org/docs/app/api-reference/file-conventions/route) · [阶段](./index.md) · [路线](../index.md)。

[上一课：表单写入：创建、编辑和版本冲突](./34-表单写入.md) · [下一课：交付：从下载包重建到已知限制](./36-交付验收.md)
