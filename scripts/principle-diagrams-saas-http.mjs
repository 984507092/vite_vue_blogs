export const saasHttpDiagrams = [
  {
    id: 'saas-http-request-boundaries',
    title: '订单请求的验证边界',
    description: 'Node与Nest将身份、租户、能力、正文和领域处理按依赖串接。',
    reading: '沿左列向下读取一次受保护请求：先验证Bearer，再由SQLite成员关系确定tenant和角色，随后判断路由能力，读取有限JSON并验证结构，最后调用领域。右列展示拒绝和完成出口。认证或输入通过不意味着拥有对象，Service之后仍需检查归属、状态和版本；Nest的正文读取顺序是本项目关闭默认parser后的明确选择。',
    notes: ['X-Tenant-Id只是选择器；membership才是服务端成员事实。', '公共健康检查是显式例外；资源范围仍由领域重新验证。'],
    nodes: [
      { id: 'request', column: 0, row: 0, label: 'HTTP方法与路径', detail: '请求头、字节流、幂等键' },
      { id: 'bearer', column: 0, row: 1, label: '验签与声明校验', detail: '固定算法、受众、时间、UTF8' },
      { id: 'membership', column: 0, row: 2, label: '查询有效成员关系', detail: 'tenant与角色来自SQLite' },
      { id: 'permission', column: 0, row: 3, label: '检查路由权限', detail: '缺能力即403，不触业务' },
      { id: 'body', column: 0, row: 4, label: '有限JSON与DTO', detail: '16KiB、类型、字段白名单' },
      { id: 'service', column: 0, row: 5, label: 'Service进入领域', detail: '再查成员、归属、版本与状态' },
      { id: 'reject', column: 1, row: 3, label: '安全错误响应', detail: '401、403、413、415、422' },
      { id: 'result', column: 1, row: 5, label: '提交结果或业务错误', detail: 'data或404、409、500' }
    ],
    edges: [
      { from: 'request', to: 'bearer' }, { from: 'bearer', to: 'membership', label: '有效身份' },
      { from: 'membership', to: 'permission' }, { from: 'permission', to: 'body', label: '有能力' },
      { from: 'body', to: 'service', label: '结构有效' }, { from: 'service', to: 'result' },
      { from: 'bearer', to: 'reject', label: '无效', dashed: true },
      { from: 'membership', to: 'reject', label: '无成员', dashed: true },
      { from: 'permission', to: 'reject', label: '无能力', dashed: true },
      { from: 'body', to: 'reject', label: '输入不符', dashed: true }
    ],
    docs: [
      'view/learning/backend-business/02-Node接口实战/01-原生HTTP路由与协议.md',
      'view/learning/backend-business/02-Node接口实战/03-全局Bearer与租户上下文.md',
      'view/learning/backend-business/02-Node接口实战/04-路由权限与资源归属.md',
      'view/learning/backend-business/03-NestJS接口实战/02-DTO与全局验证.md',
      'view/learning/backend-business/03-NestJS接口实战/03-全局Guard与路由权限.md'
    ]
  },
  {
    id: 'saas-nest-dependency-ownership',
    title: 'Nest容器与共享领域的对象图',
    description: '注册关系、构造依赖与资源所有权分开表达。',
    reading: 'Module注册Controller、Service、全局Guard和value provider。左列箭头向下表示Controller依赖Service，Service通过DOMAIN令牌取得共享领域，领域持有SQLite连接；右侧Guard通过注入获得SECRET及同一DOMAIN。图中的箭头描述依赖，不代表HTTP请求先执行Controller。数据库由启动代码创建并在关闭应用后释放，当前用户始终作为方法参数传递。',
    notes: ['接口类型会擦除，运行时注入使用明确令牌。', '固定权限映射和本地issuer并不是完整生产IAM。'],
    nodes: [
      { id: 'module', column: 0, row: 0, label: 'Module注册对象图', detail: 'controllers与providers' },
      { id: 'controller', column: 0, row: 1, label: 'OrdersController', detail: '翻译HTTP输入与响应状态' },
      { id: 'service', column: 0, row: 2, label: 'OrdersService', detail: '接收上下文并调用业务用例' },
      { id: 'domain', column: 0, row: 3, label: 'DOMAIN共享实例', detail: 'Node与Nest复用业务规则' },
      { id: 'database', column: 0, row: 4, label: 'SQLite连接', detail: '启动创建，关闭时显式释放' },
      { id: 'secret', column: 1, row: 0, label: 'SECRET值提供者', detail: '本地随机签名密钥' },
      { id: 'guard', column: 1, row: 1, label: '全局认证Guard', detail: '依赖密钥与DOMAIN查成员' }
    ],
    edges: [
      { from: 'module', to: 'controller', label: '注册' },
      { from: 'controller', to: 'service', label: '构造依赖' },
      { from: 'service', to: 'domain', label: '注入DOMAIN' },
      { from: 'domain', to: 'database', label: '持有连接' },
      { from: 'secret', to: 'guard', label: '注入' },
      { from: 'module', to: 'guard', label: 'APP_GUARD' },
      { from: 'guard', to: 'domain', label: '查询成员' }
    ],
    docs: [
      'view/learning/backend-business/03-NestJS接口实战/01-Module与DI共享领域.md',
      'view/learning/backend-business/03-NestJS接口实战/04-Controller与Service事务边界.md'
    ]
  },
  {
    id: 'saas-create-snapshot-transaction',
    title: '创建订单与幂等快照的事务',
    description: '同一数据库提交覆盖库存、订单、重放快照、审计与outbox。',
    reading: '合法输入先被规范化并计算hash，取得写事务后按tenant、subject、operation和key查询幂等记录。相同hash走右侧分支，原创建快照经事务结束后以200返回；新键沿左列扣库存并写订单、快照及事件，提交后201。异hash或写入错误走回滚出口，不能留下孤立幂等记录。付款或取消不会改写原创建快照，最新状态必须查询详情。',
    notes: ['response_json和订单同事务保存，避免重放内容随状态变化。', 'SQLite单写入者不等于PostgreSQL行锁或高吞吐证明。'],
    nodes: [
      { id: 'canonical', column: 0, row: 0, label: '校验规范化并计算hash', detail: 'skuId排序，拒绝额外权威字段' },
      { id: 'begin', column: 0, row: 1, label: 'BEGIN IMMEDIATE', detail: '事务内再次校验有效成员' },
      { id: 'lookup', column: 0, row: 2, label: '按完整作用域查键', detail: 'tenant、用户、操作、key' },
      { id: 'stock', column: 0, row: 3, label: '条件预占库存', detail: 'stock足够才更新成功' },
      { id: 'persist', column: 0, row: 4, label: '写订单及响应快照', detail: '含审计与pending outbox' },
      { id: 'commit', column: 0, row: 5, label: 'COMMIT并返回', detail: '新建201，快照重放200' },
      { id: 'replay', column: 1, row: 2, label: '读取原创建快照', detail: '相同hash不再扣库存' },
      { id: 'rollback', column: 1, row: 5, label: 'ROLLBACK并报错', detail: '异hash、缺货、故障不半提交' }
    ],
    edges: [
      { from: 'canonical', to: 'begin' }, { from: 'begin', to: 'lookup' },
      { from: 'lookup', to: 'stock', label: '新键' }, { from: 'stock', to: 'persist' }, { from: 'persist', to: 'commit' },
      { from: 'lookup', to: 'replay', label: '同键同hash' }, { from: 'replay', to: 'commit', label: '结束事务' },
      { from: 'lookup', to: 'rollback', label: '异hash', dashed: true },
      { from: 'stock', to: 'rollback', label: '缺货', dashed: true },
      { from: 'persist', to: 'rollback', label: '写入失败', dashed: true }
    ],
    docs: [
      'view/learning/backend-business/02-Node接口实战/02-输入校验与幂等键.md',
      'view/learning/backend-business/02-Node接口实战/05-SQLite事务与HTTP验收.md'
    ]
  },
  {
    id: 'saas-http-transaction-error-boundary',
    title: '异常映射与数据库回滚的责任边界',
    description: '安全HTTP错误只能反映事实，不能替数据库撤销写入。',
    reading: '请求通过Guard和DTO后进入订单命令，事务内部检查成员、归属、版本和状态。左侧正常分支先COMMIT再响应成功；右侧失败分支在领域先ROLLBACK，之后才由Filter或Node错误映射器输出安全状态。Guard及DTO失败直接进入错误出口，尚未产生业务写入。若COMMIT后网络断开，响应未知不代表事务失败，调用方应保留幂等键核对。',
    notes: ['未知错误只公开通用500消息，日志不记录Bearer。', '测试同时检查HTTP结果与库存、订单、审计、outbox。'],
    nodes: [
      { id: 'request', column: 0, row: 0, label: '真实HTTP请求', detail: '测试随机端口并消费响应体' },
      { id: 'guards', column: 0, row: 1, label: 'Guard与DTO边界', detail: '未通过时不进入业务写入' },
      { id: 'command', column: 0, row: 2, label: 'Service调用命令', detail: '身份、订单ID、期望版本' },
      { id: 'transaction', column: 0, row: 3, label: '领域事务与不变量', detail: '归属、状态、版本和库存' },
      { id: 'commit', column: 0, row: 4, label: '数据库提交', detail: '状态、库存、审计和事件一致' },
      { id: 'success', column: 0, row: 5, label: '成功data响应', detail: '响应丢失仍可能已提交' },
      { id: 'rollback', column: 1, row: 4, label: '领域先执行回滚', detail: '异常继续向HTTP外层传播' },
      { id: 'filter', column: 1, row: 5, label: '安全错误映射', detail: 'Filter不承担数据库回滚' }
    ],
    edges: [
      { from: 'request', to: 'guards' }, { from: 'guards', to: 'command', label: '通过' },
      { from: 'command', to: 'transaction' }, { from: 'transaction', to: 'commit', label: '合法' },
      { from: 'commit', to: 'success' }, { from: 'transaction', to: 'rollback', label: '冲突或故障', dashed: true },
      { from: 'rollback', to: 'filter' }, { from: 'guards', to: 'filter', label: '拒绝', dashed: true }
    ],
    docs: ['view/learning/backend-business/03-NestJS接口实战/05-异常映射与真实HTTP测试.md']
  }
];
