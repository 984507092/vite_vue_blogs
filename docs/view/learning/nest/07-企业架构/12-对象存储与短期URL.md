---
title: "对象存储：受权对象键与短期上传URL"
description: "通过独立可运行实验掌握对象存储与失败边界。"
track: "NestJS"
stage: "07-企业架构"
order: 46
date: 2026-12-04
sources:
  - https://docs.aws.amazon.com/AmazonS3/latest/userguide/PresignedUrlUploadObject.html
  - https://docs.nestjs.com/providers.md
---

# 对象存储：受权对象键与短期上传 URL

## 目标与前置

前置路径、上传限额和资源归属。本课学习把文件字节放对象存储，数据库保存元数据与归属。对象键不是本地路径，也不是客户端任意文件名；服务器生成带租户与随机标识的键，原名仅展示。短期签名URL让浏览器直接上传，但URL本身是临时凭证，不能公开日志。

下载包labs/object-storage提供独立SDK实验，npm ci、npm test默认只本地计算签名，检查键和60秒过期，不请求网络。它不是上传成功证据；真实模式需自己隔离测试桶的服务器环境，并按README明确打开，可能覆盖固定教学对象。

## 可复制签名核心

```js
import {S3Client,PutObjectCommand} from '@aws-sdk/client-s3';
import {getSignedUrl} from '@aws-sdk/s3-request-presigner';
const client=new S3Client({
  region:process.env.STORAGE_REGION,
  endpoint:process.env.STORAGE_ENDPOINT,
  credentials:{
    accessKeyId:process.env.STORAGE_ACCESS_KEY,
    secretAccessKey:process.env.STORAGE_SECRET_KEY
  }
});
const command=new PutObjectCommand({
  Bucket:process.env.STORAGE_BUCKET,
  Key:'tenants/team-a/uploads/lesson.txt',
  ContentType:'text/plain'
});
const url=await getSignedUrl(client,command,{expiresIn:60});
client.destroy();
```

完整lab含离线fixture和断言，避免缺真实凭证也能理解机制。签名本地生成不代表桶存在、跨域正确或实际上传许可；真实PUT后还要服务端检查对象，再把业务状态置ready。不能用户说传完了就信。

## 上传链路的状态

先认证与配额，创建pending元数据并生成受控键，发短期URL，浏览器上传，服务器校验大小、类型、校验值和归属，最后ready。失败或过期清理pending对象，避免孤儿和费用。数据库事务不能原子包住对象存储PUT，删除与重试需要状态机和幂等，不能声称一行SDK调用完成一致性。

签名约束取决于具体存储与请求形式。声明ContentType不等于验证内容，客户端仍可能上传恶意文件；大小上限需要策略或事后校验与隔离扫描。复杂多段上传还需创建、分片签名、完成和中止流程，本课未实现，不把简单PUT称全部业务文件方案。

## 资源授权与下载

下载前查询元数据tenant/owner，决定是否发短期GET URL，不能只凭对象键。公共桶会绕过应用权限，私人资料默认不公开。URL泄露在有效期内可被使用，过期不是即时撤销，敏感动作可走代理或更短策略。日志不打印完整签名查询串。

文件名与类型展示要防脚本与嗅探，下载设置适当内容处置。对象存储不自动防恶意内容，浏览器渲染HTML与PDF有不同风险。密钥只留服务器，浏览器拿短期受限能力，不拿长期主凭证。

## 兼容性和真实验收

S3兼容服务在签名、路径风格、区域和头部支持上有差异，配置endpoint不保证全部一致。真实验收包括上传、读取、过期拒绝、跨用户拒绝、大小超限和删除清理，不能只看SDK返回URL。外部服务未配置时明确未执行，离线签名测试仍有自己的价值。

## 练习与验收

在隔离桶上传短文本，再按受权下载核对内容；让URL过期后失败，另一用户不能为同键获取新URL。为pending超时设计清理任务与幂等删除。验收能解释字节、元数据、签名能力和业务状态四层，知道对象存储不是一个可以随意拼接的公开文件夹。

## 清理与删除是另一条可靠链路

数据库删除元数据与对象删除跨系统，任何一步失败都可能留下孤儿或失去引用。可先标删除中、提交待删任务，再幂等删除对象并完成状态；任务重试使用稳定键。不要先丢掉唯一对象引用后才尝试清理，失败就无法调查。

短期URL在有效期内可重用，若同键PUT可能覆盖，服务器键应随机且与上传尝试绑定，完成后不再开放新签名。固定教学键仅供隔离桶实验，真实业务不能照搬。校验值和大小在完成确认时核对，防客户端伪报。

练习上传后故意让元数据确认失败，设计过期清理；删除对象返回已不存在应视为幂等成功。验收不仅是一次PUT，还包括权限、过期、确认和清理，离线签名不替代这些云端证据。

## 继续学习

[上一课](../07-企业架构/11-定时任务与唯一执行.md) · [本阶段](./index.md) · [路线总览](../index.md) · [下一课](<../06-AI Chat与Agent/01-ModelProvider与AI架构.md>)

