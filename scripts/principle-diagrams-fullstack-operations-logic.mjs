const base = 'view/learning/fullstack/'

// This module owns diagram data only. The root renderer embeds and renders it.
const make = (id, title, description, reading, nodes, edges, docs, sources, notes = []) => ({
  id: `fullstack-${id}`, title, description, reading, notes, sources,
  nodes: nodes.map(([id, column, row, label, detail, tone]) => ({ id, column, row, label, detail, tone })),
  edges: edges.map(([from, to, label, dashed, offset, labelPosition]) => ({ from, to, label, dashed, offset, labelPosition })),
  docs: docs.map(document => base + document),
})

export const operationsLogicDiagrams = [
  make('linux-access-signals', 'Linux进程：执行身份、资源权限与停止信号', '左侧是启动与访问检查，右侧是拒绝和停止控制；箭头不是进程树。',
    '沿左侧从启动意图读到运行：进程携带用户、组与工作目录，内核按目标文件和目录权限判断能否执行或访问。权限拒绝进入右侧失败出口，不能用无限提权掩盖路径或所有权问题。运行中的进程接收停止信号后，由应用在期限内排空并退出；右侧的截止策略只描述管理器处理，不承诺强制结束仍执行清理。端口可达、进程存在和业务就绪是不同证据。',
    [['launch',0,0,'服务启动意图','命令、目录与所需配置'],['identity',0,1,'确定用户与组','进程权限受执行身份限制'],['access',0,2,'检查路径与资源权限','目录遍历、文件读写与执行'],['running',0,3,'进程运行与业务探测','存活不等于依赖就绪'],['denied',1,2,'拒绝访问或启动失败','核对路径、属主与权限','warn'],['signal',1,3,'停止信号与总截止','交给应用的关闭协议'],['exit',0,4,'排空并释放所拥有资源','正常退出记录退出状态'],['deadline',1,4,'超过截止的终止策略','不能保证finally与补偿','warn']],
    [['launch','identity'],['identity','access'],['access','running','允许'],['access','denied','拒绝'],['running','signal','请求停止'],['signal','exit','受控退出'],['signal','deadline','超时']],
    ['07-部署与交付/01-Linux进程与权限.md'],
    ['https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html','https://www.freedesktop.org/software/systemd/man/latest/systemd.exec.html'],
    ['管理器、容器入口与应用框架有不同的信号转发和关闭约定，必须在目标平台验证。']),

  make('config-secret-boundary', '运行配置：校验、秘密注入与生效边界', '两类输入汇入启动校验；虚线表示约束或重新部署，不能把保存文件当成已生效。',
    '上方并列放公开配置与秘密来源，二者经过启动校验后形成本次进程使用的配置快照。缺失、冲突或越界值走右侧失败出口，在接收业务流量前停止。镜像与日志只保留允许公开的信息，秘密不应进入构建层或诊断输出。配置变更沿虚线回到重新校验与加载流程；环境变量通常在进程启动时取得，是否热更新取决于应用实现，不能只改文件就假定运行实例改变。',
    [['public',0,0,'普通运行参数','端口、服务地址与功能配置'],['secret',1,0,'受控秘密来源','本地配置或部署秘密挂载'],['validate',0,1,'启动前解析与校验','类型、范围与必填关系'],['reject',1,1,'配置失败：拒绝接流量','错误不能公开秘密值','warn'],['snapshot',0,2,'本次进程配置快照','身份与地址明确可追溯'],['artifact',1,2,'镜像与日志排除秘密','构建参数不当秘密通道'],['run',0,3,'启动依赖与业务验证','校验通过仍须真实读写'],['change',1,3,'轮换或修改配置','按约定重建、重启或重载']],
    [['public','validate'],['secret','validate','注入'],['validate','reject','非法'],['validate','snapshot','合法'],['snapshot','run'],['artifact','snapshot','约束',true],['run','change','需要变更'],['change','validate','重新加载',true,22,[460,548]]],
    ['07-部署与交付/02-环境配置与密钥.md'],
    ['https://docs.docker.com/compose/how-tos/use-secrets/','https://docs.docker.com/build/building/secrets/'],
    ['环境变量、挂载文件与秘密管理器都需要访问控制；注入方式本身不构成完整保密保证。']),

  make('compose-readiness', 'Compose：声明顺序、依赖健康与运行期恢复', '左侧准备数据库，右侧启动API；健康门禁不是持续自动修复业务连接。',
    '先按声明创建隔离项目、网络与卷，再启动数据库并执行健康探测。只有依赖满足指定的健康条件，API 才进入启动路径；API 还须验证自己的迁移与依赖，不能把数据库能接连接当成所有业务表已可用。下方失败出口区分健康未通过与运行期依赖失效。数据库后来重启时，应用仍需有限重试、重连和清楚的不可用状态，Compose 的启动顺序不能替代这些恢复协议。',
    [['spec',0,0,'Compose声明与项目名','服务、网络、卷及配置'],['db',0,1,'启动数据库容器','running不是业务表已就绪'],['health',0,2,'依赖健康检查','service_healthy条件'],['api',1,2,'启动API进程','再检查自身配置与迁移'],['unhealthy',0,3,'健康条件未通过','API不能按成功路径启动','warn'],['ready',1,3,'API就绪与业务探测','不只检查容器状态'],['lost',0,4,'运行期依赖失效','重连、有限重试与503','warn'],['traffic',1,4,'接入用户请求','确认当前版本和真实结果']],
    [['spec','db'],['db','health'],['health','api','满足'],['health','unhealthy','未满足'],['api','ready'],['ready','traffic','可用'],['db','lost','后续中断',true],['lost','ready','恢复后重验',true,22]],
    ['07-部署与交付/05-Compose编排.md'],
    ['https://docs.docker.com/compose/how-tos/startup-order/','https://docs.docker.com/compose/how-tos/networking/'],
    ['迁移任务可作为显式依赖，但并发执行、失败和版本兼容仍需单独设计。']),

  make('ci-artifact-gates', 'CI：同一提交的门禁与可追溯产物', '并列检查汇合到构建；失败出口不生成可发布的通过证明。',
    '从固定提交和锁文件出发，恢复可重复依赖，再按风险执行静态检查与真实集成测试。图中的两条检查支路都需要成功，不能把跳过数据库用例视为数据库已经通过。任一步失败都保留有限诊断并阻止依赖它的交付。成功后构建一次，记录提交、工具版本与产物摘要，再把同一产物交给发布流程；绿色 CI 既不表示生产已经部署，也不覆盖尚未执行的浏览器、容量和目标环境验证。',
    [['revision',0,0,'固定提交与锁文件','明确本次验证的输入'],['install',0,1,'恢复隔离依赖与测试资源','下载缓存不替代安装'],['static',0,2,'静态检查与规则测试','类型及有限输入的行为'],['integration',1,2,'HTTP与真实数据库集成','明确替身、隔离库和跳过'],['build',0,3,'门禁通过后构建','所需支路必须全部通过'],['failed',1,3,'失败或缺少必要证据','保留定位信息并阻断','warn'],['artifact',0,4,'同一可提升产物','镜像或静态文件的摘要'],['provenance',1,4,'提交与证据关联记录','检查结果、工具与产物身份']],
    [['revision','install'],['install','static'],['install','integration','独立检查'],['static','build','通过'],['integration','build','通过',false,-22,[450,548]],['static','failed','失败',false,22,[505,548]],['integration','failed','失败或必要跳过'],['build','artifact'],['artifact','provenance','记录']],
    ['07-部署与交付/07-CI与测试门禁.md'],
    ['https://docs.github.com/en/actions/about-github-actions/understanding-github-actions','https://docs.github.com/en/actions/using-workflows/storing-workflow-data-as-artifacts'],
    ['分支保护需绑定必需检查；最小工作流权限与可信依赖是另外的供应链边界。']),

  make('log-redaction-pipeline', '日志：事件白名单、脱敏、投递与保留', '左侧是可接受事件的流向，右侧表示禁止泄漏与观测链容量边界。',
    '事件进入采集链前先选择允许字段和结构，避免先写完整请求再期望下游补救。凭据、正文和敏感身份走拒绝或脱敏分支；受控 requestId 与 traceId 用于关联，不能当作授权依据。允许事件写入输出或采集器，经有界队列送往受权限和保留期约束的存储。队列积压或丢弃需要独立观测，日志写入成功也不能证明业务事务提交，排查必须回到相应数据事实。',
    [['event',0,0,'产生结构化业务事件','操作、结果、耗时与关联标识'],['allow',0,1,'选择字段与格式','白名单、长度与错误分类'],['private',1,1,'拒绝或脱敏敏感内容','Token、连接串与不必要正文','warn'],['safe',0,2,'输出允许的事件','不把整个请求对象序列化'],['collector',0,3,'输出通道与采集器','批量、重试和访问范围'],['queue',1,3,'有界队列与丢弃策略','积压和丢失必须可观测'],['storage',0,4,'受控查询与到期清理','权限、保留期与审计'],['policy',1,4,'脱敏与保留策略复审','避免调试需求扩大采集']],
    [['event','allow'],['allow','private','不允许'],['allow','safe','允许'],['safe','collector'],['collector','queue','容量反馈'],['collector','storage','投递'],['policy','storage','约束',true]],
    ['08-可观测性与维护/01-结构化日志.md','12-专题说明/运维与架构/01-日志采集与脱敏.md'],
    ['https://opentelemetry.io/docs/security/handling-sensitive-data/','https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html'],
    ['图不表示每个请求都有完整日志；采样、丢失与采集失败必须写进证据范围。']),

  make('red-metric-windows', 'RED：从有界观测计算速率、错误率与尾延迟', '两列分别处理请求计数与耗时分布；窗口、聚合与空样本不能省略。',
    '一次请求分别增加计数器并观察耗时分布。左列先对各实例计数序列计算窗口速率再聚合，以约定错误结果的速率除以总速率；右列聚合相同桶边界后估计分位数，不能平均实例 p95。无流量、缺采集或样本过少时应保留不确定状态，不能自动标为健康。所有查询要使用一致单位、窗口与有限标签，再将用户症状同资源饱和度关联，指标本身并不保存完整请求。',
    [['request',0,0,'请求结束的受控观测','标准路由、方法与结果'],['counter',0,1,'请求与错误计数器','重启可能归零'],['duration',1,1,'耗时直方图','单位与桶边界一致'],['rates',0,2,'每序列rate再求和','固定统计窗口'],['quantile',1,2,'聚合桶后估计p95','不能平均各实例分位数'],['ratio',0,3,'错误速率 / 总速率','分子定义保持一致'],['noSamples',1,3,'无样本或采集缺失','明确显示未知而非健康','warn'],['dashboard',0,4,'RED趋势与用户影响','再关联CPU、队列和连接等待']],
    [['request','counter'],['request','duration','记录耗时'],['counter','rates'],['duration','quantile'],['rates','ratio'],['rates','noSamples','无有效样本'],['ratio','dashboard'],['quantile','dashboard','尾部线索',false,0,[455,698]],['noSamples','dashboard','保留未知',true,22]],
    ['08-可观测性与维护/02-指标与RED方法.md','12-专题说明/运维与架构/02-监控指标与告警设计.md'],
    ['https://prometheus.io/docs/practices/instrumentation/','https://prometheus.io/docs/practices/histograms/','https://prometheus.io/docs/prometheus/latest/querying/functions/#rate'],
    ['用户ID、任务ID和完整URL不是有限指标标签；示意采用经典直方图，原生直方图另查版本语义。']),

  make('trace-context-propagation', 'Trace：跨调用传播上下文并结束各自Span', '实线表示调用和记录，虚线表示异步关联；Trace标识不提供身份权限。',
    '左列先检查入口传播头，再建立本地 span，向下游调用注入当前追踪上下文。右列接收方提取后创建自己的 span；消息路径可保留上下文并按消费语义选择父子或 link，不能强行把批量输入归为一个父节点。各段在成功、异常和取消路径都要结束，采集器只保存被采样的记录。总耗时不能由并行 span 简单相加，未搜到 trace 也不能据此认定请求没有发生。',
    [['request',0,0,'入口请求与传播头','大小、格式与信任边界'],['extract',0,1,'提取或建立受控上下文','traceparent不是认证凭证'],['span',0,2,'本地活动Span','关联当前调用与错误'],['inject',0,3,'向HTTP下游注入上下文','使用标准传播器'],['child',1,3,'下游提取并创建Span','保留父子与并行关系'],['export',1,4,'结束、采样与导出','成功异常都不能遗漏end'],['message',1,0,'消息元数据携带上下文','不携带秘密或完整正文'],['worker',1,1,'消费者建立处理Span','批处理可使用links'],['invalid',0,4,'非法外部上下文按策略处理','不把伪造标识升级为权限','warn']],
    [['request','extract'],['extract','span','允许的上下文'],['extract','invalid','不合法'],['span','inject'],['inject','child','传播'],['child','export'],['span','message','异步投递',true,22,[453,248]],['message','worker'],['worker','export','独立结束',true,22,[818,548]]],
    ['08-可观测性与维护/03-分布式追踪.md'],
    ['https://opentelemetry.io/docs/concepts/context-propagation/','https://opentelemetry.io/docs/concepts/signals/traces/'],
    ['采样、时钟偏差与缺失埋点都会限制解释；Baggage也需最小化和脱敏。']),

  make('tenant-policy-scope', '多租户授权：主体、动作与数据范围一起检查', '并列的主体和目标只是输入；服务端关系与策略共同决定允许的数据范围。',
    '上方分别取得可信主体与客户端请求的目标空间，二者不能互相替代。服务端验证成员关系与动作策略后，把租户和资源范围带入实际读写，影响行数与返回字段继续按契约处理。无身份或无可见资源进入受控拒绝出口。数据库 RLS 可以增加防线，但必须由可信代码在事务内设置已验证上下文，并选择不会绕过策略的角色；缓存、检索、下载和后台任务也要保留同样的隔离边界。',
    [['actor',0,0,'已验证的可信主体','来自会话或身份服务'],['target',1,0,'请求的空间与资源ID','客户端提供不等于已获权'],['member',0,1,'验证有效成员关系','主体确实属于目标空间'],['role',1,1,'角色与动作策略','成员不等于可执行所有动作'],['gate',0,2,'确定本次可访问范围','按当前状态和目标判断'],['reject',1,2,'受控拒绝或隐藏404','不公开无权资源内容','warn'],['query',0,3,'范围进入实际查询与更新','tenant、资源、版本等条件'],['rls',1,3,'可选RLS数据库防线','事务局部上下文与合适角色'],['result',0,4,'仅返回允许的结果','其他访问路径重新授权']],
    [['actor','member'],['target','member','待验证目标'],['member','role','关系成立'],['member','gate'],['role','gate','策略约束'],['gate','reject','不允许'],['gate','query','允许'],['rls','query','追加防线',true],['query','result']],
    ['09-系统设计与架构/04-多租户权限.md'],
    ['https://www.postgresql.org/docs/current/ddl-rowsecurity.html','https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html'],
    ['RLS不是身份系统；表所有者、超级用户与BYPASSRLS的语义必须专门验证。']),

  make('rag-revision-publication', 'RAG入库：派生候选、校验修订与原子发布', '左列构建候选，右列处理旧任务和仍可访问的已发布版本。',
    '从不可变原始修订依次派生文本、稳定片段与带模型版本的索引，耗时解析和模型调用在短发布事务之外执行。候选完整后核对任务修订仍是期望版本，才原子切换活跃指针；旧慢任务或失败候选走拒绝出口，不能覆盖较新发布或清空可用版本。右侧虚线表示旧发布版本在策略允许时继续被读，查询仍需重新检查当前权限与删除状态。图中的发布不是逐块覆盖，也不代表原文件、索引和缓存自动同步删除。',
    [['source',0,0,'不可变原始修订与任务','document、revision与模型版本'],['parse',0,1,'解析清洗并保留定位','原文位置不可伪造'],['chunks',0,2,'稳定片段与批量派生','chunkId支持缺项重试'],['candidate',0,3,'完整候选索引与质量检查','必要块全部完成'],['publish',0,4,'校验修订后原子切换','短事务发布active revision'],['desired',1,0,'新修订或删除状态','改变当前期望与访问条件'],['old',1,2,'原先已发布的可用修订','失败候选不先清空它'],['reject',1,3,'过期或失败候选不发布','旧慢任务不能覆盖新版','warn'],['read',1,4,'读取选定的活跃修订','权限、引用与当前状态再核验']],
    [['source','parse'],['parse','chunks'],['chunks','candidate'],['candidate','publish','仍是期望修订'],['desired','reject','核对当前状态',true,22,[793,398]],['candidate','reject','过期或不完整'],['publish','read','切换后读取'],['old','read','仍有效时',true,0,[818,699]],['reject','parse','受控重试',true,-22]],
    ['10-AI与智能应用/04-RAG文档入库.md','12-专题说明/AI与执行机制/01-RAG数据流与一致性.md','11-项目实战/11-本地检索与Agent协议项目.md'],
    ['https://github.com/pgvector/pgvector','https://www.postgresql.org/docs/current/transaction-iso.html'],
    ['旧版本是否可继续读由产品策略决定；删除或撤权不能等到下一次成功入库才生效。']),

  make('ai-evaluation-gate', 'AI评测：固定样本、分层证据与发布门禁', '输入与配置并列固定，硬约束失败直接退出；回边表示带版本重新评测。',
    '先固定包含无答案、越权、来源冲突和工具失败的样本，再记录模型、提示、检索与工具契约版本。执行后分别检查检索、答案支持度、工具副作用与工程预算，不能用流畅评分掩盖越权或重复写入。硬约束未通过进入阻断分支，合格配置才进入受控观察。线上退化沿回边形成新配置与新评测记录；回退模型只改变后续执行，不会撤回已经完成的邮件或数据库操作。',
    [['cases',0,0,'固定问题与权限样本','预期事实、禁用事实和来源'],['versions',1,0,'固定执行配置版本','模型、Prompt、检索与工具'],['run',0,1,'可重放的完整执行','保留caseId与实际证据'],['layers',0,2,'检索、答案、执行与工程评分','引用存在不等于支持结论'],['gate',0,3,'检查硬约束与目标预算','越权、重复副作用不能放行'],['reject',1,3,'未达标：定位并阻断','不得只挑好案例发布','warn'],['release',0,4,'受控观察与扩大范围','记录错误、延迟和费用'],['feedback',1,4,'退化反馈与版本回退','已发生副作用另行处理']],
    [['cases','run'],['versions','run','同一配置'],['run','layers'],['layers','gate'],['gate','reject','失败'],['gate','release','满足门槛'],['release','feedback','发现退化'],['feedback','versions','新一轮评测',true,22,[798,548]]],
    ['10-AI与智能应用/08-AI评测与安全边界.md'],
    ['https://developers.openai.com/api/docs/guides/evals','https://genai.owasp.org/llmrisk/llm01-prompt-injection/'],
    ['本地假模型和教学向量只能证明协议用例，真实模型质量必须使用对应执行版本另验收。']),

  make('project-request-layers', '任务项目：HTTP适配、业务规则与事务仓储', '实线表示调用和结果交接，虚线表示组装依赖；三种语言实现同样职责而非同样调度。',
    '请求沿左侧经过可信主体和输入校验，再由服务执行业务、仓储管理相关写入。数据库提交后才按契约返回；边界、归属和版本错误进入右侧拒绝出口。虚线从组合入口表示依赖组装，不表示请求调用。图只表达共同职责，原生 Node、Nest 与 FastAPI 的调度和生命周期并不相同，SQLite 与 PostgreSQL 的连接、并发和关闭方式也必须分别验证。',
    [['request',0,0,'请求与声明的接口契约','路径、字段、状态和操作身份'],['http',0,1,'HTTP适配与边界校验','可信actor、合法输入和错误映射'],['service',0,2,'应用服务与业务规则','归属、幂等和版本意图'],['repo',0,3,'仓储执行持久化操作','受控SQL与限定数据范围'],['database',0,4,'真实数据库事实','约束、提交或整体回滚'],['composition',1,0,'应用组合入口','配置、注入、监听和关闭'],['failure',1,2,'受控失败响应','401、400或422、404、409等','warn'],['transaction',1,3,'完整业务的事务上下文','相关写入共享连接与边界'],['response',1,4,'提交后按契约返回','不把内存成功当持久化成功']],
    [['request','http'],['http','service'],['service','repo'],['repo','transaction','执行业务事务'],['transaction','database','同一上下文'],['database','response','明确提交成功'],['http','failure','边界错误'],['service','failure','规则拒绝'],['composition','service','组装依赖',true,22]],
    ['11-项目实战/02-模块边界与目录设计.md','11-项目实战/12-NestJS任务服务项目.md','11-项目实战/13-Python任务服务项目.md'],
    ['https://nodejs.org/api/http.html','https://docs.nestjs.com/faq/request-lifecycle','https://fastapi.tiangolo.com/tutorial/dependencies/'],
    ['框架任务项目只有任务子集；图不声明它们已提供原生Node项目的jobs、搜索或导出。']),

  make('postgres-job-claim', '短导出作业：行锁领取、跳过忙行与事务结果', '两列是两个竞争工作者；图聚焦一个pending工作项，不表示全局严格FIFO。',
    '两列工作者各用独立事务执行 FOR UPDATE SKIP LOCKED。A 锁住目标后，B 跳过忙行；没有其他项时提交空事务再轮询。A 只做短文本生成，将输出和 done 一起提交，失败回滚后目标仍可被下一轮领取。本图对应 Node 与 PostgreSQL 示例，不保证严格 FIFO；慢模型或外部副作用需要短领取、租约和幂等协议，不能长期占住这里的事务。',
    [['workerA',0,0,'工作者A开始短事务','查询pending有稳定排序'],['workerB',1,0,'工作者B开始短事务','同一领取条件'],['lockA',0,1,'A锁住一条待处理行','FOR UPDATE SKIP LOCKED'],['queryB',1,1,'B跳过被锁住的行','可继续寻找其他待处理项'],['render',0,2,'A读取任务并生成短文本','没有慢远程调用'],['empty',1,2,'没有可领项即空事务','不是把忙行当成已完成'],['commit',0,3,'输出与done共同提交','成功后才发布完成状态'],['rollback',1,3,'A失败：回滚并释放锁','状态仍可作为pending重试','warn'],['poll',1,4,'下一轮重新查询数据库','失败重试策略仍需上限']],
    [['workerA','lockA'],['workerB','queryB'],['lockA','queryB','当前行已锁',true],['lockA','render'],['queryB','empty','无其他项'],['render','commit','成功'],['render','rollback','失败'],['empty','poll'],['rollback','poll'],['poll','queryB','再检查',true,22,[828,548]]],
    ['11-项目实战/07-异步工作项与导出.md'],
    ['https://www.postgresql.org/docs/current/sql-select.html','https://www.postgresql.org/docs/current/explicit-locking.html'],
    ['示例只实现pending/done且没有退避上限，不是生产可靠队列；Nest/Python任务子集尚无作业接口。']),

  make('architecture-decision-feedback', '架构决策：约束、候选、证据与替代记录', '候选并列比较，虚线是复审回路；旧记录被替代而非覆盖历史。',
    '先明确可检验的质量目标与约束，再把维持现状和新方案放在同一尺度比较。证据来自真实实验与运行观测，没有测量的结论保持假设或提议。接受决定时同时记录代价、责任和复审触发条件；负载、团队或故障条件改变后，沿右侧回路重新评估。若选择变化，创建新的 ADR 并链接被替代记录，不把旧决定悄悄改写成相反结论；文件已合并也不代表运行风险已消失。',
    [['constraints',0,0,'需求、质量目标与约束','延迟、恢复、团队与成本'],['baseline',0,1,'最简单可行方案','包括维持现状'],['alternative',1,1,'其他候选及迁移成本','边界与数据契约变化'],['measure',0,2,'同尺度实验与证据','比较可观察结果'],['unproven',1,2,'证据不足：保留假设','不虚构测量或团队共识','warn'],['accepted',0,3,'接受决定并写ADR','背景、后果、责任与验证'],['trigger',1,3,'运行变化触发复审','容量拐点、事故或需求变化'],['supersede',0,4,'新ADR链接替代关系','旧记录保留时间上下文']],
    [['constraints','baseline'],['constraints','alternative','候选'],['baseline','measure'],['alternative','measure','比较'],['measure','accepted','满足接受条件'],['measure','unproven','待验证'],['accepted','trigger','记录触发条件'],['trigger','supersede','决定变化'],['supersede','constraints','重新评估',true,0,[45,548]]],
    ['09-系统设计与架构/01-需求与质量属性.md','09-系统设计与架构/08-架构决策记录.md','12-专题说明/运维与架构/08-系统设计方法与取舍.md'],
    ['https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record','https://docs.aws.amazon.com/prescriptive-guidance/latest/architectural-decision-records/adr-process.html']),

  make('requirement-evidence-chain', '项目验收：把用户故事变成可观察证据', '从左侧故事与契约到右侧隔离执行，失败回到具体边界而非只增加测试数量。',
    '先用用户行为描述输入、前置和允许结果，再把正常、重复、越权与依赖失败写成可观察验收例。接口契约和隔离测试资源分别从这些例子派生，执行时同时检查状态、响应与持久化副作用。失败回到对应规则和输入定位，成功则保存版本与证明范围。测试通过、构建产物、真实网络和浏览器各有证据，不能把一次绿色命令扩张为所有业务、部署或负载均已验收。',
    [['story',0,0,'用户故事与成功条件','谁在什么前置下做什么'],['examples',0,1,'正常与失败验收例','重试、越权、旧版本和依赖错误'],['fixture',1,1,'隔离身份、数据与依赖','只操作本次测试资源'],['contract',0,2,'接口及数据不变量','字段、状态与共同提交'],['execute',1,2,'按例执行并观察副作用','HTTP、存储和页面分层'],['gap',0,3,'失败定位与未覆盖范围','不靠删断言制造通过','warn'],['evidence',1,3,'保存可追溯验收证据','提交、环境、输入与结果'],['delivery',1,4,'按已证明范围交付','未实现和未运行项保持明确']],
    [['story','examples'],['examples','contract'],['examples','fixture','派生准备'],['fixture','execute'],['contract','execute','形成断言'],['execute','evidence','满足契约'],['execute','gap','失败或缺少证据'],['gap','examples','修正后重验',true,-22,[43,548]],['evidence','delivery']],
    ['11-项目实战/01-项目需求与验收标准.md'],
    ['https://docs.pytest.org/en/stable/how-to/assert.html','https://nodejs.org/api/test.html'],
    ['开发前定义验收并不要求先搭三套服务；每个分支只证明它实际实现并执行过的功能。']),
]

// Existing mechanisms are extended by the root integrator, never cloned here.
export const operationsLogicReuses = {
  'ops-image-container-lifecycle': [
    base + '07-部署与交付/03-Docker镜像.md',
  ],
  'ops-container-network': [
    base + '07-部署与交付/04-Docker容器网络与卷.md',
    base + '07-部署与交付/05-Compose编排.md',
  ],
  'ops-volume-backup-restore': [
    base + '07-部署与交付/04-Docker容器网络与卷.md',
    base + '08-可观测性与维护/05-备份与恢复.md',
    base + '11-项目实战/09-部署观测与恢复演练.md',
  ],
  'ops-reverse-proxy': [
    base + '07-部署与交付/06-Nginx反向代理.md',
    base + '09-系统设计与架构/06-负载均衡与无状态扩展.md',
  ],
  'ops-release-readiness-rollback': [
    base + '07-部署与交付/08-CD发布与回滚.md',
    base + '11-项目实战/09-部署观测与恢复演练.md',
  ],
  'ops-observability-correlation': [
    base + '08-可观测性与维护/06-故障排查与复盘.md',
  ],
  'fullstack-slo-alert': [
    base + '08-可观测性与维护/04-SLO与告警.md',
    base + '12-专题说明/运维与架构/02-监控指标与告警设计.md',
  ],
  'fullstack-schema-migration': [
    base + '07-部署与交付/08-CD发布与回滚.md',
    base + '11-项目实战/03-数据模型与迁移.md',
  ],
  'fullstack-boundary-scaling': [
    base + '09-系统设计与架构/02-模块化单体.md',
    base + '09-系统设计与架构/03-领域边界与数据所有权.md',
    base + '09-系统设计与架构/06-负载均衡与无状态扩展.md',
    base + '09-系统设计与架构/07-微服务拆分.md',
    base + '11-项目实战/10-从单体到团队与AI扩展.md',
  ],
  'fullstack-capacity-littles-law': [
    base + '09-系统设计与架构/05-容量估算.md',
  ],
  'ai-token-context-budget': [
    base + '10-AI与智能应用/01-大模型Token与上下文.md',
  ],
  'backend-cancel-propagation': [
    base + '10-AI与智能应用/02-流式响应与取消.md',
  ],
  'fullstack-utf8-stream-boundary': [
    base + '10-AI与智能应用/02-流式响应与取消.md',
  ],
  'ai-embedding-space': [
    base + '10-AI与智能应用/03-Embedding与向量索引.md',
  ],
  'ai-vector-filter-index': [
    base + '10-AI与智能应用/03-Embedding与向量索引.md',
  ],
  'ai-rag': [
    base + '10-AI与智能应用/05-RAG检索重排与引用.md',
    base + '12-专题说明/AI与执行机制/01-RAG数据流与一致性.md',
  ],
  'ai-rerank-candidates': [
    base + '10-AI与智能应用/05-RAG检索重排与引用.md',
  ],
  'agent-harness': [
    base + '10-AI与智能应用/06-ToolCalling与Agent循环.md',
    base + '11-项目实战/11-本地检索与Agent协议项目.md',
  ],
  'agent-tool-contract': [
    base + '12-专题说明/AI与执行机制/02-工具执行与权限边界.md',
  ],
  'agent-delegation-protocol': [
    base + '10-AI与智能应用/07-多Agent协作与状态.md',
    base + '12-专题说明/AI与执行机制/03-多Agent协调与故障恢复.md',
  ],
  'fullstack-lease-fencing': [
    base + '12-专题说明/AI与执行机制/03-多Agent协调与故障恢复.md',
  ],
  'fullstack-entity-relations': [
    base + '11-项目实战/03-数据模型与迁移.md',
  ],
  'nest-resource-authorization': [
    base + '11-项目实战/04-接口契约与权限.md',
  ],
  'fullstack-optimistic-update': [
    base + '11-项目实战/05-前端交互与状态.md',
  ],
  'fullstack-api-error-boundary': [
    base + '11-项目实战/05-前端交互与状态.md',
  ],
  'fullstack-idempotency-record': [
    base + '11-项目实战/06-事务与幂等创建.md',
    base + '11-项目实战/12-NestJS任务服务项目.md',
    base + '11-项目实战/13-Python任务服务项目.md',
  ],
  'engineering-test-evidence': [
    base + '11-项目实战/08-测试策略与集成验证.md',
  ],
  'fullstack-k8s-rollout': [
    base + '12-专题说明/运维与架构/04-Pod与Deployment.md',
    base + '12-专题说明/运维与架构/06-探针资源与滚动发布.md',
  ],
  'fullstack-k8s-service-path': [
    base + '12-专题说明/运维与架构/05-Service与流量入口.md',
    base + '12-专题说明/AI与执行机制/04-参考架构图的阅读方法.md',
  ],
  'fullstack-outbox-relay': [
    base + '12-专题说明/运维与架构/07-微服务与分布式一致性.md',
  ],
  'backend-saga-compensation': [
    base + '12-专题说明/运维与架构/07-微服务与分布式一致性.md',
  ],
}
