---
title: CRUD 与版本冲突
description: 把CRUD 与版本冲突的原理、完整项目和失败验收串起来。
---

# CRUD 与版本冲突

<MechanismDiagram id="fullstack-optimistic-update" title="版本条件更新：拒绝迟到的旧表单" />

**读图：** 甲乙读取同一资源的版本一，甲先以 id、owner 和 version=1 作为条件写入，并原子地递增版本。乙稍后仍用版本一保存时，条件已不匹配，更新零行；服务端区分资源不存在、无权访问与版本冲突后返回合适契约。前端应保留草稿并让用户重新读取或合并，不能静默覆盖，也不能在收到409后自动把版本改新并盲目重试。

项目 ArticleRepository 提供创建、读取、更新、删除和列表。创建只接收允许字段，id 与 revision 由仓库生成；更新与删除需要调用者提供已读取的 revision。版本不匹配返回 conflict，让两个编辑者不会静默覆盖或删除彼此的新数据。

## 为什么需要 Result

更新可能失败于不存在、冲突、标题无效或状态无效。`Result<Article, Failure>` 把这些可预期分支放进调用契约，调用者必须检查 ok。网络和依赖异常仍可能抛出，不能把所有失败都塞成一个空对象。

运行测试先读 revision 一，再用旧版本更新失败，正确版本更新成功并递增。返回对象经过克隆，外部修改不会偷偷改变仓库。readonly id 只是静态保护，克隆解决实际引用隔离，两者职责不同。

## 数据库迁移

真实数据库应在同一条件更新里判断 id、owner 或 tenant 与 revision，例如 where 条件或事务锁。先查版本再无条件写仍有竞争窗口。内存单进程测试不能证明多进程数据库行为，需要实际集成测试。

删除使用 remove(id, revision)：不存在返回 not-found，旧版本返回 conflict，只有当前版本匹配才删除并返回成功。重复删除明确返回 not-found，不把它伪装成首次成功；HTTP 层可以根据公开协议再选择幂等响应。权限与审计仍需真实业务接入，不能由版本号代替。

练习：让两个编辑者基于同一版本更新，验证只有一个成功，再设计冲突展示。验收包括禁止修改 id、错误状态运行拒绝与引用隔离，不只演示 happy path。

## 版本是一次条件写的证据

读取得到版本一，更新时带同版本，仓库比较当前版本再写并递增。另一个编辑者还拿旧版本会冲突，不静默覆盖。单进程内存方法同步完成，这个检查与写入没有等待间隔；真实数据库必须用条件更新或事务，不能先查再无条件写。

类型里的版本数字也需运行约束，外部输入先解析，仓库不是所有HTTP结构的替代验证层。预期失败用结果联合表达，不存在、冲突和字段无效各有含义；未知程序错误仍可能抛出，不能把所有异常吞成冲突。调用者只在成功分支用实体。

## 实际运行更新链

```ts
import { ArticleRepository } from './repository.js'
const repository = new ArticleRepository()
const initial = repository.create({ title: '草稿' })
const first = repository.update(initial.id, initial.revision, { title: '修改一' })
const stale = repository.update(initial.id, initial.revision, { title: '旧编辑' })
console.log(first.ok ? first.value.revision : first.error)
console.log(stale.ok ? stale.value.title : stale.error)
console.log(repository.get(initial.id)?.title)
```

预期版本二、冲突和修改一。冲突没有改变正文，客户端应提示重载、对比或合并，不无限重试覆盖。真实产品还要主体范围、审计与权限，本实验没有账号，不把版本保护说成授权。

## 可写投影与引用隔离

更新不再把patch整体展开，显式取title/status，防未类型调用方多传id覆盖实体。静态选择类型只能约束检查过的调用，JS对象仍可能带额外字段。返回克隆防外部修改内部Map，readonly又是另一层静态意图，两者不可替代。

创建、读取、更新、删除和列表已实现，测试覆盖旧版本不能删除、正确版本删除后不可读取、重复删除返回不存在与列表总数更新。它们构成单进程内存 CRUD 实验；没有账号、数据库与审计，不能宣传成完整生产业务安全。

练习两编辑者竞争、错误状态、外部快照修改和未知字段，保留成功与失败结果。验收能够解释单进程与数据库差异，知道何时数据已提交和哪些能力尚未实现。

[阶段目录](./index.md) · [TypeScript 路线](../index.md) · [项目下载](/learning/typescript-lab.zip)

[上一课](../05-完整项目/03-分页类型与校验.md) · [下一课](../05-完整项目/05-类型安全事件总线.md)

