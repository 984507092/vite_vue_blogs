// 订单SaaS认证与权限机制图；教学协议与真实IdP能力分开说明。
export const saasAuthDiagrams = [
  {
    "id": "saas-auth-token-trust-chain",
    "title": "Access Token：验签、会话与授权分层",
    "description": "JWKS公钥缓存帮助验证签名，不能替代在线撤销与当前权限。",
    "reading": "左列从受限Bearer输入进入预先登记的issuer与算法策略，用受控JWKS验证签名和声明；未知kid只触发有界刷新，不允许token指定任意取钥地址。右列随后检查会话、账号及当前版本，再进入订单授权。横向箭头是证据交接，不是验签后自动拥有订单权限。公钥缓存有轮换与紧急撤销窗口，在线证据不可用时按明确政策拒绝服务，不能跳过检查。",
    "notes": [
      "ID token与API access token用途不同，audience必须面向本资源服务器。",
      "注销浏览器不能抹掉已复制JWT；即时撤销需要当前会话或版本证据。"
    ],
    "nodes": [
      {
        "id": "bearer",
        "column": 0,
        "row": 0,
        "label": "受限读取Bearer",
        "detail": "长度、格式与唯一凭证"
      },
      {
        "id": "config",
        "column": 1,
        "row": 0,
        "label": "预登记信任配置",
        "detail": "issuer、audience与算法集合"
      },
      {
        "id": "jwks",
        "column": 0,
        "row": 1,
        "label": "受控JWKS取钥与缓存",
        "detail": "kid仅在允许的集合中查找"
      },
      {
        "id": "rotation",
        "column": 1,
        "row": 1,
        "label": "未知kid有界刷新",
        "detail": "超时、冷却与旧key退出政策"
      },
      {
        "id": "claims",
        "column": 0,
        "row": 2,
        "label": "签名与声明通过",
        "detail": "核验iss、aud、exp与用途"
      },
      {
        "id": "session",
        "column": 1,
        "row": 2,
        "label": "检查当前账号与会话",
        "detail": "撤销、到期与认证版本"
      },
      {
        "id": "identity",
        "column": 0,
        "row": 3,
        "label": "建立最小可信主体",
        "detail": "issuer与subject映射内部用户"
      },
      {
        "id": "permissions",
        "column": 1,
        "row": 3,
        "label": "继续租户与动作授权",
        "detail": "签名有效不等于允许操作"
      },
      {
        "id": "deny",
        "column": 0,
        "row": 4,
        "label": "无效凭证拒绝",
        "detail": "依赖故障与凭证无效分开"
      },
      {
        "id": "resource",
        "column": 1,
        "row": 4,
        "label": "资源与事务提交门禁",
        "detail": "tenant、owner、状态与版本"
      }
    ],
    "edges": [
      {
        "from": "bearer",
        "to": "jwks"
      },
      {
        "from": "config",
        "to": "jwks",
        "label": "固定策略"
      },
      {
        "from": "jwks",
        "to": "rotation",
        "label": "需要刷新"
      },
      {
        "from": "jwks",
        "to": "claims",
        "label": "可信key"
      },
      {
        "from": "claims",
        "to": "session"
      },
      {
        "from": "session",
        "to": "identity",
        "label": "仍有效"
      },
      {
        "from": "identity",
        "to": "permissions",
        "label": "可信上下文"
      },
      {
        "from": "permissions",
        "to": "resource"
      },
      {
        "from": "claims",
        "to": "deny",
        "label": "验证失败",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/backend-business/05-认证与权限/01-认证与会话Token生命周期.md",
      "view/learning/backend-business/05-认证与权限/02-全局JWT验证与撤销.md"
    ],
    "sources": [
      "https://www.rfc-editor.org/rfc/rfc8725",
      "https://www.rfc-editor.org/rfc/rfc9068"
    ],
    "verifiedOn": "2026-12-07"
  },
  {
    "id": "saas-auth-oidc-code-pkce",
    "title": "OIDC：授权跳转与后端换码",
    "description": "state、nonce与PKCE分别关联浏览器事务、身份结果与授权码兑换。",
    "reading": "左列是RP为当前浏览器创建一次性事务，保存state、nonce和verifier；跳转只带challenge等授权参数，不交出verifier或访问令牌。右列IdP完成认证后返回授权码，RP先关联并原子消费正确事务，再由成熟OIDC库带verifier换码、验证ID token与nonce。最后建立新应用会话并回站内允许地址。箭头不是在浏览器和API间传ID token，资源服务器另验面向orders-api的access token。",
    "notes": [
      "固定登记issuer与精确callback；回调Host和returnTo也不能直接信任。",
      "授权码会短暂到达callback，仍应脱敏并清理地址；access/refresh/ID token不写URL或日志。"
    ],
    "nodes": [
      {
        "id": "browser",
        "column": 0,
        "row": 0,
        "label": "浏览器发起登录",
        "detail": "RP记录本次浏览器事务"
      },
      {
        "id": "idp",
        "column": 1,
        "row": 0,
        "label": "固定issuer的身份中心",
        "detail": "已登记客户端与精确回调"
      },
      {
        "id": "transaction",
        "column": 0,
        "row": 1,
        "label": "保存一次性登录关联",
        "detail": "state、nonce、verifier与过期"
      },
      {
        "id": "authorize",
        "column": 1,
        "row": 1,
        "label": "授权码加PKCE请求",
        "detail": "仅带S256 challenge与关联值"
      },
      {
        "id": "callback",
        "column": 0,
        "row": 2,
        "label": "回调核验并消费事务",
        "detail": "拒绝错state、过期与重放"
      },
      {
        "id": "code",
        "column": 1,
        "row": 2,
        "label": "IdP返回短期授权码",
        "detail": "不把access token放进跳转"
      },
      {
        "id": "exchange",
        "column": 0,
        "row": 3,
        "label": "成熟库在后端换码",
        "detail": "提交verifier与客户端认证"
      },
      {
        "id": "validated",
        "column": 1,
        "row": 3,
        "label": "验证ID token认证结果",
        "detail": "签名、iss、aud、exp与nonce"
      },
      {
        "id": "session",
        "column": 0,
        "row": 4,
        "label": "建立新的应用会话",
        "detail": "账号映射与租户成员另查"
      },
      {
        "id": "api",
        "column": 1,
        "row": 4,
        "label": "订单API验证access token",
        "detail": "受众是orders-api而非web"
      }
    ],
    "edges": [
      {
        "from": "browser",
        "to": "transaction"
      },
      {
        "from": "transaction",
        "to": "authorize",
        "label": "授权跳转"
      },
      {
        "from": "idp",
        "to": "authorize"
      },
      {
        "from": "authorize",
        "to": "code"
      },
      {
        "from": "code",
        "to": "callback",
        "label": "仅授权响应"
      },
      {
        "from": "callback",
        "to": "exchange"
      },
      {
        "from": "exchange",
        "to": "validated",
        "label": "后端响应"
      },
      {
        "from": "validated",
        "to": "session",
        "label": "身份有效"
      },
      {
        "from": "session",
        "to": "api",
        "label": "使用合适凭证",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/backend-business/05-认证与权限/03-OIDC单点登录与PKCE.md"
    ],
    "sources": [
      "https://openid.net/specs/openid-connect-core-1_0.html",
      "https://www.rfc-editor.org/rfc/rfc9700"
    ],
    "verifiedOn": "2026-12-07"
  },
  {
    "id": "saas-auth-logout-scopes",
    "title": "退出：应用会话、IdP与多端范围",
    "description": "本端失效、身份中心退出和旧access token到期不是同一个事件。",
    "reading": "左列先处理受CSRF保护的RP退出，撤销目标应用会话并清理Cookie；选择全设备退出时才扩大到该主体的其他会话。右列是可选IdP退出与后端通知，RP验证logout token后按issuer及sid/sub匹配会话，通知可重复或失败，必须幂等。底部旧access token提醒：仅离线验签仍可能接受未过期令牌，需在线撤销或有界窗口。退出认证状态不会回滚已提交订单。",
    "notes": [
      "refresh轮换须一次消费；重放与结果未知按family和稳定操作身份处理。",
      "IdP通知与本地会话id要有映射，旧sid通知不能误注销无关新会话。"
    ],
    "nodes": [
      {
        "id": "logout",
        "column": 0,
        "row": 0,
        "label": "RP受控POST退出",
        "detail": "验证当前会话、来源与CSRF"
      },
      {
        "id": "idp",
        "column": 1,
        "row": 0,
        "label": "选择是否退出IdP",
        "detail": "本端退出不自动结束SSO会话"
      },
      {
        "id": "revoke",
        "column": 0,
        "row": 1,
        "label": "撤销指定应用会话",
        "detail": "结束refresh授权并清Cookie"
      },
      {
        "id": "end",
        "column": 1,
        "row": 1,
        "label": "标准end-session流程",
        "detail": "登记返回地址与logout state"
      },
      {
        "id": "all",
        "column": 0,
        "row": 2,
        "label": "可选全部设备撤销",
        "detail": "主体版本与会话范围明确"
      },
      {
        "id": "notify",
        "column": 1,
        "row": 2,
        "label": "IdP后端logout通知",
        "detail": "验证专用token、事件与重放"
      },
      {
        "id": "local",
        "column": 0,
        "row": 3,
        "label": "本地失效与审计",
        "detail": "重复请求保持幂等"
      },
      {
        "id": "match",
        "column": 1,
        "row": 3,
        "label": "按issuer和sid等匹配",
        "detail": "不误撤无关主体或新会话"
      },
      {
        "id": "window",
        "column": 0,
        "row": 4,
        "label": "旧access token有效窗口",
        "detail": "离线验证可能仍有效至exp"
      },
      {
        "id": "check",
        "column": 1,
        "row": 4,
        "label": "在线会话或版本检查",
        "detail": "授权依赖故障有明确政策"
      }
    ],
    "edges": [
      {
        "from": "logout",
        "to": "revoke"
      },
      {
        "from": "logout",
        "to": "idp",
        "label": "用户选择范围"
      },
      {
        "from": "revoke",
        "to": "all",
        "label": "若选所有设备"
      },
      {
        "from": "revoke",
        "to": "local",
        "label": "仅本端",
        "dashed": true
      },
      {
        "from": "all",
        "to": "local"
      },
      {
        "from": "idp",
        "to": "end"
      },
      {
        "from": "end",
        "to": "notify"
      },
      {
        "from": "notify",
        "to": "match"
      },
      {
        "from": "match",
        "to": "local",
        "label": "匹配会话"
      },
      {
        "from": "local",
        "to": "window",
        "label": "仍需考虑"
      },
      {
        "from": "window",
        "to": "check",
        "label": "要求即时失效"
      }
    ],
    "docs": [
      "view/learning/backend-business/05-认证与权限/04-单点退出与多端会话.md"
    ],
    "sources": [
      "https://openid.net/specs/openid-connect-rpinitiated-1_0.html",
      "https://openid.net/specs/openid-connect-backchannel-1_0.html"
    ],
    "verifiedOn": "2026-12-07"
  },
  {
    "id": "saas-auth-order-permission-intersection",
    "title": "订单授权：动作、套餐与资源条件相交",
    "description": "菜单是能力投影，真正的许可需要服务端逐请求建立证据。",
    "reading": "左列可信身份先通过选中租户的active membership，角色关系给出后端定义的动作能力；右列套餐投影只决定租户购买或获授的feature，不自动给用户角色。两条证据在资源入口相交，再把tenant、owner范围和订单状态/版本带入查询或更新。页面菜单和按钮只是结果投影，直接HTTP也必须走同样门禁。任一条件未知或不满足都不因按钮可见而放行。",
    "notes": [
      "买家仅自己的订单，仓管仅本租户且有发货能力；paid等状态仍需业务判断。",
      "列表、统计、导出、缓存和附件都沿同一范围，避免只保护详情接口。"
    ],
    "nodes": [
      {
        "id": "identity",
        "column": 0,
        "row": 0,
        "label": "已验证的内部主体",
        "detail": "不信请求体owner或角色"
      },
      {
        "id": "feature",
        "column": 1,
        "row": 0,
        "label": "租户entitlement投影",
        "detail": "能力、有效期与套餐版本"
      },
      {
        "id": "member",
        "column": 0,
        "row": 1,
        "label": "active租户成员关系",
        "detail": "tenant头只是选择而非证明"
      },
      {
        "id": "plan",
        "column": 1,
        "row": 1,
        "label": "本功能可使用",
        "detail": "购买套餐不等于用户可操作"
      },
      {
        "id": "rbac",
        "column": 0,
        "row": 2,
        "label": "角色到固定动作权限",
        "detail": "orders:read或orders:ship等"
      },
      {
        "id": "intersect",
        "column": 1,
        "row": 2,
        "label": "合并当前许可证据",
        "detail": "动作与feature分别满足"
      },
      {
        "id": "resource",
        "column": 0,
        "row": 3,
        "label": "受限资源查询与条件写",
        "detail": "tenant、owner、状态、version"
      },
      {
        "id": "ui",
        "column": 1,
        "row": 3,
        "label": "菜单与按钮能力快照",
        "detail": "用于体验，不能代替后端"
      },
      {
        "id": "commit",
        "column": 0,
        "row": 4,
        "label": "业务事务提交或拒绝",
        "detail": "库存、审计与outbox协作"
      },
      {
        "id": "direct",
        "column": 1,
        "row": 4,
        "label": "直接HTTP仍受约束",
        "detail": "隐藏界面不是授权边界"
      }
    ],
    "edges": [
      {
        "from": "identity",
        "to": "member"
      },
      {
        "from": "member",
        "to": "rbac"
      },
      {
        "from": "feature",
        "to": "plan"
      },
      {
        "from": "plan",
        "to": "intersect"
      },
      {
        "from": "rbac",
        "to": "intersect",
        "label": "动作满足"
      },
      {
        "from": "intersect",
        "to": "resource",
        "label": "可信上下文"
      },
      {
        "from": "resource",
        "to": "commit"
      },
      {
        "from": "intersect",
        "to": "ui",
        "label": "展示投影"
      },
      {
        "from": "direct",
        "to": "resource",
        "label": "不能绕过",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/backend-business/05-认证与权限/05-RBAC角色与权限表.md",
      "view/learning/backend-business/05-认证与权限/06-菜单按钮与功能授权.md",
      "view/learning/backend-business/05-认证与权限/07-资源数据权限与租户上下文.md"
    ],
    "sources": [
      "https://docs.nestjs.com/security/authorization",
      "https://docs.stripe.com/billing/entitlements"
    ],
    "verifiedOn": "2026-12-07"
  },
  {
    "id": "saas-auth-policy-version-revocation",
    "title": "撤权：当前版本、缓存与事务先后",
    "description": "删除旧缓存不是关键，提交前建立的授权证据是否足够新鲜才是关键。",
    "reading": "左列在同一权威事务里改变角色关系、递增版本并写审计/outbox，提交后通知才可发布。右列请求先取得当前版本，再选择对应权限快照；若当前版本也长期缓存，仍只有有界陈旧而非即时撤权。高风险订单写在规定的事务边界重查授权与状态，并与撤权建立确定顺序。虚线通知用于减少陈旧与改善界面，不提供所有实例可靠接收或已经提交业务的回滚。",
    "notes": [
      "Redis Pub/Sub可丢失且不持久重放，不能独自承担严格撤权证明。",
      "并发中的已开始事务按所选隔离协议排序；不能承诺撤权按钮撤销全部历史副作用。"
    ],
    "nodes": [
      {
        "id": "change",
        "column": 0,
        "row": 0,
        "label": "管理员发起合法变更",
        "detail": "目标租户与管理权限先验证"
      },
      {
        "id": "request",
        "column": 1,
        "row": 0,
        "label": "新的订单请求",
        "detail": "使用当前可信主体与租户"
      },
      {
        "id": "tx",
        "column": 0,
        "row": 1,
        "label": "权威事务改变关系与版本",
        "detail": "审计及outbox共同提交"
      },
      {
        "id": "version",
        "column": 1,
        "row": 1,
        "label": "取得当前策略版本",
        "detail": "明确权威查询或TTL窗口"
      },
      {
        "id": "commit",
        "column": 0,
        "row": 2,
        "label": "撤权事务提交",
        "detail": "版本与权限在同一事实中"
      },
      {
        "id": "cache",
        "column": 1,
        "row": 2,
        "label": "按主体租户版本读缓存",
        "detail": "旧物理键可留待TTL回收"
      },
      {
        "id": "event",
        "column": 0,
        "row": 3,
        "label": "提交后发送失效提示",
        "detail": "通知可能丢失或乱序"
      },
      {
        "id": "write",
        "column": 1,
        "row": 3,
        "label": "敏感写入重查并排序",
        "detail": "权限、订单状态与版本"
      },
      {
        "id": "ui",
        "column": 0,
        "row": 4,
        "label": "页面刷新能力快照",
        "detail": "改善体验，不决定安全放行"
      },
      {
        "id": "result",
        "column": 1,
        "row": 4,
        "label": "受控提交或明确拒绝",
        "detail": "已提交副作用需独立补偿"
      }
    ],
    "edges": [
      {
        "from": "change",
        "to": "tx"
      },
      {
        "from": "tx",
        "to": "commit"
      },
      {
        "from": "commit",
        "to": "event"
      },
      {
        "from": "request",
        "to": "version"
      },
      {
        "from": "version",
        "to": "cache"
      },
      {
        "from": "cache",
        "to": "write"
      },
      {
        "from": "write",
        "to": "result"
      },
      {
        "from": "event",
        "to": "cache",
        "label": "提示刷新",
        "dashed": true
      },
      {
        "from": "event",
        "to": "ui",
        "label": "界面更新",
        "dashed": true
      },
      {
        "from": "commit",
        "to": "write",
        "label": "权威先后约束",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/backend-business/05-认证与权限/08-权限变更与缓存版本.md"
    ],
    "sources": [
      "https://redis.io/docs/latest/develop/pubsub/",
      "https://www.sqlite.org/lang_transaction.html"
    ],
    "verifiedOn": "2026-12-07"
  }
]

