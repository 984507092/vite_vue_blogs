---
title: Vitest运行与配置：测试进程、环境与确定性
description: 用真实workspace测试理解配置发现、Node与DOM环境、单worker和失败出口。
track: engineering
stage: 04-测试与质量
order: 41
date: 2026-12-04
sources:
  - https://vitest.dev/config/
  - https://vitest.dev/guide/
---

<MechanismDiagram id="engineering-test-evidence" title="测试证据分层：绿色命令各自证明什么" />

**读图：** 左列沿代码到产物的验证顺序阅读，右列给出每层的实际证据。类型检查约束静态关系，行为测试验证有限输入与资源，构建产生文件，浏览器再验证真实装载和交互。箭头表示验证依赖与交接，不表示前一层通过就自动保证下一层正确。覆盖率只说明指定代码经过哪些位置。

# Vitest运行与配置：测试进程、环境与确定性

## 目标与前置

前置是模块、包管理和基本断言。目标是从一个明确命令启动测试，知道谁查找文件、什么环境运行、失败怎样返回，而不是安装一个库后只写几个expect。测试运行器发现用例、构造环境、执行钩子并汇总状态；断言库比较实际行为与独立期望。两者合作，但“命令没报错”不能代替确认实际发现了目标测试。

本课使用[工程化工作台](/learning/engineering-workspace.zip)，Node24、pnpm12.11.2与Vitest3.2.4固定。它是独立workspace，不借博客node_modules。根目录安装后执行下面命令；run模式执行一次并退出，开发watch模式则会持续监听，两者不能在自动交付脚本里随意互换。

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm exec vitest run test/domain.test.mjs --maxWorkers=1
```

## 配置如何成为运行证据

根vitest.config.mjs将include限制到test目录，默认环境node，并启用restoreMocks、clearMocks与单worker。环境选择决定是否有DOM、计时器和平台API，不能因为前端项目就默认每个纯函数测试都需要完整浏览器。jsdom提供部分文档能力，不具有真实布局、网络导航和全部浏览器沙箱。

```js
import { defineConfig } from 'vitest/config'
export default defineConfig({ test: {
  include: ['test/**/*.test.mjs'],
  environment: 'node', maxWorkers: 1,
  restoreMocks: true, clearMocks: true,
} })
```

配置文件是代码，也会执行导入。错误的工作目录可能读到另一份配置或发现零用例，必须确认输出测试文件和数量。别为让命令更快而把失败文件排除；缩小范围适合定位，最终仍要跑本项目完整契约。版本升级后选项语义可能变化，应按锁文件对应文档核对。

## 完整最小实验

下面可保存test/local-example.test.mjs，运行聚焦命令后删除这个练习副本。真实项目领域测试使用相同包入口，证明workspace链接能够解析，并不是复制一份实现到测试目录。

```js
import { it, expect } from 'vitest'
import { createTaskStore } from '@eng/domain'
it('creates a task with a clean title', () => {
  const store = createTaskStore()
  expect(store.add(' learn ')).toEqual({ id: 1, title: 'learn', done: false })
  expect(() => store.add('')).toThrow('invalid_title')
})
```

期望包含结果与失败两面。故意把clean title期望改为另一文本，命令应非零退出；恢复后再通过。只看一遍绿色日志不能证明断言能发现错误，错误期望的练习帮助确认运行的是当前文件而非旧产物，但不能把故意错误留在正式测试。

## 执行资源与确定性

maxWorkers限制测试执行资源，不是应用生产并发上限。教学机上单worker能降低内存波动，测试仍应避免跨文件共享全局可变对象。顺序运行不能修复状态泄漏，只会暂时使污染更可预测。使用工厂给每项用例新实例，外部端口和临时目录由测试自己拥有并关闭。

测试里的等待要基于真实完成信号。固定sleep可能本机通过、繁忙CI失败；让任务手动resolve或观察订阅建立更可靠。定时器调度有宿主误差，测试金额或消息协议也不应依赖墙上时间。当前领域用例直接比较值，生命周期用例注入受控定时器，层次不同但证据明确。

## 故障与验收

模块解析失败先检查workspace是否安装和包exports，而不是在测试里改相对路径绕过声明。进程不退出先查计时器、服务和监听，不直接强制退出掩盖泄漏。断言通过只覆盖被验证输入，不能宣传整个应用无错误。

练习给任务store增加一个不存在编号的失败断言，解释它为什么比再测一次正常新增更有价值。验收提交固定版本、聚焦与完整运行结果、故意错误能失败的记录，并说明Node、jsdom、真实浏览器各能证明什么。测试配置的价值是产生可重复证据，不能用测试数量代替行为范围。

[上一课](./35-Husky提交钩子.md) · [下一课](./42-测试隔离与Mock.md) · [阶段目录](./index.md)
