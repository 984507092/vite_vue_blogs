---
title: "文件 Promise 读写：await、错误与资源所有权"
description: "用fs/promises完成真实JSON保存读取，区分顺序依赖、并发和损坏处理。"
track: "Node.js"
stage: "09-数据与IO基础"
order: 60
date: 2026-12-04
sources:
  - https://nodejs.org/docs/latest-v24.x/api/fs.html
---

# 文件 Promise 读写：await、错误与资源所有权

## 本课目标

前置回调文件与Promise。node:fs/promises把完成结果交给Promise，await让当前函数按清楚顺序组织，try/catch处理拒绝。它减少回调嵌套，不让磁盘更可靠，也不自动把每个JS计算放线程。读、解码、解析、验证与写入仍是不同步骤。

文件API返回承诺必须等待或返回给上层。只调用saveJson而不await就打印成功，可能在真正写入前响应用户；失败也可能无人捕获。请求边界等待提交，脚本边界设置退出码，资源拥有者清理，职责明确后语法才发挥价值。

## 完整可运行流程

保存file-promise.mjs：

```js
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const directory=await mkdtemp(join(tmpdir(),'promise-file-'));
try{
  const nested=join(directory,'data');
  await mkdir(nested,{recursive:true});
  const file=join(nested,'notes.json');
  await writeFile(file,JSON.stringify([{id:'1',title:'Promise文件'}]),'utf8');
  const text=await readFile(file,'utf8');
  const notes=JSON.parse(text);
  if(!Array.isArray(notes)||notes.some(note=>typeof note.title!=='string')){
    throw new TypeError('笔记结构错误');
  }
  console.log(notes[0].title);
  const [first,second]=await Promise.all([
    readFile(file,'utf8'),
    readFile(file,'utf8')
  ]);
  console.log(first===second);
}finally{
  await rm(directory,{recursive:true,force:true});
}
```

执行node file-promise.mjs，预期标题和true。写后读有依赖必须串行，两次只读互不依赖可一起开始；Promise.all只收集结果不自动复制线程。目录和文件均实验拥有，finally等待清理，进程不会提前宣布全部完成。

## 读取缺失与读取损坏不能同样处理

ENOENT可以在首次运行时初始化，权限、目录错误、坏JSON与结构坏应拒绝并保护原文件。捕获所有异常返回空数组，会让下一次保存覆盖旧资料，尤其用户以为只是没有笔记。判断错误类别，保留原原因，再在HTTP层转受控状态。

JSON.parse成功不证明每个字段合法，测试要包含数组中数字、缺标题与错误类型。保存前也有序列化失败，BigInt和循环对象可能还没到文件系统就抛错。日志记录阶段和路径的安全部分，不打印全文和秘密。

## Promise组合的边界

大量文件同时readFile会保留很多完整内容，异步并不限制内存；大文件用流，批处理设并发上限。并发写同一个文件不安全，即使每个Promise都成功也可能最后覆盖，复合读改写需要统一队列。上面的两次只读对照不应被推广成并发写建议。

文件句柄若用open显式取得，使用后在finally关闭；便利readFile内部管理句柄，不表示你所有资源都不用管。取消支持依具体API，信号中断不一定撤销已发生部分写入，错误恢复仍需临时文件与发布策略。

## 练习与验收

把第二次读取改不存在，Promise.all拒绝但另一项可能已完成，不自动撤销；记录这个事实。再让内容变坏，确认是解析失败而非空数组，文件不被重写。用基础项目saveJson/loadJson复现中文重开，测试只验证正常保存，不称原子仓库。

验收能解释await等待什么、何时可以并发、谁清理资源和哪些错误不应吞。Promise是组合完成关系的工具，不是可靠存储的全部实现；已有原子写与仓库课进一步提供一致性边界。

## 返回整条链，才能让上层正确等待

辅助函数内部若启动写入却没有return或await，调用者等到的只是辅助函数结束，不是真正保存。错误也可能脱离边界。每个函数说明它完成到哪里，返回真实承诺，不让日志“已保存”先于文件写入。

同时等待独立读取时，某项拒绝不自动取消其他项；已完成结果也不会回滚。需要逐项报告可用全量结果收集，需要整体取消则API支持信号并传递。不同政策用明确代码，不把一个组合函数当万能事务。

练习为saveJson加一层包装，先故意漏返回，观察调用者状态，再修复。测试用明确控制通知而不是随机睡眠。验收能沿调用链指出每层等待对象，知道异步可组合也仍可能被错误包装破坏。

## 继续学习

[上一课](./16-文件回调读写.md) · [本阶段](./index.md) · [路线总览](../index.md) · [下一课](./18-流式文件读写.md)

