---
title: Vite配置与插件：虚拟模块及开发接入
description: 实际实现resolveId、load和configureServer，明确开发与构建钩子差异。
track: engineering
stage: 02-构建工具
order: 12
date: 2026-12-04
sources:
  - https://vite.dev/guide/api-plugin
  - https://vite.dev/config/
---

<MechanismDiagram id="engineering-hmr-acceptance" title="HMR：从文件变化到接受或重载" />

**读图：** 左列先记录文件变化、模块失效与导入者追踪，再通知客户端。右列以 Vite 更新为例：找到接受边界后调用旧模块的 dispose，读取新模块，再由接受回调应用新导出与兼容状态；缺少可接受路径或应用失败时可回退重载。其他工具和框架的具体生命周期需独立核对。虚线表示失败分支，页面显示更新不证明所有旧资源都已释放。

# Vite配置与插件：虚拟模块及开发接入

## 配置在谁的环境执行

前置是Vite开发生产机制。配置文件由Node侧工具加载，不在浏览器执行；里面可以读取本地路径和构建选项，却不能直接访问页面DOM。项目使用vite.config.mjs与defineConfig，插件返回带name和钩子的对象。defineConfig帮助表达配置接口，不会自动校验任意业务字段或把所有插件转成浏览器代码。

插件可以解析模块说明符、提供模块内容、转换源码、接入开发服务或处理输出，但各阶段不是全部通用。开发时不存在完整生产输出流程，某些输出钩子只在build运行。插件若依赖生成bundle的阶段，就不能假定每次源码请求都会执行同样逻辑。

## 一个可运行的虚拟模块

下载 [实验室](/learning/build-tool-lab.zip)，vite.config.mjs已经包含coursePlugin。其模块核心如下，解析公开ID后使用内部ID提供源码：

```js
export function virtualCourse() {
  const publicId = 'virtual:course';
  const internalId = '\0' + publicId;
  return {
    name: 'course-virtual-module',
    resolveId(id) { if (id === publicId) return internalId; },
    load(id) { if (id === internalId) return 'export const name = "工程化课程";'; },
  };
}
console.log(virtualCourse().resolveId('virtual:course').charCodeAt(0));
```

单独保存运行最后输出零，表示内部ID前有空字符前缀。真正交给Vite时，resolveId把外部可读的名字转换成内部模块身份，load再返回合法JS模块。前缀是工具协议中的内部区分方式，不是让浏览器直接请求含空字符的原始URL；服务会处理其传输表示。

配套测试通过Vite的模块加载实际取得name，避免只调用两个普通函数就宣称插件整合成功。虚拟模块适合编译期生成的有限配置或清单，不应塞入服务端密钥；模块最终若进入浏览器图，内容就是前端可读数据。

## 开发服务钩子与运行范围

项目configureServer注册 `/__lab/health` 中间件，返回开发状态JSON。执行 `npm run dev` 后访问该路径应看到status为ok。它只在开发服务生效，build输出不会自动包含一个HTTP后端；生产需要单独部署服务，不能拿开发钩子当业务API。

中间件注册时应限定路径、方法与输入预算，避免吞掉其他请求。需要继续处理则调用next，需要结束则明确end；同一个响应不能既结束又继续交给后续中间件。资源监听和定时器必须跟服务关闭释放，不能让热重载反复注册而不清理。

## 转换钩子和顺序

transform按模块内容处理，应先用id过滤目标，避免每个依赖都做昂贵AST解析。返回code时必要时提供map，保留调试链；未命中返回空结果，不修改所有文件。插件顺序与enforce等控制有关，框架插件与普通JS转换先后会影响输入格式，不能凭数组位置概括完整生命周期。

Vite兼容许多Rollup风格钩子，但不同版本、环境与插件API有差异。Vite8的Rolldown链和旧Rollup生态并非每个内部假设都完全相同，使用公开钩子并运行dev/build两种验收，才能确认插件实际适用。不要直接复制Webpack Plugin类期待它工作。

## 排查与练习

虚拟模块找不到先检查resolveId是否命中，拿到空模块查load的内部ID，生产缺结果查插件apply范围。输出旧内容查缓存与watch输入，调试时记录id但避免把含令牌URL写日志。将插件拆成可测试工厂，配置只负责组合，能减少环境依赖。

练习增加一个只含公开字段的虚拟版本信息模块，同时验证开发加载和生产构建；给健康端点加明确GET检查，确认其他路径继续处理。验收提交实际请求、模块导出及关闭结果，解释解析、加载、转换与服务中间件四种钩子分别负责哪一步。

[阶段目录](./index.md) · [工程化路线](../index.md)

[上一课：Vite开发与生产：按需模块和Rolldown构建](./11-Vite开发生产机制.md) · [下一课：HMR：模块失效、接受边界与清理](./13-HMR热模块替换.md)
