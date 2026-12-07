export const extraDiagrams = [
  {
    id: 'engineering-tree-shaking', title: 'Tree Shaking：使用关系与副作用共同决定保留', description: '不是按文件名删除，也不是仅搜索一个函数名是否出现。',
    reading: '构建器先解析入口和模块关系，再传播哪些导出与语句影响可观察结果。未使用的纯计算可以成为删除候选，但顶层注册、样式导入等副作用仍可能需要保留。sideEffects 与纯标注是开发者提供的承诺，错误标注可把必须的初始化一起删掉。生成产物后既看未使用标记是否消失，也运行注册与交互验证；字节减少不能证明行为仍正确。',
    notes: ['CommonJS 动态导出、间接访问与不同工具策略会限制静态判断，不是一律无法优化。', 'Tree Shaking 决定保留什么；代码分割决定放在哪里；压缩决定怎样表示。'],
    nodes: [{ id: 'entry', column: 0, row: 0, label: '入口与模块图', detail: '解析导入、导出和语句' }, { id: 'used', column: 0, row: 1, label: '传播可观察使用关系', detail: '跟踪真正被消费的结果' }, { id: 'effects', column: 1, row: 1, label: '分析或声明副作用', detail: '注册、样式与初始化政策' }, { id: 'select', column: 0, row: 2, label: '选择保留与删除候选', detail: '不能破坏求值语义' }, { id: 'emit', column: 0, row: 3, label: '生成优化后的产物', detail: '检查标记、依赖与体积' }, { id: 'verify', column: 1, row: 3, label: '验证必要副作用仍执行', detail: '结构断言加实际行为回归' }],
    edges: [{ from: 'entry', to: 'used' }, { from: 'used', to: 'effects', label: '两类信息' }, { from: 'used', to: 'select' }, { from: 'effects', to: 'select', label: '保留约束' }, { from: 'select', to: 'emit' }, { from: 'emit', to: 'verify', label: '行为验收' }],
    docs: ['view/learning/engineering/06-构建优化/51-TreeShaking诊断.md', 'view/learning/engineering/06-构建优化/52-sideEffects政策.md'],
  },
  {
    id: 'promise-combinators', title: '四种 Promise 组合器怎样选择终态', description: '输入顺序决定结果位置，结算顺序与成功条件决定何时完成。',
    reading: '四格是对同一组异步结果的不同组合契约。all 等全部成功，任一拒绝就拒绝；allSettled 等全部终态并记录每项状态；race 接受首个结算，不论成功或拒绝；any 接受首个成功，全部拒绝时产生 AggregateError。数组输出或聚合错误原因按输入顺序关联，不能按完成先后误配业务。组合器接收已有结果时，不会替你限制任务启动或取消其他在途工作。',
    notes: ['空输入：all / allSettled 成功为空数组；race 保持 pending；any 拒绝 AggregateError。', '遍历输入或采用元素时的错误也会影响组合结果；这些 API 不全属于 A+ 规范。'],
    nodes: [{ id: 'input', column: 0, row: 0, label: 'Iterable 输入', detail: '元素可为普通值或异步结果' }, { id: 'all', column: 0, row: 1, label: 'all：全部成功', detail: '结果数组；任一拒绝则拒绝' }, { id: 'settled', column: 1, row: 1, label: 'allSettled：全部终态', detail: '逐项 status 与值 / 原因' }, { id: 'race', column: 0, row: 2, label: 'race：首个结算', detail: '成功或拒绝都可胜出' }, { id: 'any', column: 1, row: 2, label: 'any：首个成功', detail: '全拒绝则 AggregateError' }],
    edges: [{ from: 'input', to: 'all', label: '全成功目标' }, { from: 'input', to: 'settled', label: '收集所有结果', offset: 0 }, { from: 'input', to: 'race', label: '首结算目标' }, { from: 'input', to: 'any', label: '首成功目标', offset: 20 }],
    docs: ['view/learning/promise/03-组合与控制/14-all全部成功.md', 'view/learning/promise/03-组合与控制/15-allSettled收集.md', 'view/learning/promise/03-组合与控制/16-race竞争.md', 'view/learning/promise/03-组合与控制/17-any首个成功.md'],
  },
  {
    id: 'node-v8-execution', title: 'V8 从源码到执行与优化', description: '概念路径；实际编译层级和触发条件随 V8 版本变化。',
    reading: '源码先被解析为语法结构，随后进入解释或编译执行路径。运行时收集的类型等反馈可让优化编译器生成更有针对性的机器码；假设不成立时，需要去优化并恢复到可保持语言语义的执行路径。不是每个函数都必然经历所有层级，也不能把某次微基准提速当作生产收益。V8 isolate 描述语言运行环境的隔离，Node 的事件循环、I/O 和 Worker 生命周期属于宿主的额外职责。',
    notes: ['JIT 优化不改变 JavaScript 对外语义，猜错类型必须能安全回退。', '执行路径不等于每个步骤都发生在主线程；引擎可使用内部辅助线程。'],
    nodes: [{ id: 'source', column: 0, row: 0, label: 'JavaScript 源码', detail: '模块 / 函数与词法结构' }, { id: 'parse', column: 0, row: 1, label: '解析与生成执行表示', detail: '不是直接逐字符解释' }, { id: 'run', column: 0, row: 2, label: '基线执行并收集反馈', detail: '实际值与热点影响后续策略' }, { id: 'optimize', column: 1, row: 2, label: '按假设优化机器码', detail: '只对适合的代码投入成本' }, { id: 'deopt', column: 1, row: 3, label: '假设失效与去优化', detail: '恢复正确语义后继续执行' }],
    edges: [{ from: 'source', to: 'parse' }, { from: 'parse', to: 'run' }, { from: 'run', to: 'optimize', label: '适合优化' }, { from: 'optimize', to: 'deopt', label: '假设变化' }, { from: 'deopt', to: 'run', label: '正确回退', dashed: true }],
    docs: ['view/learning/node/08-引擎与底层/01-V8执行与JIT.md'],
  },
  {
    id: 'python-decorator', title: 'Python 装饰器的定义与调用两个时点', description: '装饰器先接收函数并返回替代对象，调用时才进入包装器。',
    reading: '定义函数时，装饰器表达式先求值，再把函数对象传给装饰器，最终把返回对象绑定到原函数名。调用被装饰名字时，执行的是替代对象的调用行为；包装器可以调用原函数，再处理返回值和错误。装饰器并非每次调用才重新装配，也不会自动保存函数签名和元数据，需要 wraps 等手段。对 async 函数包装时还需让等待与异常归属保持在正确层。',
    notes: ['多层装饰器的应用顺序与表达式求值顺序要分开分析。', '装饰器可返回其他可调用对象；图中以常见 wrapper 函数为例。'],
    nodes: [{ id: 'define', column: 0, row: 0, label: '执行函数定义', detail: '创建原函数对象' }, { id: 'decorate', column: 0, row: 1, label: 'decorator 原函数', detail: '接收对象并返回 wrapper' }, { id: 'bind', column: 0, row: 2, label: '原名字绑定 wrapper', detail: '装配时点与调用时点分离' }, { id: 'call', column: 1, row: 0, label: '调用被装饰名字', detail: '实参传给替代可调用对象' }, { id: 'wrapper', column: 1, row: 1, label: 'wrapper 执行', detail: '前置逻辑 → 原函数 → 后置' }, { id: 'result', column: 1, row: 2, label: '返回值或错误', detail: '保持调用者契约与元数据' }],
    edges: [{ from: 'define', to: 'decorate' }, { from: 'decorate', to: 'bind' }, { from: 'call', to: 'wrapper' }, { from: 'wrapper', to: 'result' }, { from: 'bind', to: 'call', label: '后续调用', dashed: true }],
    docs: ['view/learning/python/02-进阶/03-02-装饰器.md'],
  },
]
