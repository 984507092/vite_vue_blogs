---
title: "Metadata：页面标题与公开信息"
description: "使用静态与动态元数据表达页面，不把私有正文泄漏给公共预览。"
track: nextjs
stage: 05-界面与工程
order: 25
date: 2026-12-04
sources:
  - https://nextjs.org/docs/app/getting-started/metadata-and-og-images
---

# Metadata：页面标题与公开信息

浏览器标签标题、搜索摘要和分享预览并不是正文里一个h1就能全部表达。前置是layout和页面公开范围。本课使用Metadata API组织标题与描述，区分静态元数据、按参数生成和文件约定，并防止私有标题在公共预览中泄漏。

## metadata属于文档描述

Next可在Server layout或page导出metadata，框架合成相应head信息。根布局提供默认标题与模板，页面提供局部标题。它不是Client组件状态，也不应在按钮点击后随意修改多个重复title标签来绕过框架约定。

项目根metadata定义Knowledge Notes品牌、描述与robots，登录、列表和编辑页有各自标题。私有详情使用通用“笔记详情”，不把每篇私有标题放公开社交预览。页面正文在授权后读取，metadata也要遵守同样信息边界。

## 完整静态例子

下面放在app/about/page.tsx，启动dev访问/about并查看文档head：

```tsx
import type { Metadata } from 'next';
export const metadata: Metadata = {
  title: '关于学习笔记',
  description: '用可运行例子理解Next.js应用边界。',
};
export default function AboutPage() {
  return <article><h1>关于学习笔记</h1><p>元数据与正文各有职责。</p></article>;
}
```

预期浏览器标签使用根模板组合的标题，正文h1保持语义。TypeScript帮助字段拼写，不验证描述是否真实或是否含敏感信息。一个好标题应让读者识别页面，而不是把营销关键词无限塞进去。

## 动态元数据与数据读取

generateMetadata可按params读取公开内容并生成标题。锁定版本params要await，权限和失败也要处理。不要在生成metadata时绕过页面授权直接读取任意记录，也不要为每个请求重复昂贵数据库查询而不考虑相应去重。

同一页面不能随意同时导出互相冲突的静态metadata与动态函数。静态公开资料适合构建生成，用户私有工作台通常用通用描述更简单。SSR不保证爬虫一定按你预期执行脚本，应以实际head和部署行为核验。

## metadataBase与部署

需要绝对URL的开放图或canonical应基于真实公开源。本项目metadataBase是本机教学地址，正式部署必须改为实际站点，不能把localhost链接发给外部分享。代理Host不应直接未经验证变成canonical，避免错误域名或头部注入。

basePath与资源路径、语言版本也需要一致。不要把Windows磁盘路径写入metadata，浏览器需要URL。多环境构建时区分运行时和构建时配置，生成的公共链接应可追踪。

## 文件约定和资源

favicon、opengraph-image、robots与sitemap有相应文件约定。静态图片应有合适尺寸与内容，不能只生成空占位让路由存在。私有笔记不应被加入公开sitemap，robots noindex也不是权限保护，它只是一种索引建议。

开放图生成若读取用户内容，应考虑授权与缓存公开性。即使页面本人看得到，外部社交抓取也未必带会话；不要为了分享效果把私有正文公开缓存。产品需要分享时，应建立明确分享授权和可撤销链接。

## 可访问与内容一致性

metadata不能替代页面可见标题、导航和说明。屏幕阅读器仍依赖正文层级，浏览器标签有助多个页面辨认。标题、h1和实际任务应关联，不让错误页继续显示“保存成功”。

动态表单校验错误不必每次改整页标题来制造通知，使用局部alert更明确。文档级元数据与交互级状态职责分开，UI更稳定，SEO也不会被用来掩盖错误反馈。

## 练习与验收

为公开about页面加metadata，检查head与标签；为私有详情确认不输出正文或访问令牌。分别记录直接请求和站内导航后的标题。验收能说明根模板、页面覆盖、动态读取与分享URL来源，知道noindex不等于鉴权。

官方资料核验日 2026-12-04。[官方参考](https://nextjs.org/docs/app/getting-started/metadata-and-og-images) · [阶段](./index.md) · [路线](../index.md)。

[上一课：安全：输入、输出、CSRF与密钥](../04-服务与安全/24-安全边界.md) · [下一课：Assets：public、图片与字体](./26-assets资源.md)
