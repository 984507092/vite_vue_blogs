---
title: "Revalidate：路径、标签与读到自己的写入"
description: "按当前API区分revalidatePath、revalidateTag和updateTag，避免把失效当数据库提交。"
track: nextjs
stage: 04-服务与安全
order: 20
date: 2026-12-04
sources:
  - https://nextjs.org/docs/app/api-reference/functions/revalidateTag
  - https://nextjs.org/docs/app/api-reference/functions/revalidatePath
  - https://nextjs.org/docs/app/api-reference/functions/updateTag
---

<MechanismDiagram id="nextjs-cache-invalidation" title="Next缓存与失效不是数据库事务" />

**读图：** 权威数据先完成写入，之后按需要失效路径或数据标签，再由后续读取取得结果。revalidatePath针对路由，revalidateTag带max通常允许陈旧同时重验证，updateTag仅在Server Action中提供读到自身写入的立即过期语义。客户端刷新不自动删除所有数据缓存，数据库提交与各层失效也不是一项原子事务。

# Revalidate：路径、标签与读到自己的写入

保存成功后调用revalidatePath，是否意味着数据库与所有缓存原子更新？前置是缓存层与变更。本课按Next16.5.0官方接口区分路径失效、标签重验证和读到自己的写入，重点是调用位置、作用范围与陈旧窗口。

## 先提交权威数据

失效函数不负责数据库写入，也不回滚已提交操作。项目Action先完成仓库写入，再revalidatePath('/notes')和详情路径，然后redirect。若写失败，不应先提示成功；若失效失败，权威数据可能已经改变，重试需要考虑结果未知和版本。

本项目文件写入有revision保护，但没有完整幂等操作账本。用户重复提交可能创建两篇新笔记，不能因为用了Action就自动“恰好一次”。缓存与业务事务分别设计，测试分别证明。

## revalidatePath针对路由

revalidatePath使指定路径相关缓存失效，Server Action与Route Handler调用的可见刷新时机不同。Action可与当前交互返回更新，Handler通常标记以后访问时重验证，不会主动向每个打开标签页推送页面。

具体路径与路径模式有不同参数要求，布局范围还会影响后代。不要把输入URL直接交给失效函数，应该从可信路由模板构造；否则用户可以触发不必要的大范围重建或失效风暴。

## 项目中的真实变更顺序

查看app/actions.ts，核心结构是：

```text
requireUser
→ verifyActionOrigin
→ parseNoteInput / parseRevision
→ repository.update(owner, id, revision, fields)
→ revalidatePath('/notes')
→ revalidatePath('/notes/' + id)
→ redirect('/notes/' + id)
```

启动项目编辑笔记，浏览器详情显示新revision；再刷新确认持久化。这个实验能验证当前路径与动态读取结果，不证明所有跨实例缓存和外部CDN已被同步清理。HTTP接口测试则另验证revision冲突和实际数据。

## revalidateTag按数据关联

标签可以让多个页面共享的数据一起失效。当前推荐revalidateTag(tag,'max')使用stale-while-revalidate语义：后续请求可先得到旧数据，同时触发后台更新。调用并不立即批量重算所有页面，访问触发与允许陈旧时间由profile规则决定。

不传第二参数的旧立即过期形式已被标记弃用，应按当前文档迁移。需要阻塞新鲜读取的特定场景，可选相应expire配置；不能把'max'误讲成“用户下一次必然看到最新”。本课不写一个旧签名假装跨版本通用。

## updateTag服务读写一致体验

updateTag只能在Server Action中使用，立即过期对应标签，使下一次读取等待新结果，适合read-your-own-writes。它不是Route Handler通用API；在其他入口使用revalidateTag并按要求选择策略。精确使用范围见[updateTag](https://nextjs.org/docs/app/api-reference/functions/updateTag)，路径入口差异见[revalidatePath](https://nextjs.org/docs/app/api-reference/functions/revalidatePath)。

标签仍不等于权限。把Alice和Bob的私有视图打同一共享数据键，再用不同tag，并不能修复缓存键泄漏。请求身份、数据选择和缓存范围要先正确，失效只是维护新鲜度。

## 失效与客户端refresh

router.refresh请求当前路由的新服务器结果，但不自动删除所有Data Cache；revalidate函数也不等于浏览器完整刷新。若底层读取仍命中旧缓存，refresh可能仍得到旧数据。先判断要更新的是哪一层，不把名字当万能“刷新”。

页面打开很久后他人修改，是否实时更新还需订阅、轮询或用户操作，失效API不会自动成为消息系统。对生产部署的CDN与多服务器，还要确认框架支持和共享协调，不以本机一条路由成功作为全局一致证明。

## 练习与验收

画出写入、提交、失效、下一次读取四个时点，说明每一步失败时权威状态。比较路径与标签的目标，解释'max'为何可能返回旧数据，updateTag为何限定Action。验收应引用当前版本官方签名，并把项目动态读取验收与共享缓存实验分开报告。

官方资料核验日 2026-12-04。[官方参考](https://nextjs.org/docs/app/api-reference/functions/revalidateTag) · [阶段](./index.md) · [路线](../index.md)。

[上一课：缓存：明确版本与Cache Components开关](./19-缓存模型.md) · [下一课：Route Handler：HTTP输入输出契约](./21-RouteHandler.md)
