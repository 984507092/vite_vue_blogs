---
title: 测试隔离与Mock：替身、时钟与资源归属
description: 用真实store和受控调度验证隔离，区分clear、reset、restore及模块替身边界。
track: engineering
stage: 04-测试与质量
order: 42
date: 2026-12-04
sources:
  - https://vitest.dev/guide/mocking.html
  - https://vitest.dev/api/vi.html
---

# 测试隔离与Mock：替身、时钟与资源归属

## 为什么一项测试不能影响下一项

前置是Vitest配置与Promise。目标是让每项测试自己拥有状态、替身和资源，执行顺序改变仍能得到同一结果。共享模块里的数组、全局监听、未恢复假时钟和未关闭服务器都可能泄漏。将maxWorkers改为一，只是改变调度，不会替你清理这些对象。

优先让领域对象通过工厂创建，外部依赖通过小接口传入。测试可以替换时钟或发送器，却保留数据校验与状态转换真实运行。若把所有业务方法都mock成期望值，绿色结果只说明替身按脚本返回，不能证明被教的机制。替身应位于不稳定边界，并在报告里写清替掉了哪一层。

## 几种清理不能互相代替

clear清调用历史，reset还会改变mock实现，restore用于还原被spy替换的原属性。恢复计时器是另一项useRealTimers；关闭DOM窗口和应用监听也不是restoreAllMocks自动包办。模块缓存与mock工厂还存在导入时机，静态import早于普通执行，不能简单把vi.mock看成函数写在哪就从哪之后生效。

本项目配置restoreMocks与clearMocks减少遗漏，同时测试仍在afterEach恢复假时钟。自动选项不是免除理解：若测试自己创建Interval，它的拥有者仍应清理。尤其在浏览器组件卸载课中，判断计时器集合归零比测试结束后强行清全部更能说明组件真的释放了资源。

## 完整可运行实验

下载[工作台](/learning/engineering-workspace.zip)，安装后运行`pnpm exec vitest run test/isolation.test.mjs --maxWorkers=1`。实际文件如下，第一项用真实store，第二项只替换时钟。

```js
import { afterEach, expect, it, vi } from 'vitest'
import { createTaskStore } from '@eng/domain'
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })
it('uses fresh state', () => {
  const first = createTaskStore()
  first.add('only first')
  expect(createTaskStore().snapshot()).toEqual([])
})
it('advances owned scheduling', async () => {
  vi.useFakeTimers()
  const callback = vi.fn()
  setTimeout(callback, 50)
  await vi.advanceTimersByTimeAsync(49)
  expect(callback).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(1)
  expect(callback).toHaveBeenCalledTimes(1)
})
```

预期新store为空，49毫秒未调用、再推进1毫秒调用一次。这是虚拟时钟中的确定规则，不是证明真实浏览器50毫秒准确执行。异步推进帮助处理计时回调产生的Promise，但不应靠无限runAllTimers消耗一个周期任务，Interval会持续安排下一轮。

## 让替身证明边界

test/lifecycle.test.mjs用受控setInterval集合替换真实时钟，同时使用真实子应用DOM和状态store。mount后集合一项，unmount后归零，hash监听被准确移除，重新挂载仍只有一项。这个断言会发现忘记clearInterval的实现，而不是在afterEach统一清理后误报组件卸载正确。

消息测试不用mock解析器，真实验证origin、source、版本与字段。网络浏览器行为则仍需真实页面验收；jsdom没有证明qiankun脚本装载、CSS重写或跨源浏览器策略。把测试环境能证明的事实缩小到准确范围，反而更容易找到下一层应该补什么。

## 常见故障与取舍

测试单独过、一起失败，优先检查全局状态与时间，而不是增加sleep。spy对象被提前解构后，旧引用可能继续指向原函数；模块mock要考虑导入缓存，不要不理解就resetModules清掉一切。过度重置会让测试与生产模块生命周期差别更大。

真实数据库或网络契约不适合仅用mock报告通过，可以在集成层使用隔离服务；本工作台没有引入数据库，所以不假称具备存储恢复测试。没有外部依赖的纯函数也不需要为了使用mock而多套一层抽象。

练习在生命周期副本中故意省略定时器清理，确认断言失败后恢复；再解释如果测试自己偷偷清理，为何发现不了错误。验收说明每项替身、恢复策略、仍真实运行的逻辑和未覆盖浏览器层。替身是控制变量的工具，不是让所有结果都按期望脚本演出的捷径。

[上一课](./41-Vitest运行与配置.md) · [下一课](./43-覆盖率与质量.md) · [阶段目录](./index.md)
