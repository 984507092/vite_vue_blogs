---
title: "Assets：public、图片与字体"
description: "为静态资源规划路径、尺寸和缓存，限制远程图片并避免构建依赖外网字体。"
track: nextjs
stage: 05-界面与工程
order: 26
date: 2026-12-04
sources:
  - https://nextjs.org/docs/app/getting-started/images
---

# Assets：public、图片与字体

public目录、import图片和next/image都能显示图，差别不只是路径长短。前置是URL与浏览器布局。本课围绕资源归属、尺寸、缓存和构建网络，避免图片布局跳动、任意远程代理和在线字体使离线构建失败。

## public映射公开URL

public里的文件以站点根路径公开，不能放密钥或私有笔记。public/example.png通常通过/example.png访问，而不是/public/example.png。这是浏览器URL，不是服务器磁盘绝对路径；Windows盘符不能直接成为页面src。

源码import资源与public直达有不同构建处理，静态导入可能提供尺寸等信息。部署basePath或CDN时要按实际配置验证路径，不要只在根目录localhost成功就认为子目录也可用。

## 图片布局要知道尺寸

浏览器在图片下载前需要预留空间，否则内容可能跳动。next/image提供尺寸、响应式和优化能力，但不是所有输入都自动正确。width/height表达比例与基础尺寸，fill需要合适定位父容器，sizes决定响应式选择。

下面是本地文件存在时可运行的页面结构；先将你有权使用的cover.png放public，不能用缺文件占位冒充已完成：

```tsx
import Image from 'next/image';
export default function CoverPage() {
  return <figure>
    <Image src="/cover.png" alt="知识笔记封面" width={640} height={360} sizes="(max-width: 700px) 100vw, 640px" />
    <figcaption>为图片预留明确比例，避免载入后挤动内容。</figcaption>
  </figure>;
}
```

本课程项目UI主要用文字与CSS，不依赖这张封面。图片示例是独立实验，需提供真实文件再验收网络与尺寸。alt描述内容意义，纯装饰图才用空替代文字，不重复文件名。

## 远程图片与服务器代理

允许远程图片时应限制remotePatterns的协议、域名和路径，而不是任意用户URL都交服务器优化。服务器替用户取图涉及网络信任边界，不能把图片格式当无风险。响应类型、体积和来源都需要控制。

签名私有图片URL还涉及过期与缓存，不能随意公开代理。授权应在生成链接与读取资源处明确，Next Image不会替你决定谁有权看某份文件。外部图不可用时需要有可理解替代，不永久破布局。

## 字体与离线构建

next/font可优化字体加载，但远程字体引入可能需要构建阶段联网。为了可重复，本项目使用系统字体栈，没有下载外部字体。若使用local字体，保存有授权的文件并记录来源，资源体积与字符覆盖都要评估。

中文字体文件可能很大，不能为了一个标题无差别嵌入整套。子集、回退与布局变化需要真实设备测试。字体优化不自动保证首屏更快，网络条件、缓存与渲染阻塞仍要量测。

## 缓存与文件更新

静态资源可缓存，指纹文件适合长期复用；固定名字替换内容时，浏览器和CDN可能保留旧版。应用产物与public资源需要共同部署，不能只上传HTML。公开缓存与私有内容严格区分。

下载ZIP也是公开资源，打包脚本排除node_modules、.next、.data和环境秘密。用户从站点下载应拿到源码与lock，不拿到作者本地笔记和生成缓存。资源治理既是性能也是信息边界。

## 故障与练习

检查404、错误尺寸、远程域名拒绝和字体加载失败，不只看截图“有一张图”。浏览器Network核对实际请求路径，布局工具看是否预留比例；生产构建还要验证不依赖意外外网。

练习用真实本地图完成页面，再将文件名改错确认替代行为。列出public允许存什么、不允许存什么。验收能解释URL映射、尺寸与sizes、远程白名单和构建字体来源，不把next/image当全能性能与权限保证。

官方资料核验日 2026-12-04。[官方参考](https://nextjs.org/docs/app/getting-started/images) · [阶段](./index.md) · [路线](../index.md)。

[上一课：Metadata：页面标题与公开信息](./25-metadata元数据.md) · [下一课：CSS：全局外壳与局部模块](./27-CSS样式.md)
