---
title: Python：从零编写login接口与注册路由
description: 从完整main.py、请求模型和Service开始，亲手启动3522，POST账号密码取得600秒Bearer token，再调用订单接口。
track: backend-business
stage: 04-Python接口实战
order: 0
date: 2026-12-07
sources:
  - https://fastapi.tiangolo.com/tutorial/first-steps/
  - https://fastapi.tiangolo.com/tutorial/body/
  - https://fastapi.tiangolo.com/tutorial/bigger-applications/
  - https://docs.python.org/3.14/library/hashlib.html#hashlib.scrypt
  - https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
---

# Python：从零编写login接口与注册路由

<MechanismDiagram id="login-credentials-flow" title="login接口：账号密码到可调用API的Token" />

**读图：** 先精确匹配公共POST登录路由，不要求已有Bearer或租户头。输入通过字段、正文和资源预算后，服务端读取本机账号散列，以scrypt校验密码；未知账号与错误密码统一401，成功才签发600秒Token。客户端下一次调用订单时加Bearer与租户选择，成员关系和操作权限仍由后端检查。密码散列不随响应返回，Token也不证明任意租户资格。

## 这节要完成什么

先把问题缩小到一次能亲手完成的请求：客户端把 `username/password` 放进JSON正文，后端按账号查密码散列、验证密码，成功才返回token。你将能回答“文件放哪里”“路由在哪里注册”“参数从哪里来”“什么地址可以请求”，最后用登录返回的token访问订单。前置只有Python函数、字典和JSON；HTTP基础可先读[第一个接口与路由入门](../01-业务与接口设计/00-第一个接口与路由入门.md)。

这里实现的是本机账号密码登录。它可以真实验密码和签发有时效的JWT，尚未实现用户注册、找回密码、多因素认证、刷新令牌或企业OIDC。账号只有 `buyer-a/buyer-b/warehouse-a`。密码是你本机初始化时生成的随机值，不是课程公布的通用口令。

## 第一步：先找到项目目录和每个文件

下载[完整订单源码包](/learning/saas-orders-lab.zip)，解压后进入 `saas-orders-lab/python`。仓库中对应 `examples/saas-orders-lab/python`。下面所有终端命令都在这个目录执行；不要在文档网站目录或另一个Python项目中运行。

```text
python/
├─ pyproject.toml、uv.lock          固定Python依赖
├─ lesson_login/
│  ├─ __init__.py
│  └─ main.py                      本课先写的完整最小应用入口
├─ app/
│  ├─ __init__.py
│  ├─ main.py                      完整应用：APIRouter、公共例外、订单路由
│  ├─ schemas.py                   LoginInput等请求模型
│  ├─ login.py                     查账号、scrypt、登录预算、签发token
│  ├─ security.py                  原有HS256签名与严格JWT校验
│  ├─ storage.py                   SQLite表、连接及事务
│  ├─ errors.py                    受控业务错误
│  └─ cli.py                       本机初始化；不作为公开HTTP入口
├─ client.mjs                      可选Node24 fetch客户端
├─ tests/test_login_http.py        真实Uvicorn/TCP登录测试
└─ .state/                        init生成；不在下载源码里
   ├─ orders.sqlite3              账号散列和订单数据
   ├─ signing.key                 本机签名秘密
   └─ demo-login.json             仅供本机读取的演示密码
```

先准备解释器和依赖，不手工猜版本：

```powershell
uv sync --frozen --python 3.14
uv run --frozen python -m app.cli init
```

本轮实际Python3.14.3，项目允许3.12至3.14，FastAPI0.128.0由锁文件固定。`init`会建立缺失的登录凭据：三账号共享一个本机随机演示密码，各有独立随机salt。数据库不存明文密码；明文只在受你本机文件权限保护的演示文件中，方便第一次学习请求。文件与签名键都不能提交或随源码打包。

旧项目也执行一次 `init`。已存在的密码文件和散列不会被覆盖，旧库存、订单、撤销的成员资格也不会恢复。若数据库已有散列但密码文件丢失，初始化会明确失败，不偷偷重设密码。编辑JSON文件不会修改数据库密码；请保留原文件，或为全新实验配置独立状态路径，不能把重置个人业务数据当排错步骤。

本机读取密码的方法如下。第一行只赋给变量，第二行可在自己的终端查看；不用把密码粘贴给他人：

```powershell
$localLogin = Get-Content -Raw -LiteralPath ./.state/demo-login.json | ConvertFrom-Json
$learningPassword = $localLogin.password
$learningPassword
```

若设置了 `SAAS_ORDERS_DB`，默认密码文件跟随数据库所在目录；设置 `SAAS_ORDERS_LOGIN_FILE` 时应读取那个实际路径。CLI与服务需要相同的数据库、签名键配置，不能一个读A目录、另一个读B目录。

## 第二步：在完整main.py里看懂@app.post

先学习没有APIRouter的直接注册方式。源码已包含 `lesson_login/main.py`；你可以对照在这个目录保存下面的完整文件。`New-Item -ItemType Directory -Force ./lesson_login` 可创建目录，`__init__.py` 是空的包标记。**这个例子在完整源码包的python目录运行**，存储、请求模型和LoginService均从上面列明的项目文件导入，其定义随源码提供；不是把一个无定义的 `verify()` 片段当作独立登录程序。

```python
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.errors import DomainError
from app.login import LoginService
from app.main import BodyLimitMiddleware, locations
from app.schemas import LoginInput
from app.storage import Store


def create_app() -> FastAPI:
    database_file, signing_file = locations()
    if not signing_file.is_file():
        raise RuntimeError("Run uv run --frozen python -m app.cli init first")
    service = LoginService(Store(database_file), signing_file.read_bytes())
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    app.add_middleware(BodyLimitMiddleware)

    @app.exception_handler(DomainError)
    async def domain_error(_request, error):
        headers = {"WWW-Authenticate": "Bearer"} if error.status == 401 else ({"Retry-After": "60"} if error.status == 429 else None)
        return JSONResponse({"error": {"code": error.code, "message": error.message}},
                            status_code=error.status, headers=headers)

    @app.exception_handler(RequestValidationError)
    async def validation_error(_request, _error):
        return JSONResponse({"error": {"code": "VALIDATION", "message": "Request fields or headers are invalid"}}, status_code=422)

    @app.post("/api/v1/auth/login")
    def login(body: LoginInput, request: Request):
        content_type = request.headers.get("content-type", "").split(";", 1)[0].strip().lower()
        if content_type != "application/json":
            raise DomainError(422, "VALIDATION", "Request fields or headers are invalid")
        return {"data": service.login(body.username, body.password)}

    return app
```

`create_app`负责组装并返回应用，不是一个HTTP地址。`@app.post("/api/v1/auth/login")` 在组装时把“POST方法+完整路径”与下面的login函数绑定。客户端发匹配请求时，框架才调用login；自己写一个同名Python函数，并不会自动产生路由。`--factory` 则告诉Uvicorn调用组装函数取得应用实例。

`body: LoginInput`不是从浏览器地址栏取参数。FastAPI读请求正文、解析JSON并按模型验证，成功后才把模型实例交给参数body。`request: Request`由框架注入，包含请求头、方法和路径；它不来自JSON里的一个 `request` 字段。返回字典会被框架序列化成JSON，`data`是本路线约定的响应包裹。

启动最小入口：

```powershell
uv run --frozen uvicorn lesson_login.main:create_app --factory --host 127.0.0.1 --port 3522 --no-proxy-headers
```

这一步只有登录接口，目的是看清直接注册；没有订单路由。文档网站预览的4186与后端3522是两个服务。浏览器地址栏只能方便地发GET，把登录地址粘贴进去会得到405，不能拿它证明POST写错；必须用下面的终端请求发送JSON。

## 第三步：请求模型的每个字段来自哪里

`app/schemas.py` 中与登录相关的完整模型如下；它可与已有订单模型并列，不删除原类：

```python
from pydantic import BaseModel, ConfigDict, Field

class LoginInput(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    username: str = Field(min_length=1, max_length=64, pattern=r"^[a-z][a-z0-9-]*$")
    password: str = Field(min_length=1, max_length=128)
```

| 字段或配置 | 输入来源 | 在这里负责什么 |
| --- | --- | --- |
| username | JSON正文username | 账号名；不等于已经通过认证的userId |
| password | JSON正文password | 用户输入的原密码；不做trim，不从URL查询参数读取 |
| strict=True | 服务端模型规则 | 不把数字密码或数字账号悄悄转字符串 |
| extra=forbid | 服务端模型规则 | 拒绝额外role、tenantId等字段 |

字段缺失、类型不对、太长、密码为空返回422。登录字段允许1至128字符，不在登录时重新套用注册密码强度策略；初始化仍生成足够长的随机密码。`wrong` 这样非空但不正确的密码应401，与Node/Nest保持同一协议。不能把“用户名字段长得合法”当成登录成功。请求头要求 `Content-Type: application/json`，正文仍受16KiB/5秒读取预算限制。

## 第四步：Service查账号并验证密码，不能直接签发

`storage.py`新增的是独立凭据表，不把用户名传进来就覆盖原用户：

```sql
CREATE TABLE IF NOT EXISTS login_credentials(
  user_id TEXT PRIMARY KEY REFERENCES users(id),
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL
);
```

完整 `app/login.py` 在源码包中包含初始化、密码算法、预算及LoginService。处理流程为：先取得预算名额，再按username参数化查询凭据和active用户；取得散列后关闭短连接，执行一次scrypt比对；成功才调用原 `issue_token(..., ttl=600)`。账号缺失也使用同成本dummy散列跑一次scrypt，再返回相同401，减少一个明显的账号存在性时间差；这不承诺整个HTTP处理恒定时间。

scrypt是有成本的密码派生函数，普通SHA256太快，不适合直接保存密码。每个账号salt随机16字节，保存的记录包含算法名、工作参数、salt和派生结果；服务端只接受固定工作参数，不能让请求控制KDF成本。`N=32768,r=8,p=3`需要约32MiB算法工作区，单次maxmem设置64MiB；这是单次算法限制，不是整个服务内存上限。即使两个账号演示密码相同，数据库散列也不同。这里的salt无需保密，原密码和签名键需要保密。

登录路由使用普通 `def`，同步SQLite和scrypt工作进入框架线程池。它不占用事件循环做长同步计算，也没有获得无限计算能力。每个应用进程最多两个密码验证同时执行，超过直接429；失败预算为全进程60秒最多5次，并为在途验证预留名额，防并发一起绕过。没有按任意用户名建立无限字典或无限等待队列。失败达到上限时，正确密码也会暂时429，这是本机教学保护的明确取舍；生产需要按账号、网络入口、共享存储和恢复策略独立设计，重启或多worker不会保留这份进程内预算。

## 第五步：用PowerShell真正POST并看响应

另开PowerShell7终端，仍在python目录。保持最小入口监听3522：

```powershell
$localLogin = Get-Content -Raw -LiteralPath ./.state/demo-login.json | ConvertFrom-Json
$learningPassword = $localLogin.password
$body = @{ username = 'buyer-a'; password = $learningPassword } | ConvertTo-Json -Compress
$login = Invoke-RestMethod -Method Post -Uri 'http://127.0.0.1:3522/api/v1/auth/login' -ContentType 'application/json' -Body $body
$login.data | Select-Object tokenType, expiresIn, user
```

此请求没有Authorization，也没有X-Tenant-Id。响应结构是：

```json
{"data":{"accessToken":"<本次实际签发的JWT>","tokenType":"Bearer","expiresIn":600,"user":{"id":"buyer-a","username":"buyer-a"}}}
```

上面的尖括号是说明文本，不是可用token。用变量 `$login.data.accessToken` 保留实际值，不需要在公开日志中打印。若把令牌放进聊天或截图，它仍可能在有效期内被别人使用。

失败也要亲手看。下面使用PowerShell7的 `-SkipHttpErrorCheck` 保留非2xx响应，避免只看到命令抛错：

```powershell
$wrong = @{ username = 'buyer-a'; password = 'a-wrong-local-password' } | ConvertTo-Json -Compress
$failed = Invoke-WebRequest -Method Post -Uri 'http://127.0.0.1:3522/api/v1/auth/login' -ContentType 'application/json' -Body $wrong -SkipHttpErrorCheck
$failed.StatusCode
$failed.Content
```

应为401及 `INVALID_CREDENTIALS / Invalid username or password`。把username换为语法合法的不存在账号，错误正文相同；不要为了便利分别返回“用户不存在”和“密码错误”。正文写 `{}` 得422，超16KiB得413，反复失败或计算名额已满得429。401响应不携带密码、散列、账号存在性细节。429带保守的 `Retry-After: 60`；等待窗口恢复，不能把429当成密码错误来排查。

## 第六步：把路由放进APIRouter，再接回订单

在最小服务终端按Ctrl+C，确认3522停止，再启动完整应用：

```powershell
uv run --frozen uvicorn app.main:from_environment --factory --host 127.0.0.1 --port 3522 --no-proxy-headers
```

实际 `app/main.py` 的路由注册核心如下。**这是完整应用中的摘录**，LoginInput、LoginService和错误处理已在前面定位，完整文件以源码包为准；不要用它单独覆盖完整main.py。

```python
auth_router = APIRouter(prefix="/api/v1/auth", tags=["auth"])

@auth_router.post("/login")
def login(payload: LoginInput, request: Request):
    content_type = request.headers.get("content-type", "").split(";", 1)[0].strip().lower()
    if content_type != "application/json":
        raise DomainError(422, "VALIDATION", "Request fields or headers are invalid")
    return {"data": request.app.state.login_service.login(payload.username, payload.password)}

app.include_router(auth_router)
```

最终URL是 `include_router未加前缀 + /api/v1/auth + /login`，所以为 `/api/v1/auth/login`。`tags`只分组文档，不加入URL；Python文件名和函数名也不自动加入URL。忘记 `include_router` 就没有注册，重复在include和router都加 `/api/v1` 则会得到双前缀。HTTP动词来自 `.post`，不是函数叫login就默认POST。

完整应用有共同的Bearer依赖，因此精确公开列表必须包含：

```python
PUBLIC = {("GET", "/health"), ("POST", "/api/v1/auth/login")}
```

authenticate只在这两个方法/路径组合返回公共例外。不能写成 `path.startswith("/api/v1/auth")`，否则将来同目录修改密码、管理会话等入口也被放过。订单没有公共例外。登录只建立身份，随后请求才用 `X-Tenant-Id` 选择租户，由数据库membership证明资格；登录成功不会自动成为所有租户成员。

重新执行登录请求取得新token，再访问订单：

```powershell
$login = Invoke-RestMethod -Method Post -Uri 'http://127.0.0.1:3522/api/v1/auth/login' -ContentType 'application/json' -Body $body
$headers = @{ Authorization = "Bearer $($login.data.accessToken)"; 'X-Tenant-Id' = 'tenant-a' }
Invoke-RestMethod -Uri 'http://127.0.0.1:3522/api/v1/orders' -Headers $headers
$headers['Idempotency-Key'] = 'login-first-order-001'
Invoke-RestMethod -Method Post -Uri 'http://127.0.0.1:3522/api/v1/orders' -Headers $headers -ContentType 'application/json' -Body '{"items":[{"skuId":"sku-1","quantity":1}]}'
```

新状态目录中列表为空，创建返回201、本人订单、总额1990分；重试同key返回200与原创建快照。旧实验库存耗尽可409，不能靠再次init补库存。不带Bearer查订单401；buyer-a选择tenant-b是403。这样才能证明token真的进入授权链，不能只看登录响应里出现一个长字符串。

## 可选：把fetch保存为client.mjs，用Node24执行

以下就是源码包中完整 `client.mjs`。它是终端HTTP客户端，**由Node24执行**。不要在4186文档网页控制台直接fetch3522；那是跨源请求，可能先遇到浏览器CORS，和本课账号验证不是同一问题。若以后从浏览器页面调用，应配置同源代理后使用相对路径，或独立设计允许来源，不能为省事对所有来源开放登录。

```js
const username = process.env.LEARNING_LOGIN_USERNAME;
const password = process.env.LEARNING_LOGIN_PASSWORD;
const origin = process.env.SAAS_DEMO_URL ?? 'http://127.0.0.1:3522';
if (!username || !password) {
  throw new Error('Set LEARNING_LOGIN_USERNAME and LEARNING_LOGIN_PASSWORD locally first');
}
const response = await fetch(new URL('/api/v1/auth/login', origin), {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username, password }),
  signal: AbortSignal.timeout(8000),
});
const body = await response.json();
if (!response.ok) {
  throw new Error(`Login HTTP ${response.status}: ${body.error?.code ?? 'UNKNOWN'}`);
}
const orders = await fetch(new URL('/api/v1/orders', origin), {
  headers: { Authorization: `Bearer ${body.data.accessToken}`, 'X-Tenant-Id': 'tenant-a' },
  signal: AbortSignal.timeout(8000),
});
const result = await orders.json();
if (!orders.ok) {
  throw new Error(`Orders HTTP ${orders.status}: ${result.error?.code ?? 'UNKNOWN'}`);
}
console.log({ loginStatus: response.status, expiresIn: body.data.expiresIn,
  user: body.data.user, ordersStatus: orders.status, orderCount: result.data.length });
```

运行时从本机文件赋环境变量，不把密码写进脚本或命令参数：

```powershell
$env:LEARNING_LOGIN_USERNAME = 'buyer-a'
$env:LEARNING_LOGIN_PASSWORD = $learningPassword
node ./client.mjs
$env:LEARNING_LOGIN_PASSWORD = $null
```

应显示loginStatus200、expiresIn600、ordersStatus200及当前订单数量，不打印密码或token。Node的fetch不会替你判断4xx，所以代码显式检查 `response.ok`；期限到达时AbortSignal终止的是客户端等待，不等于后端已经回滚完成的登录或订单操作。

## 调试顺序、练习与验收

连接拒绝先看3522服务是否启动；404核对include_router与实际路径；405核对POST方法；422核对Content-Type和字段；401核对本机密码文件、数据库和密钥路径；429核对失败窗口/并发，而非重置密码。401、403和404分别涉及身份、权限和路由/可见资源，不能用同一个“接口不通”把它们混在一起。

执行 `uv run --frozen python -m pytest -q` 可运行真实HTTP测试；其中登录测试覆盖公开入口、错误账号/密码相同响应、严格输入、正文预算、600秒令牌、订单访问、成员撤销、密码盐、初始化保留、失败限流和两个KDF名额。你也应手工记录请求方法、URL、去掉秘密的body形状、状态码及响应。不要把测试通过推断成已实现注册、SSO或生产防爆破。

完成练习：先故意漏掉APIRouter注册，观察404后恢复；再给 `/api/v1/auth/private` 注册一个需要认证的入口，证明它没有继承login公开例外；最后用buyer-b登录并尝试读取buyer-a订单，确认仍受归属约束。做到这三步，才说明你理解“路由如何到函数”和“登录之后仍要授权”。

[阶段目录](./index.md) · [下一课：APIRouter路由与请求校验](./01-APIRouter路由与请求校验.md) · [企业后端路线](../index.md)
