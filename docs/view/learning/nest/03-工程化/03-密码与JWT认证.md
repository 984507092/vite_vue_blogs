---
title: "密码与 JWT 认证"
description: "使用随机salt加scrypt存储密码，签名短期JWT并验证算法、过期和主体。"
track: "NestJS"
stage: "03-工程化"
order: 15
date: 2026-12-04
sources:
  - https://docs.nestjs.com/security/authentication.md
  - https://nodejs.org/docs/latest-v24.x/api/crypto.html
---

# 密码与 JWT 认证

<MechanismDiagram id="nest-resource-authorization" title="授权链：可信主体、动作策略与资源范围同时成立" />

**读图：** 请求先验证凭证得到可信主体，再确认当前租户成员关系和动作策略；查询时继续把 owner 或 tenant 条件带入数据库。右列拒绝出口分别代表身份无效、动作禁止或资源不在授权范围。箭头表示授权证据的建立顺序，不把客户端 ownerId、角色头或猜到资源 ID 当证据。RBAC 给动作权限，ABAC 还可检查资源状态和关系，缓存与后台任务也必须保留同一范围。

## 目标与前置

掌握DTO、Guard和数据库后，本课完成注册登录的核心链路。密码不能明文、Base64或快速SHA256保存；数据库泄露后快速哈希容易被穷举。路线使用Node内置异步scrypt、每个密码随机salt与固定长度结果。

JWT是签名凭证，签名防篡改不隐藏payload。不要把密码、敏感正文或秘密塞进JWT。项目HS256固定算法、subject为用户id、有效期1小时；没有刷新与撤销系统，边界要明确。

## 可运行密码实验

在示例根目录保存password-lab.mjs：

```js
import { randomBytes,scrypt,timingSafeEqual } from 'node:crypto';
function derive(password,salt) {
  return new Promise((resolve,reject)=>
    scrypt(password,salt,64,(error,key)=>error?reject(error):resolve(key))
  );
}
const password=process.argv[2]??'classroom-passphrase';
const salt=randomBytes(16).toString('hex');
const stored=await derive(password,salt);
const actual=await derive(password,salt);
console.log('salt长度：',salt.length);
console.log('验证：',timingSafeEqual(stored,actual));
console.log('错误密码：',timingSafeEqual(stored,await derive('incorrect',salt)));
```

运行 `node password-lab.mjs`，应为true与false，每次salt不同。真实项目保存salt:hash而不保存password，使用timingSafeEqual前验证长度一致。异步scrypt可避免同步加密直接长时间占据JS线程，但并发过多仍会压垮线程池，公开登录必须加限流和监控。

## 注册与登录项目链路

CredentialsDto规范化邮箱、检查邮箱格式与密码12—128字符。AuthService.register先派生密码，再用唯一email约束插入；冲突返回409。login查询用户，使用固定dummy派生处理不存在用户，给错误邮箱/密码同样401文案，降低直接枚举差异；不声称能消除所有计时差。

JwtService.sign产生sub；JwtAuthGuard.verifyAsync固定algorithms:['HS256']，验证后设置request.user.id。不能用decode替代verify，decode只是读payload。资源owner不能从Body或自报header取。

## 练习与验收

完整项目注册两个邮箱，正确密码200、错误密码401、重复邮箱409。检查响应只有accessToken/tokenType/expiresIn，不含hash。把token一处字符改掉，请求文章应401。

验收同时说明一小时token未过期前没有撤销能力，改密码也不会自动使既有token失效，本例无改密码接口。公开部署需TLS、注册登录限流、账号策略与密钥轮换；这些是后续演进，不能算已实现。

## 密码验证为什么需要慢函数和随机盐

攻击者若取得数据库，会离线尝试大量候选密码，快速摘要让每秒猜测数量很高。密码派生通过计算与内存成本降低尝试速度，随机盐让相同密码产生不同结果，减少预计算复用。盐不需要像密钥一样保密，但必须随机且随哈希保存；密码本身从不保存。

异步派生避免直接阻塞请求线程，却仍消耗线程池和内存。大量并发登录可能排队，因此公开服务需要限流、并发与监控。不能因为采用正确算法就认为暴力尝试问题完全解决，也不能随意把成本调到极大让正常用户无法登录。参数选择基于安全与资源实测。

比较结果需相同长度和受控方式，错误文案统一减少直接用户枚举。不存在用户仍做一次派生可以降低明显时间差，但网络、数据库和其他路径仍可能产生差异，不能宣传绝对无侧信道。注册重复邮箱的产品提示也要明确隐私取舍。

## JWT的签名与内容

签名证明内容未被未持钥者篡改，不加密载荷。用户可读其中主体、时间等字段，所以不放密码、私人正文或秘密。验证应限制算法、校验过期并检查必要主体；只解码不验证等于信任用户自报身份。密钥来自服务器配置，不接受请求指定。

有效期控制凭证最长使用时间，但不自动提供撤销。当前一小时token在过期前仍可用，改密码或退出若没有版本/撤销机制不会自动失效。项目没有刷新、设备管理与密码修改接口，文档要准确，不能把登录成功称为完整账号安全闭环。

应用token与供应商key不同，模型key只供服务器调用外部服务，不当作用户凭证。后续AI接口可以复用JWT Guard得到用户标识，工具依旧按标识受权，不能让模型携带或选择身份。

## 注册竞争与唯一约束

先查邮箱不存在再插入会有竞争，两请求可能同时通过；数据库唯一约束才是最终保护。应用捕获明确冲突并返回合理状态，不能把所有数据库错误都解释为邮箱重复。密码派生在插入前完成，失败不产生半个用户；日志不记录原始密码或哈希。

邮箱规范化规则要一致，用相同策略注册和登录。不要随意修改密码空格，用户可能有意使用；长度按当前政策检查，错误不回显密码。账户恢复和验证邮箱属于后续能力，不通过一个格式验证就声称邮箱归属已确认。

## 传输、存储与浏览器边界

凭证在明文网络可被窃取，正式服务需要加密传输。浏览器存储方式影响脚本攻击与跨站请求风险，应按产品设计，不把某个教学Bearer方案推广为所有场景最安全。客户端只保留必要信息，服务端每次验证，不因为前端显示登录就放行。

密钥轮换要考虑旧token与多实例；泄露后只改文件不一定让所有实例马上生效。启动读取时刻、发布顺序和撤销政策都应写清。不要将真实密钥提交或截图，测试使用专用值与隔离数据库。

## 练习与验收

注册两用户，验证相同密码哈希不同；错误密码与不存在邮箱都失败，响应无哈希。篡改token、过期token、错误算法或主体缺失均拒绝；重复注册由唯一约束保护。测试可用短期签发或受控时钟，不靠长时间睡眠。

验收能解释密码存储、签名认证、资源授权与账号恢复四个不同领域，准确指出当前实现与未实现。算法名不是安全证明，完整数据流和失败路径才是。

## 继续学习

[上一课](../03-工程化/02-迁移索引与事务.md) · [路线索引](../index.md) · [本阶段](./index.md) · [下一课](../03-工程化/04-资源归属与越权防护.md)

