---
title: "DTO 与全局验证：运行时拒绝多余字段和隐式转换"
description: "在SaaS订单真实应用中解释DTO 与全局验证，包含运行实验、失败路径和工程边界。"
track: "backend-business"
stage: "03-NestJS接口实战"
order: 2
date: 2026-12-07
sources:
  - https://docs.nestjs.com/techniques/validation
  - https://docs.nestjs.com/pipes
  - https://docs.nestjs.com/faq/request-lifecycle
---

# DTO 与全局验证：运行时拒绝多余字段和隐式转换

<MechanismDiagram id="saas-http-request-boundaries" title="订单请求的验证边界" />

**读图：** 沿左列向下读取一次受保护请求：先验证Bearer，再由SQLite成员关系确定tenant和角色，随后判断路由能力，读取有限JSON并验证结构，最后调用领域。右列展示拒绝和完成出口。认证或输入通过不意味着拥有对象，Service之后仍需检查归属、状态和版本；Nest的正文读取顺序是本项目关闭默认parser后的明确选择。

本课目标是明确TS类型与运行时校验的分工，解释嵌套items为何需要类转换，并通过真实请求证明字符串数字和越权字段被拒绝。前置是Module与DI。运行 `npm run build` 后，本课JS例子可在实验包根目录保存为 `lesson.cjs` 并执行。对应源码为 `nest/app.ts` 的ItemDto、CreateOrderDto、CommandDto、JsonBodyGuard和全局ValidationPipe。

## 类型声明没有替客户端检查网络数据

即使Controller参数写成CreateOrderDto，客户端仍能发送null、字符串、空数组或多余属性。编译器只约束当前TS程序中可见的代码，JSON是运行时输入。因此DTO类上写装饰器，让ValidationPipe读取运行时校验元数据；单纯interface或type没有运行时实体，不能替代DTO类。

ItemDto要求skuId为限定格式字符串，quantity为1至100的整数。CreateOrderDto要求items为1至10个元素的数组，并递归验证每项。CommandDto只接受安全整数expectedVersion。不要用最终订单响应类型直接当创建DTO，因为响应含服务器生成的buyerId、totalMinor、status和version；混用会把服务端权威变成“可以从客户端提交的字段”。

嵌套验证需要两个动作：`@Type(() => ItemDto)` 告诉class-transformer把items普通对象转为有元数据的ItemDto实例，`@ValidateNested({each:true})` 告诉校验器逐项执行规则。只写IsArray只能证明外层是数组，不能证明数组里的quantity合法。数组重复SKU由共享领域规范化器检查；DTO负责单项结构，领域负责跨项和业务语义，两者故意有边界。

## 全局选项如何组合出严格契约

`transform:true` 创建DTO实例，`whitelist:true` 识别有校验元数据的属性，`forbidNonWhitelisted:true` 对额外属性直接报错。若只有whitelist，额外字段可能被静默去掉，调用者却误以为自己修改价格或owner成功；本项目选择422明确告诉调用者契约不符。属性必须有相应校验装饰器，否则即使在TS类里声明，也可能被当作非白名单字段。

`enableImplicitConversion:false` 保留客户端实际类型，quantity的字符串 `"1"` 不会悄悄变成数字1。HTTP查询参数本来就是字符串，所以列表分页由共享listInput专门解析；不能把“正文不转型”误解为“所有输入永远不允许明确解析”。约束必须按输入位置约定。`errorHttpStatusCode:422` 与Node对齐，客户端看到输入错误时不应继续按原载荷自动重试。

JSON字节限额发生得更早。项目关闭Express默认body parser，三个Guard依次为认证、权限、JSON读取。JsonBodyGuard调用共享16KiB UTF-8读取器，然后ValidationPipe才处理Controller参数。这样两套入口对401/403、413、415、422的顺序一致。它是本项目明确的适配选择；普通Nest应用通常由平台body parser先读取正文，不能把这里的顺序当所有Nest应用默认行为。

## 完整实验：合法JSON仍可能不合法

```js
const { createApplication, createDomain } = require('./dist/app.js');
const { issueToken } = require('./shared/auth.cjs');
async function main() {
  const domain = createDomain(':memory:');
  const secret = 'lesson-only-' + 'd'.repeat(48);
  const app = await createApplication({ domain, secret });
  try {
    await app.listen(0, '127.0.0.1');
    const base = await app.getUrl();
    const headers = {
      authorization: 'Bearer ' + issueToken('buyer-a', secret),
      'x-tenant-id': 'tenant-a', 'content-type': 'application/json',
      'idempotency-key': 'dto-check'
    };
    for (const body of [
      { items: [{ skuId: 'sku-1', quantity: '1' }] },
      { items: [{ skuId: 'sku-1', quantity: 1 }], totalMinor: 1 },
      { items: [{ skuId: 'sku-1', quantity: 1 }] }
    ]) {
      const response = await fetch(base + '/api/v1/orders', {
        method: 'POST', headers, body: JSON.stringify(body)
      });
      console.log(response.status);
      await response.arrayBuffer();
    }
    console.log('stock:', domain.inspect('tenant-a').stock);
  } finally { await app.close(); domain.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
```

预期 `422`、`422`、`201`，最后stock为1。前两个请求没有扣库存；第三个输入合法才进入领域事务。失败请求即使使用相同幂等键，也没有写幂等记录，所以修正后仍可用该键。正式客户端仍应把同一业务意图与同一规范载荷对应，避免通过随意复用键制造冲突。

## 调试与错误信息的公开范围

项目异常Filter把DTO错误压缩为安全的VALIDATION消息，没有把类实例、stack或内部字段值原样返回。真实产品若需要表单逐字段提示，可以增加稳定字段路径和安全规则码，但要避免返回完整原始值，尤其token、地址与隐私字段。安全的可用性是错误结构稳定、提示够定位，而不是给客户端数据库或框架内部细节。

如果嵌套非法quantity居然通过，先检查Controller的Body类型是否仍是DTO类，编译是否开启装饰器元数据，ItemDto是否有Type和ValidateNested。若tsc通过而HTTP422，这不是编译器矛盾，而是编译期和运行期各自检查不同输入。字段被意外删除时检查是否有验证装饰器，而不是先关闭whitelist。

## DTO类的完整声明

以下三个类是源代码原文。Type只负责嵌套类转换，ValidateNested才递归触发约束；IsInt不会把字符串当整数。CommandDto没有status属性，所以全局forbidNonWhitelisted会拒绝任意状态注入。

```ts
// source: nest/app.ts
class ItemDto {
  @IsString() @Matches(/^[a-zA-Z0-9_-]{1,64}$/) skuId!: string;
  @IsInt() @Min(1) @Max(100) quantity!: number;
}
class CreateOrderDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(10) @ValidateNested({ each: true }) @Type(() => ItemDto) items!: ItemDto[];
}
class CommandDto { @IsInt() @Min(1) @Max(Number.MAX_SAFE_INTEGER) expectedVersion!: number; }
```

## 练习与验收

增加四个失败请求：quantity为小数、items为空、两个重复skuId、命令正文夹带status。前两个应由DTO拒绝，重复skuId由共享领域拒绝，status由CommandDto白名单拒绝；全部422且不改变库存/版本。最后用自己的话说明“TS接口正确”“JSON能解析”“DTO有效”“业务允许”四层之间的关系。测试应观察最终状态，不能只检查错误文字。


---

[本阶段索引](./index.md) · [课程总览](../index.md) · [上一课](./01-Module与DI共享领域.md) · [下一课](./03-全局Guard与路由权限.md)

