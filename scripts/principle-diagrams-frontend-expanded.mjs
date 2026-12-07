// 前端机制扩展图。只描述已核验的语义边界；React 源码图以 18.2 为教学模型。
// verifiedOn/sources 记录本轮官方资料核验，不用于宣称内部实现是稳定公共 API。
export const frontendExpandedDiagrams = [
  {
    "id": "javascript-lexical-stack-frames",
    "title": "调用栈与词法环境是两种关系",
    "description": "一次调用建立执行帧；名字查找沿定义位置关联的环境。",
    "reading": "左列的实线表示调用和返回：被调用函数进入栈顶，正常返回或异常展开后离开。横向箭头表示执行帧持有环境引用，右列虚线表示名字查找沿词法外层关系进行，而非沿调用者查找。栈帧退出不保证其环境立即释放；被闭包引用的绑定仍可能可达。异常不会自动撤销已经产生的副作用。",
    "notes": [
      "栈描述正在执行的调用；环境描述绑定及外层关联，不是同一个链表。",
      "图是语言语义模型，不要求引擎为每个绑定创建可观察的独立内存对象。"
    ],
    "nodes": [
      {
        "id": "caller",
        "column": 0,
        "row": 0,
        "label": "调用者执行",
        "detail": "记录继续执行的位置"
      },
      {
        "id": "outer",
        "column": 1,
        "row": 0,
        "label": "定义时的外层环境",
        "detail": "由代码词法嵌套决定"
      },
      {
        "id": "callee",
        "column": 0,
        "row": 1,
        "label": "被调用函数入栈",
        "detail": "建立本次参数与局部绑定"
      },
      {
        "id": "local",
        "column": 1,
        "row": 1,
        "label": "本次调用的环境",
        "detail": "先找局部，再找外层"
      },
      {
        "id": "run",
        "column": 0,
        "row": 2,
        "label": "运行函数体",
        "detail": "可继续发起嵌套调用"
      },
      {
        "id": "lookup",
        "column": 1,
        "row": 2,
        "label": "解析标识符",
        "detail": "不会转而搜索调用者局部"
      },
      {
        "id": "leave",
        "column": 0,
        "row": 3,
        "label": "返回或异常展开",
        "detail": "恢复调用者或寻找catch"
      },
      {
        "id": "retained",
        "column": 1,
        "row": 3,
        "label": "环境可能继续可达",
        "detail": "闭包可保留绑定关系"
      }
    ],
    "edges": [
      {
        "from": "caller",
        "to": "callee",
        "label": "调用"
      },
      {
        "from": "callee",
        "to": "run"
      },
      {
        "from": "run",
        "to": "leave"
      },
      {
        "from": "callee",
        "to": "local",
        "label": "关联"
      },
      {
        "from": "local",
        "to": "outer",
        "label": "未找到则向外",
        "dashed": true
      },
      {
        "from": "run",
        "to": "lookup",
        "label": "读取名字"
      },
      {
        "from": "leave",
        "to": "retained",
        "label": "引用仍在时",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/javascript/02-作用域与对象/13-词法作用域.md",
      "view/learning/javascript/02-作用域与对象/14-执行上下文.md",
      "view/learning/javascript/02-作用域与对象/15-调用栈与递归.md",
      "view/problem/词法作用域.md",
      "view/problem/前端一些题2.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Closures"
    ]
  },
  {
    "id": "javascript-this-call-site",
    "title": "this 由调用形式决定",
    "description": "普通函数、绑定函数、箭头函数与构造调用需要分别判断。",
    "reading": "图中分支由调用者采用的表达式决定，不能只看函数定义处。普通方法调用把点号前的对象作为接收者；提取后独立调用会失去这层关系，严格模式下通常得到 undefined。call/apply 明确传入接收者，bind 保存普通调用的接收者；箭头函数沿外层捕获 this，无法再用这些方法改绑。new 的构造语义另行处理，构造返回对象还可替代新实例。",
    "notes": [
      "对象包含一个函数属性，不代表函数永久绑定该对象。",
      "new 调用绑定函数时忽略其绑定接收者；箭头函数不能作为构造器。"
    ],
    "nodes": [
      {
        "id": "call",
        "column": 0,
        "row": 0,
        "label": "观察实际调用表达式",
        "detail": "先区分普通与构造调用"
      },
      {
        "id": "arrow",
        "column": 1,
        "row": 0,
        "label": "箭头函数",
        "detail": "沿外层环境取得this"
      },
      {
        "id": "method",
        "column": 0,
        "row": 1,
        "label": "对象方法调用",
        "detail": "obj.method()保留接收者"
      },
      {
        "id": "plain",
        "column": 1,
        "row": 1,
        "label": "提取后独立调用",
        "detail": "严格模式通常为undefined"
      },
      {
        "id": "explicit",
        "column": 0,
        "row": 2,
        "label": "call或apply调用",
        "detail": "显式提供接收者与参数"
      },
      {
        "id": "bound",
        "column": 1,
        "row": 2,
        "label": "bind产生新函数",
        "detail": "普通调用采用绑定接收者"
      },
      {
        "id": "construct",
        "column": 0,
        "row": 3,
        "label": "new构造调用",
        "detail": "建立实例并执行构造语义"
      },
      {
        "id": "result",
        "column": 1,
        "row": 3,
        "label": "函数体访问this",
        "detail": "读取最终选定的接收者"
      }
    ],
    "edges": [
      {
        "from": "call",
        "to": "arrow",
        "label": "若为箭头"
      },
      {
        "from": "call",
        "to": "method",
        "label": "普通方法"
      },
      {
        "from": "method",
        "to": "plain",
        "label": "提取后改变",
        "dashed": true
      },
      {
        "from": "call",
        "to": "explicit",
        "label": "显式调用",
        "dashed": true
      },
      {
        "from": "explicit",
        "to": "bound",
        "label": "可预先绑定",
        "dashed": true
      },
      {
        "from": "construct",
        "to": "result",
        "label": "构造规则"
      },
      {
        "from": "method",
        "to": "result",
        "label": "接收者",
        "dashed": true
      },
      {
        "from": "arrow",
        "to": "result",
        "label": "词法关联",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/javascript/02-作用域与对象/17-this调用规则.md",
      "view/learning/javascript/02-作用域与对象/18-call-apply-bind.md",
      "view/learning/javascript/02-作用域与对象/21-Class与私有字段.md",
      "view/learningNotes/15.原型链.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/this"
    ]
  },
  {
    "id": "javascript-prototype-property-lookup",
    "title": "原型链：读属性与写属性分开理解",
    "description": "查找沿内部原型关联继续；写入还受描述符与接收者约束。",
    "reading": "从对象读取属性时，运行时先检查自有属性，再沿原型关联查找，直到命中或到达 null；如果命中访问器，getter 的接收者仍与本次访问有关。右侧给出赋值的另一条路径：继承到可写数据属性时通常在接收者上建立自有属性，继承 setter 则可能执行函数；只读属性或不可扩展对象可能导致写入失败。原型上的同名属性不会因为实例覆盖而自动被修改。",
    "notes": [
      "构造器的 prototype 属性与实例的内部原型不是同一个对象位置。",
      "读取继承属性不能证明输入拥有该字段；外部数据检查可使用 Object.hasOwn。"
    ],
    "nodes": [
      {
        "id": "object",
        "column": 0,
        "row": 0,
        "label": "读取对象的属性",
        "detail": "从本次接收者开始"
      },
      {
        "id": "assign",
        "column": 1,
        "row": 0,
        "label": "给接收者属性赋值",
        "detail": "写入规则不是反向查找"
      },
      {
        "id": "own",
        "column": 0,
        "row": 1,
        "label": "检查自有属性",
        "detail": "命中描述符或继续查找"
      },
      {
        "id": "descriptor",
        "column": 1,
        "row": 1,
        "label": "检查相关描述符",
        "detail": "可写数据、setter或禁止"
      },
      {
        "id": "proto",
        "column": 0,
        "row": 2,
        "label": "沿内部原型继续",
        "detail": "重复查找直到null"
      },
      {
        "id": "write",
        "column": 1,
        "row": 2,
        "label": "建立自有值或调setter",
        "detail": "可能失败，不必修改原型"
      },
      {
        "id": "answer",
        "column": 0,
        "row": 3,
        "label": "返回值或undefined",
        "detail": "getter也可能抛异常"
      },
      {
        "id": "shadow",
        "column": 1,
        "row": 3,
        "label": "后续读取被自有值遮蔽",
        "detail": "原型共享行为仍然存在"
      }
    ],
    "edges": [
      {
        "from": "object",
        "to": "own"
      },
      {
        "from": "own",
        "to": "proto",
        "label": "自有属性缺失"
      },
      {
        "from": "proto",
        "to": "answer",
        "label": "命中或到null"
      },
      {
        "from": "assign",
        "to": "descriptor"
      },
      {
        "from": "descriptor",
        "to": "write",
        "label": "遵循规则"
      },
      {
        "from": "write",
        "to": "shadow"
      },
      {
        "from": "own",
        "to": "answer",
        "label": "直接命中",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/javascript/01-语言基础/10-对象与属性.md",
      "view/learning/javascript/02-作用域与对象/19-原型链.md",
      "view/learning/javascript/02-作用域与对象/20-继承与组合.md",
      "view/learning/javascript/02-作用域与对象/21-Class与私有字段.md",
      "view/learningNotes/15.原型链.md",
      "view/problem/前端一些题.md",
      "view/learning/javascript/04-浏览器与安全/49-原型污染.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Inheritance_and_the_prototype_chain"
    ]
  },
  {
    "id": "javascript-clone-object-graph",
    "title": "复制的是对象图，而不只是树",
    "description": "保留共享身份和环，需要在递归之前登记源对象。",
    "reading": "左列比较原对象与浅拷贝容器：容器身份不同，嵌套引用仍指向同一个对象，所以修改内部对象会被双方观察。右列是深拷贝的身份表：先为源对象建立副本并登记，再复制子边；遇到已登记对象直接复用副本，才能同时保留环与多处共享。类型分派决定哪些内建对象受支持，复制失败必须显式暴露，不能静默变成空对象。",
    "notes": [
      "structuredClone 的支持范围不同于自定义递归；函数、DOM节点等不能任意克隆。",
      "Transfer 是转移可转移资源的所有权，可能使源缓冲区失效，不是普通复制。"
    ],
    "nodes": [
      {
        "id": "source",
        "column": 0,
        "row": 0,
        "label": "源容器",
        "detail": "内部边指向嵌套对象"
      },
      {
        "id": "target",
        "column": 1,
        "row": 0,
        "label": "深拷贝新容器",
        "detail": "先创建并登记对应关系"
      },
      {
        "id": "shallow",
        "column": 0,
        "row": 1,
        "label": "浅拷贝容器",
        "detail": "仅复制当前层的属性值"
      },
      {
        "id": "seen",
        "column": 1,
        "row": 1,
        "label": "查询源对象身份表",
        "detail": "已见对象直接返回副本"
      },
      {
        "id": "shared",
        "column": 0,
        "row": 2,
        "label": "共享同一个嵌套对象",
        "detail": "两侧修改可相互可见"
      },
      {
        "id": "children",
        "column": 1,
        "row": 2,
        "label": "递归复制支持的子边",
        "detail": "每个源对象只建一个副本"
      },
      {
        "id": "mutation",
        "column": 0,
        "row": 3,
        "label": "容器不同仍会串改",
        "detail": "浅层冻结也未冻结内部"
      },
      {
        "id": "cycle",
        "column": 1,
        "row": 3,
        "label": "恢复环与共享关系",
        "detail": "依据身份而非JSON文本"
      }
    ],
    "edges": [
      {
        "from": "source",
        "to": "shallow",
        "label": "浅复制"
      },
      {
        "from": "shallow",
        "to": "shared"
      },
      {
        "from": "shared",
        "to": "mutation"
      },
      {
        "from": "target",
        "to": "seen"
      },
      {
        "from": "seen",
        "to": "children",
        "label": "尚未登记子对象"
      },
      {
        "from": "children",
        "to": "cycle"
      },
      {
        "from": "children",
        "to": "seen",
        "label": "遇到重复身份",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/javascript/02-作用域与对象/22-浅拷贝与共享身份.md",
      "view/learning/javascript/02-作用域与对象/23-深拷贝与structuredClone.md",
      "view/learning/javascript/02-作用域与对象/24-解构与展开.md",
      "view/learning/javascript/07-手写与项目/66-手写深拷贝.md",
      "view/learning/typescript/05-完整项目/06-状态管理与快照.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://developer.mozilla.org/en-US/docs/Web/API/Window/structuredClone"
    ]
  },
  {
    "id": "javascript-iterator-generator-resume",
    "title": "迭代协议：消费方驱动暂停与恢复",
    "description": "next 不是背景运行；提前结束还需要考虑 return 与 finally。",
    "reading": "左列是消费方的一次次 next 调用，右列是 Generator 保存的暂停状态。首次 next 开始执行函数体，到 yield 才交还结果；后续 next 的参数进入上一个 yield 表达式，函数继续向下执行。done 为 true 表示迭代结束，不能把生成器当作自动并行任务。for...of 在适用的提前退出场景会尝试 IteratorClose；资源释放仍取决于迭代器是否实现关闭协议，不能只丢弃引用。",
    "notes": [
      "Iterable 提供迭代器，Iterator 提供 next；两种角色可以由同一对象承担。",
      "普通 Generator 的协议本身同步；异步迭代还要采用对应的异步协议。"
    ],
    "nodes": [
      {
        "id": "iterable",
        "column": 0,
        "row": 0,
        "label": "取得迭代器",
        "detail": "调用Symbol.iterator"
      },
      {
        "id": "suspended",
        "column": 1,
        "row": 0,
        "label": "Generator尚未执行",
        "detail": "调用函数只取得迭代器"
      },
      {
        "id": "next",
        "column": 0,
        "row": 1,
        "label": "消费方调用next",
        "detail": "首次参数不进入函数体"
      },
      {
        "id": "running",
        "column": 1,
        "row": 1,
        "label": "开始或恢复执行",
        "detail": "一直运行到yield或结束"
      },
      {
        "id": "value",
        "column": 0,
        "row": 2,
        "label": "接收value与done",
        "detail": "决定使用结果还是继续"
      },
      {
        "id": "yield",
        "column": 1,
        "row": 2,
        "label": "yield保存暂停位置",
        "detail": "下次参数成为表达式结果"
      },
      {
        "id": "close",
        "column": 0,
        "row": 3,
        "label": "结束或提前退出",
        "detail": "必要时调用return关闭"
      },
      {
        "id": "finally",
        "column": 1,
        "row": 3,
        "label": "清理或最终完成",
        "detail": "释放已取得的资源"
      }
    ],
    "edges": [
      {
        "from": "iterable",
        "to": "next"
      },
      {
        "from": "next",
        "to": "running",
        "label": "驱动"
      },
      {
        "from": "running",
        "to": "yield",
        "label": "尚未结束"
      },
      {
        "from": "yield",
        "to": "value",
        "label": "交出结果"
      },
      {
        "from": "value",
        "to": "next",
        "label": "继续消费",
        "dashed": true
      },
      {
        "from": "value",
        "to": "close",
        "label": "停止消费"
      },
      {
        "from": "close",
        "to": "finally",
        "label": "关闭协议"
      },
      {
        "from": "running",
        "to": "finally",
        "label": "正常结束",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/javascript/02-作用域与对象/28-迭代器协议.md",
      "view/learning/javascript/02-作用域与对象/29-Generator暂停恢复.md",
      "view/learning/javascript/01-语言基础/07-循环与遍历.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Generator"
    ]
  },
  {
    "id": "javascript-event-delegation-boundary",
    "title": "事件委派：传播路径与目标归属",
    "description": "容器监听动态后代，匹配到按钮后还要确认其所属容器。",
    "reading": "左列箭头描述可传播事件沿树经过捕获、目标与冒泡阶段；并非所有事件都冒泡，监听器选项也影响执行。右列是容器监听器自己的处理顺序：从实际 target 向上找操作元素，再验证它确实属于当前容器和预期列表，最后用稳定 id 发出业务动作。preventDefault 控制可取消的默认动作，stopPropagation 控制传播，二者不能互相替代。",
    "notes": [
      "target 是事件源，currentTarget 是当前监听器所在节点；异步处理前保存所需数据。",
      "Shadow DOM 的重定向和组合路径有独立边界，不能假定 closest 总能跨越。"
    ],
    "nodes": [
      {
        "id": "root",
        "column": 0,
        "row": 0,
        "label": "祖先捕获阶段",
        "detail": "沿传播路径走向目标"
      },
      {
        "id": "listener",
        "column": 1,
        "row": 0,
        "label": "容器上的监听器",
        "detail": "无需给每一行单独绑定"
      },
      {
        "id": "target",
        "column": 0,
        "row": 1,
        "label": "事件到达目标",
        "detail": "target可能是按钮内部图标"
      },
      {
        "id": "match",
        "column": 1,
        "row": 1,
        "label": "从target寻找操作元素",
        "detail": "closest可能返回空"
      },
      {
        "id": "bubble",
        "column": 0,
        "row": 2,
        "label": "可冒泡事件向上",
        "detail": "监听器可在容器接收"
      },
      {
        "id": "owner",
        "column": 1,
        "row": 2,
        "label": "核验容器与列表归属",
        "detail": "排除嵌套列表误匹配"
      },
      {
        "id": "default",
        "column": 0,
        "row": 3,
        "label": "单独判断默认行为",
        "detail": "可取消时才阻止默认"
      },
      {
        "id": "action",
        "column": 1,
        "row": 3,
        "label": "用稳定id派发动作",
        "detail": "状态改变后再更新界面"
      }
    ],
    "edges": [
      {
        "from": "root",
        "to": "target"
      },
      {
        "from": "target",
        "to": "bubble"
      },
      {
        "from": "bubble",
        "to": "listener",
        "label": "到达容器"
      },
      {
        "from": "listener",
        "to": "match"
      },
      {
        "from": "match",
        "to": "owner",
        "label": "匹配成功"
      },
      {
        "from": "owner",
        "to": "action",
        "label": "属于当前列表"
      },
      {
        "from": "bubble",
        "to": "default",
        "label": "传播与默认分开",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/javascript/04-浏览器与安全/43-DOM事件传播.md",
      "view/learning/javascript/04-浏览器与安全/44-事件委派.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting/Event_bubbling"
    ]
  },
  {
    "id": "browser-render-invalidation-pipeline",
    "title": "浏览器渲染：从失效到屏幕",
    "description": "布局读取可能迫使挂起的样式与布局先完成。",
    "reading": "图中从文档与样式输入到样式计算、布局、绘制和合成，表示主要依赖关系，并非每一帧都重新执行所有步骤。右侧的写入可能使样式或几何信息失效；随后读取尺寸时，浏览器可能为返回正确值同步完成必要的计算。合成能复用已有图层但也有资源成本，transform 不等于无条件零开销。任务完成、DOM 更新与屏幕实际绘制是不同观察点。",
    "notes": [
      "解析、资源下载与脚本执行可能交错；本图聚焦渲染依赖，不提供完整网络时序。",
      "先批量读取、再批量写入可减少反复强制布局，仍应通过真实录制量测。"
    ],
    "nodes": [
      {
        "id": "input",
        "column": 0,
        "row": 0,
        "label": "DOM与样式输入",
        "detail": "资源与脚本可能改变它们"
      },
      {
        "id": "write",
        "column": 1,
        "row": 0,
        "label": "脚本修改样式或结构",
        "detail": "使一部分渲染信息失效"
      },
      {
        "id": "style",
        "column": 0,
        "row": 1,
        "label": "计算样式",
        "detail": "确定节点实际样式"
      },
      {
        "id": "read",
        "column": 1,
        "row": 1,
        "label": "脚本读取几何信息",
        "detail": "可能要求先刷新必要计算"
      },
      {
        "id": "layout",
        "column": 0,
        "row": 2,
        "label": "布局",
        "detail": "计算位置与几何尺寸"
      },
      {
        "id": "invalid",
        "column": 1,
        "row": 2,
        "label": "后续写入再次失效",
        "detail": "读写交错可重复布局"
      },
      {
        "id": "paint",
        "column": 0,
        "row": 3,
        "label": "绘制与栅格化",
        "detail": "形成可复用的绘制结果"
      },
      {
        "id": "composite",
        "column": 1,
        "row": 3,
        "label": "合成并呈现",
        "detail": "不保证每次任务都绘制"
      }
    ],
    "edges": [
      {
        "from": "input",
        "to": "style"
      },
      {
        "from": "style",
        "to": "layout"
      },
      {
        "from": "layout",
        "to": "paint"
      },
      {
        "from": "paint",
        "to": "composite"
      },
      {
        "from": "write",
        "to": "read"
      },
      {
        "from": "read",
        "to": "layout",
        "label": "必要时同步刷新"
      },
      {
        "from": "read",
        "to": "invalid",
        "label": "再写入"
      },
      {
        "from": "invalid",
        "to": "style",
        "label": "标记需更新",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/javascript/04-浏览器与安全/45-浏览器渲染.md",
      "view/problem/浏览器渲染网页过程.md",
      "view/problem/前端性能问题.md",
      "view/problem/FP、FCP、FMP、LCP都是什么P.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/How_browsers_work"
    ]
  },
  {
    "id": "browser-fetch-response-boundaries",
    "title": "Fetch：请求完成、HTTP状态与响应体",
    "description": "网络可达、浏览器可读和业务成功是不同判断。",
    "reading": "左列按调用方真实等待的步骤展开：fetch 得到 Response 后仍需判断 HTTP 状态，再读取响应体并做结构校验。HTTP 404 通常不会让 fetch 自身拒绝；取消、网络失败和浏览器策略限制则可能使其拒绝。右列是跨源访问的浏览器边界，某些请求先进行预检，未通过时业务请求可能尚未发送；也可能请求已发出但响应不可读。因此 CORS 错误不能证明服务端没有产生副作用。",
    "notes": [
      "no-cors 通常得到不透明响应，不能用来绕过响应读取限制。",
      "客户端可读性不替代服务端认证授权；响应体只能按约定消费，流读取还要有容量与清理策略。"
    ],
    "nodes": [
      {
        "id": "request",
        "column": 0,
        "row": 0,
        "label": "构造请求并调用fetch",
        "detail": "传递方法、头、凭据与signal"
      },
      {
        "id": "policy",
        "column": 1,
        "row": 0,
        "label": "浏览器执行跨源策略",
        "detail": "适用时先发预检"
      },
      {
        "id": "response",
        "column": 0,
        "row": 1,
        "label": "得到Response",
        "detail": "先检查status与ok"
      },
      {
        "id": "blocked",
        "column": 1,
        "row": 1,
        "label": "策略不允许读取",
        "detail": "调用方可能只得到网络类失败"
      },
      {
        "id": "body",
        "column": 0,
        "row": 2,
        "label": "读取响应体",
        "detail": "仍可能失败或被取消"
      },
      {
        "id": "parse",
        "column": 1,
        "row": 2,
        "label": "校验媒体类型和结构",
        "detail": "JSON可解析不等于业务有效"
      },
      {
        "id": "business",
        "column": 0,
        "row": 3,
        "label": "进入业务状态处理",
        "detail": "成功、缺失、冲突分别处理"
      },
      {
        "id": "cleanup",
        "column": 1,
        "row": 3,
        "label": "结束或取消资源",
        "detail": "释放流锁与事件监听"
      }
    ],
    "edges": [
      {
        "from": "request",
        "to": "policy",
        "label": "浏览器跨源时"
      },
      {
        "from": "request",
        "to": "response",
        "label": "获得响应",
        "dashed": true
      },
      {
        "from": "policy",
        "to": "blocked",
        "label": "校验不通过"
      },
      {
        "from": "response",
        "to": "body",
        "label": "状态符合预期"
      },
      {
        "from": "body",
        "to": "parse"
      },
      {
        "from": "parse",
        "to": "business",
        "label": "结构与范围通过"
      },
      {
        "from": "body",
        "to": "cleanup",
        "label": "完成或异常"
      },
      {
        "from": "blocked",
        "to": "cleanup",
        "label": "本次调用结束",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/javascript/04-浏览器与安全/47-Fetch网络请求.md",
      "view/learning/javascript/07-手写与项目/68-Fetch包装项目.md",
      "view/learning/typescript/05-完整项目/02-类型安全HTTP客户端.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch",
      "https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS"
    ]
  },
  {
    "id": "javascript-gc-retaining-paths",
    "title": "垃圾回收看可达路径",
    "description": "循环本身不一定泄漏，长期根引用才决定是否仍可达。",
    "reading": "实线表示仍存在的强引用路径：长期对象、事件监听器或计时任务可能经闭包保留业务对象与脱离文档的节点。清理时要切断实际保留路径，而不是只把某个局部变量置空。右侧对比弱关联：WeakMap 不因其键关联本身强行保留键，但其他强引用仍会保留对象。只有全部有效强保留路径消失后对象才可能回收，图中不承诺回收时机或立即降低进程内存。",
    "notes": [
      "内存可回收与文件、连接、计时器关闭是两种责任；外部资源应显式释放。",
      "堆快照要沿 retaining path 找所有者，不能凭一个环或一次内存峰值判泄漏。"
    ],
    "nodes": [
      {
        "id": "root",
        "column": 0,
        "row": 0,
        "label": "长期可达的根与所有者",
        "detail": "全局状态、监听器、定时任务"
      },
      {
        "id": "weak",
        "column": 1,
        "row": 0,
        "label": "WeakMap弱键关联",
        "detail": "不提供可枚举的回收观测"
      },
      {
        "id": "closure",
        "column": 0,
        "row": 1,
        "label": "回调或闭包",
        "detail": "仍可访问被捕获对象"
      },
      {
        "id": "other",
        "column": 1,
        "row": 1,
        "label": "其他强引用仍存在",
        "detail": "弱键并不能越过这些引用"
      },
      {
        "id": "object",
        "column": 0,
        "row": 2,
        "label": "业务对象或脱离DOM节点",
        "detail": "离开页面不必然不可达"
      },
      {
        "id": "release",
        "column": 1,
        "row": 2,
        "label": "取消任务与解除订阅",
        "detail": "切断所有者保留路径"
      },
      {
        "id": "cycle",
        "column": 0,
        "row": 3,
        "label": "仅内部循环而无根路径",
        "detail": "仍然可能被追踪式GC回收"
      },
      {
        "id": "eligible",
        "column": 1,
        "row": 3,
        "label": "不再可达后可回收",
        "detail": "由引擎决定实际回收时机"
      }
    ],
    "edges": [
      {
        "from": "root",
        "to": "closure",
        "label": "强引用"
      },
      {
        "from": "closure",
        "to": "object",
        "label": "保留"
      },
      {
        "from": "other",
        "to": "object",
        "label": "仍可达"
      },
      {
        "from": "root",
        "to": "release",
        "label": "生命周期结束",
        "dashed": true
      },
      {
        "from": "release",
        "to": "eligible",
        "label": "无其他路径"
      },
      {
        "from": "weak",
        "to": "eligible",
        "label": "键不再被强保留",
        "dashed": true
      },
      {
        "from": "cycle",
        "to": "eligible",
        "label": "孤立循环",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/javascript/02-作用域与对象/27-WeakMap与WeakSet.md",
      "view/learning/javascript/05-高阶机制与设计/58-垃圾回收与内存.md",
      "view/learning/javascript/02-作用域与对象/16-闭包与生命周期.md",
      "view/problem/前端一些题.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Memory_management"
    ]
  },
  {
    "id": "javascript-proxy-reflect-receiver",
    "title": "Proxy 与 Reflect：把 receiver 传到底",
    "description": "拦截属性操作时，访问器中的 this 需要保留原接收者。",
    "reading": "左列从代理属性访问进入 get/set trap，trap 可以观察操作，却仍要遵守对象不变量。横向箭头把操作转交 Reflect，并保留 receiver；当目标或原型上命中访问器时，getter/setter 的 this 才与原来的接收者保持关联。直接写 target[key] 可能使 getter 内部读取绕过代理。右列最后说明结果仍可能是失败或异常，Reflect 并不是忽略只读规则的后门。",
    "notes": [
      "代理与原对象身份不同，Map等内部槽及私有字段可能有额外接收者限制。",
      "最小响应式实现只覆盖声明过的操作；get/set 不能自动覆盖枚举、删除和集合语义。"
    ],
    "nodes": [
      {
        "id": "access",
        "column": 0,
        "row": 0,
        "label": "通过代理读取或写入",
        "detail": "调用者提供原始接收者"
      },
      {
        "id": "receiver",
        "column": 1,
        "row": 0,
        "label": "保留receiver",
        "detail": "可能与target不是同一对象"
      },
      {
        "id": "trap",
        "column": 0,
        "row": 1,
        "label": "进入get或set拦截",
        "detail": "可记录依赖或检查操作"
      },
      {
        "id": "reflect",
        "column": 1,
        "row": 1,
        "label": "Reflect转发操作",
        "detail": "显式传入target、键、receiver"
      },
      {
        "id": "descriptor",
        "column": 0,
        "row": 2,
        "label": "目标或原型描述符",
        "detail": "数据属性或访问器"
      },
      {
        "id": "getter",
        "column": 1,
        "row": 2,
        "label": "访问器使用receiver",
        "detail": "内部this读取仍走相应路径"
      },
      {
        "id": "invariant",
        "column": 0,
        "row": 3,
        "label": "满足对象不变量",
        "detail": "只读与不可扩展限制仍在"
      },
      {
        "id": "result",
        "column": 1,
        "row": 3,
        "label": "返回结果或异常",
        "detail": "set的布尔结果要正确交付"
      }
    ],
    "edges": [
      {
        "from": "access",
        "to": "trap"
      },
      {
        "from": "access",
        "to": "receiver",
        "label": "接收者关联"
      },
      {
        "from": "trap",
        "to": "reflect",
        "label": "转发"
      },
      {
        "from": "reflect",
        "to": "descriptor",
        "label": "按内部语义"
      },
      {
        "from": "descriptor",
        "to": "getter",
        "label": "若为访问器"
      },
      {
        "from": "descriptor",
        "to": "invariant",
        "label": "规则约束"
      },
      {
        "from": "getter",
        "to": "result"
      },
      {
        "from": "invariant",
        "to": "result"
      }
    ],
    "docs": [
      "view/learning/javascript/05-高阶机制与设计/54-Proxy拦截.md",
      "view/learning/javascript/05-高阶机制与设计/55-Reflect默认语义.md",
      "view/learning/vue/04-原理与源码/42-Proxy.md",
      "view/learning/vue/04-原理与源码/43-Reflect.md",
      "view/vue-problem/Vue3源码.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Reflect/get"
    ]
  },
  {
    "id": "javascript-emitter-reentrant-dispatch",
    "title": "Emitter：重入、一次性监听与订阅快照",
    "description": "同步分发可能再次触发同一事件，清理时机决定能否只执行一次。",
    "reading": "事件所有者把监听关系登记到集合，emit 开始时按项目约定取得本轮快照。一次性包装器应先解除订阅再调用用户函数，否则用户函数重入 emit 会再次看到它。快照让本轮遍历不被随意增删扰乱，但删除后是否仍执行本轮已捕获监听器属于具体实现契约，应由测试固定。异常向上传播还是收集继续也要显式选择，不能由集合类型替你决定。",
    "notes": [
      "事件总线只负责进程内通知，不是持久消息队列或可靠重试机制。",
      "同步回调返回 Promise 时，emit 不会自然等它完成；异步分发需要单独接口。"
    ],
    "nodes": [
      {
        "id": "subscribe",
        "column": 0,
        "row": 0,
        "label": "登记监听器",
        "detail": "保存事件名与函数身份"
      },
      {
        "id": "snapshot",
        "column": 1,
        "row": 0,
        "label": "emit取得本轮快照",
        "detail": "约定本轮可见的监听集合"
      },
      {
        "id": "once",
        "column": 0,
        "row": 1,
        "label": "遇到once包装器",
        "detail": "先解除自己的订阅"
      },
      {
        "id": "invoke",
        "column": 1,
        "row": 1,
        "label": "调用用户回调",
        "detail": "用户代码可再次emit"
      },
      {
        "id": "nested",
        "column": 0,
        "row": 2,
        "label": "重入同一事件",
        "detail": "已移除的once不再出现"
      },
      {
        "id": "error",
        "column": 1,
        "row": 2,
        "label": "监听器可能抛错",
        "detail": "按契约中断或收集异常"
      },
      {
        "id": "off",
        "column": 0,
        "row": 3,
        "label": "所有者执行off清理",
        "detail": "返回幂等的解除函数"
      },
      {
        "id": "end",
        "column": 1,
        "row": 3,
        "label": "本轮结束",
        "detail": "新订阅何时可见由契约决定"
      }
    ],
    "edges": [
      {
        "from": "subscribe",
        "to": "snapshot",
        "label": "触发事件"
      },
      {
        "from": "snapshot",
        "to": "once",
        "label": "一次性监听"
      },
      {
        "from": "once",
        "to": "invoke",
        "label": "移除后再调用"
      },
      {
        "from": "invoke",
        "to": "nested",
        "label": "允许重入",
        "dashed": true
      },
      {
        "from": "invoke",
        "to": "error"
      },
      {
        "from": "error",
        "to": "end",
        "label": "按错误策略"
      },
      {
        "from": "subscribe",
        "to": "off",
        "label": "所有者结束",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/javascript/05-高阶机制与设计/57-观察者与发布订阅.md",
      "view/learning/javascript/07-手写与项目/67-手写Emitter.md",
      "view/learning/typescript/05-完整项目/05-类型安全事件总线.md",
      "view/learningNotes/14.设计模式.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Functions"
    ]
  },
  {
    "id": "javascript-store-command-snapshot",
    "title": "状态仓库：动作、状态所有权与订阅",
    "description": "界面报告意图，仓库更新权威状态，再发出可读快照。",
    "reading": "左列表示一次业务动作经过校验和状态转换；右列表示消费者如何订阅、读取和绘制。调用方不能通过修改返回快照偷偷改变仓库内部状态，持久化适配器也不应成为新的权威副本。异步副作用在仓库外协调，返回结果提交前应验证它仍属于当前任务或版本。解除订阅是消费者生命周期的责任；不可变快照不等于自动深冻结、跨标签同步或数据库事务。",
    "notes": [
      "这张图对应课程的受控仓库模式，不要求所有状态库都采用相同内部实现。",
      "保存失败要向用户可见；重新加载时校验版本和结构，不能默认旧存储总是可信。"
    ],
    "nodes": [
      {
        "id": "intent",
        "column": 0,
        "row": 0,
        "label": "界面发出业务动作",
        "detail": "使用稳定id与完整意图"
      },
      {
        "id": "subscribe",
        "column": 1,
        "row": 0,
        "label": "消费者订阅仓库",
        "detail": "保存解除订阅函数"
      },
      {
        "id": "validate",
        "column": 0,
        "row": 1,
        "label": "校验输入与当前状态",
        "detail": "拒绝无效或过期动作"
      },
      {
        "id": "read",
        "column": 1,
        "row": 1,
        "label": "读取受控快照",
        "detail": "不能借引用修改内部状态"
      },
      {
        "id": "reduce",
        "column": 0,
        "row": 2,
        "label": "产生下一份权威状态",
        "detail": "保持约定的不变量"
      },
      {
        "id": "render",
        "column": 1,
        "row": 2,
        "label": "按快照更新界面",
        "detail": "绘制不反向修改快照"
      },
      {
        "id": "notify",
        "column": 0,
        "row": 3,
        "label": "提交后通知订阅者",
        "detail": "按契约处理重入与错误"
      },
      {
        "id": "persist",
        "column": 1,
        "row": 3,
        "label": "持久化适配与错误反馈",
        "detail": "保存协议独立于状态转换"
      }
    ],
    "edges": [
      {
        "from": "intent",
        "to": "validate"
      },
      {
        "from": "validate",
        "to": "reduce",
        "label": "通过"
      },
      {
        "from": "reduce",
        "to": "notify"
      },
      {
        "from": "notify",
        "to": "read",
        "label": "订阅通知",
        "dashed": true
      },
      {
        "from": "subscribe",
        "to": "read",
        "label": "首次读取"
      },
      {
        "from": "read",
        "to": "render"
      },
      {
        "from": "notify",
        "to": "persist",
        "label": "按策略保存"
      },
      {
        "from": "render",
        "to": "intent",
        "label": "用户下一次操作",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/javascript/07-手写与项目/71-状态管理项目.md",
      "view/learning/javascript/07-手写与项目/72-学习清单完整项目.md",
      "view/learning/typescript/05-完整项目/06-状态管理与快照.md",
      "view/learning/react/02-项目实战/02-状态与组件实现.md",
      "view/learning/react/02-项目实战/03-持久化与样式.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://react.dev/learn/choosing-the-state-structure"
    ]
  },
  {
    "id": "javascript-debounce-throttle-timing",
    "title": "防抖与节流管理的是不同时间约束",
    "description": "左侧等待安静窗口，右侧控制连续输入的执行频率。",
    "reading": "两列是独立策略，不是先防抖再节流。防抖每次输入重置等待窗口，仅在符合策略的安静期执行最后一份参数；持续输入时可能一直不执行。节流按约定开放执行窗口，leading 与 trailing 决定边界输入怎样处理。定时器到期只让回调有机会排队，并非精确时钟；取消计时器与取消已发出的网络请求也是两层工作。",
    "notes": [
      "搜索结果还需要 AbortSignal 或版本检查，防抖本身不能阻止旧响应覆盖新状态。",
      "组件卸载后清理计时器和保存的参数引用；flush与cancel要有明确且可测试的契约。"
    ],
    "nodes": [
      {
        "id": "debounceInput",
        "column": 0,
        "row": 0,
        "label": "防抖收到输入",
        "detail": "保存本次参数与接收者"
      },
      {
        "id": "throttleInput",
        "column": 1,
        "row": 0,
        "label": "节流收到输入",
        "detail": "检查当前执行窗口"
      },
      {
        "id": "reset",
        "column": 0,
        "row": 1,
        "label": "取消旧计时并重设",
        "detail": "窗口从最近一次输入算起"
      },
      {
        "id": "window",
        "column": 1,
        "row": 1,
        "label": "窗口允许则执行",
        "detail": "否则按策略记住末次参数"
      },
      {
        "id": "quiet",
        "column": 0,
        "row": 2,
        "label": "达到安静等待条件",
        "detail": "宿主仍可能延迟实际回调"
      },
      {
        "id": "trailing",
        "column": 1,
        "row": 2,
        "label": "窗口结束处理尾次",
        "detail": "leading与trailing分别约定"
      },
      {
        "id": "execute",
        "column": 0,
        "row": 3,
        "label": "执行最后一份输入",
        "detail": "执行中产生的请求另行管理"
      },
      {
        "id": "dispose",
        "column": 1,
        "row": 3,
        "label": "清理计时器与引用",
        "detail": "卸载不留下延迟调用"
      }
    ],
    "edges": [
      {
        "from": "debounceInput",
        "to": "reset"
      },
      {
        "from": "reset",
        "to": "quiet"
      },
      {
        "from": "quiet",
        "to": "execute",
        "label": "未被新输入重置"
      },
      {
        "from": "throttleInput",
        "to": "window"
      },
      {
        "from": "window",
        "to": "trailing"
      },
      {
        "from": "trailing",
        "to": "dispose",
        "label": "生命周期结束",
        "dashed": true
      },
      {
        "from": "execute",
        "to": "dispose",
        "label": "同样需要清理",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/javascript/06-性能与工程/59-防抖.md",
      "view/learning/javascript/06-性能与工程/60-节流.md",
      "view/learningNotes/1.函数防抖和节流.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://developer.mozilla.org/en-US/docs/Glossary/Debounce",
      "https://developer.mozilla.org/en-US/docs/Glossary/Throttle"
    ]
  },
  {
    "id": "javascript-module-cycle-initialization",
    "title": "模块循环：连接成功不等于值已初始化",
    "description": "ESM实时绑定与CommonJS未完成导出要分别推演。",
    "reading": "两列比较相同循环关系中的不同机制。ESM 先建立模块与导出绑定关系，再按依赖求值；在初始化完成前读取词法绑定可能触发暂时性死区。CommonJS 在首次 require 时执行模块，循环返回时可能取得尚未填完的导出对象；后续重赋 module.exports 也不会神奇替换别人已保存的旧引用。错误发生在读取或使用的时点，打包成功不能证明循环初始化安全。",
    "notes": [
      "ESM导入通常是实时绑定，解构CommonJS导出可能取得一次性值。",
      "优先拆共享协议或注入依赖；延迟读取只能改变暴露时点，不会消除架构中的环。"
    ],
    "nodes": [
      {
        "id": "esm",
        "column": 0,
        "row": 0,
        "label": "ESM建立静态模块关系",
        "detail": "解析并链接导出绑定"
      },
      {
        "id": "cjs",
        "column": 1,
        "row": 0,
        "label": "CommonJS首次require",
        "detail": "执行模块并登记缓存身份"
      },
      {
        "id": "esma",
        "column": 0,
        "row": 1,
        "label": "A的求值依赖B",
        "detail": "绑定存在但可能未初始化"
      },
      {
        "id": "cjsa",
        "column": 1,
        "row": 1,
        "label": "A执行期间require B",
        "detail": "A的导出可能仍未填完"
      },
      {
        "id": "esmb",
        "column": 0,
        "row": 2,
        "label": "B又读取A的绑定",
        "detail": "过早读取可能遇到TDZ"
      },
      {
        "id": "cjsb",
        "column": 1,
        "row": 2,
        "label": "B循环require A",
        "detail": "可见尚未完成的导出对象"
      },
      {
        "id": "esmend",
        "column": 0,
        "row": 3,
        "label": "初始化后按绑定读取",
        "detail": "变量变化可经实时绑定观察"
      },
      {
        "id": "cjsend",
        "column": 1,
        "row": 3,
        "label": "保存引用可能已过时",
        "detail": "后续替换导出不替换旧引用"
      }
    ],
    "edges": [
      {
        "from": "esm",
        "to": "esma"
      },
      {
        "from": "esma",
        "to": "esmb",
        "label": "循环依赖"
      },
      {
        "from": "esmb",
        "to": "esmend",
        "label": "求值能安全完成时"
      },
      {
        "from": "cjs",
        "to": "cjsa"
      },
      {
        "from": "cjsa",
        "to": "cjsb",
        "label": "循环依赖"
      },
      {
        "from": "cjsb",
        "to": "cjsend"
      }
    ],
    "docs": [
      "view/learning/javascript/03-模块与异步/30-ESM模块.md",
      "view/learning/javascript/03-模块与异步/31-CommonJS模块.md",
      "view/learning/javascript/03-模块与异步/32-循环依赖与初始化.md",
      "view/learning/engineering/01-模块与编译原理/01-ESM模块.md",
      "view/learning/engineering/01-模块与编译原理/02-CommonJS模块.md",
      "view/problem/JS模块化.md",
      "view/blogs/webpack/2.模块化&webpack.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules",
      "https://nodejs.org/docs/latest-v24.x/api/modules.html#cycles"
    ]
  },
  {
    "id": "javascript-abort-deadline-lifecycle",
    "title": "取消与超时：从订阅到最终清理",
    "description": "Signal传播取消意图，任务实现和状态提交共同完成取消语义。",
    "reading": "左列描述任务包装器：启动前检查 signal，再注册监听与计时，在真正调用任务工厂之前再次确认取消状态。右列描述取消请求及任务合作：abort 通知不等于杀死任意 JavaScript 或回滚服务端写入。无论任务成功、失败还是取消，都只结算包装结果一次，并撤销计时与监听。旧请求即使没有被底层中止，也应由请求版本或任务身份检查阻止其覆盖当前界面。",
    "notes": [
      "race超时只决定返回结果；若要停止底层工作，必须把取消协议传到底层。",
      "移除监听和清理timer应覆盖所有出口，包括同步抛错和启动前取消。"
    ],
    "nodes": [
      {
        "id": "check",
        "column": 0,
        "row": 0,
        "label": "检查已取消状态",
        "detail": "避免仍启动不必要的任务"
      },
      {
        "id": "abort",
        "column": 1,
        "row": 0,
        "label": "所有者请求abort",
        "detail": "可以来自离开页面或超时"
      },
      {
        "id": "subscribe",
        "column": 0,
        "row": 1,
        "label": "登记监听与deadline",
        "detail": "准备本次任务的清理函数"
      },
      {
        "id": "signal",
        "column": 1,
        "row": 1,
        "label": "传播取消意图",
        "detail": "合作方选择中断与释放"
      },
      {
        "id": "start",
        "column": 0,
        "row": 2,
        "label": "调用工厂前再次检查",
        "detail": "封住异步启动前取消窗口"
      },
      {
        "id": "work",
        "column": 1,
        "row": 2,
        "label": "任务可能已发出副作用",
        "detail": "不能凭signal承诺回滚"
      },
      {
        "id": "settle",
        "column": 0,
        "row": 3,
        "label": "首次结果结算包装器",
        "detail": "成功、失败、取消互斥处理"
      },
      {
        "id": "cleanup",
        "column": 1,
        "row": 3,
        "label": "清理timer与监听",
        "detail": "旧结果提交还要核验身份"
      }
    ],
    "edges": [
      {
        "from": "check",
        "to": "subscribe",
        "label": "尚未取消"
      },
      {
        "from": "subscribe",
        "to": "start"
      },
      {
        "from": "start",
        "to": "work",
        "label": "开始实际工作"
      },
      {
        "from": "abort",
        "to": "signal"
      },
      {
        "from": "signal",
        "to": "settle",
        "label": "取消结果"
      },
      {
        "from": "work",
        "to": "settle",
        "label": "完成或失败"
      },
      {
        "from": "settle",
        "to": "cleanup"
      }
    ],
    "docs": [
      "view/learning/javascript/03-模块与异步/40-取消与AbortSignal.md",
      "view/learning/promise/03-组合与控制/18-取消与超时.md",
      "view/learning/vue/03-生态与工程/38-请求与竞态.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal"
    ]
  },
  {
    "id": "browser-xss-context-boundary",
    "title": "XSS：数据跨进可执行语法的位置",
    "description": "文本、HTML、URL和脚本上下文需要不同的处理。",
    "reading": "从左侧不可信输入出发，先确定输出到底进入什么语法。作为普通文本交给 textContent 或框架插值时，浏览器不会把该值当成一段新标签解析；作为 HTML、URL 或脚本片段时则有不同风险与校验方式。授权通过不代表内容可信，清洗 HTML 也不能代替 URL 协议白名单。右下强调服务器仍要按主体授权；CSP 是降低影响的额外防线，不是允许任意拼接脚本的理由。",
    "notes": [
      "富文本确需HTML时使用维护中的清洗方案并保留允许范围；不要只删script标签。",
      "敏感凭据避免进入客户端包、公开响应或日志；服务端渲染并不自动让所有输出安全。"
    ],
    "nodes": [
      {
        "id": "input",
        "column": 0,
        "row": 0,
        "label": "用户、接口与文件数据",
        "detail": "统一按来源与协议判断"
      },
      {
        "id": "context",
        "column": 1,
        "row": 0,
        "label": "确定输出语法上下文",
        "detail": "文本、HTML、URL或脚本"
      },
      {
        "id": "text",
        "column": 0,
        "row": 1,
        "label": "文本节点或框架插值",
        "detail": "把输入当作文本呈现"
      },
      {
        "id": "html",
        "column": 1,
        "row": 1,
        "label": "必须渲染的富文本HTML",
        "detail": "受控清洗与明确标签属性范围"
      },
      {
        "id": "url",
        "column": 0,
        "row": 2,
        "label": "URL与属性输入",
        "detail": "解析并限制协议和目标"
      },
      {
        "id": "script",
        "column": 1,
        "row": 2,
        "label": "脚本与动态执行入口",
        "detail": "避免把数据拼成可执行代码"
      },
      {
        "id": "policy",
        "column": 0,
        "row": 3,
        "label": "附加浏览器防线",
        "detail": "CSP等降低部分攻击影响"
      },
      {
        "id": "server",
        "column": 1,
        "row": 3,
        "label": "服务端继续授权",
        "detail": "数据可显示不等于有操作权限"
      }
    ],
    "edges": [
      {
        "from": "input",
        "to": "context"
      },
      {
        "from": "context",
        "to": "text",
        "label": "普通文本"
      },
      {
        "from": "context",
        "to": "html",
        "label": "富文本需求"
      },
      {
        "from": "text",
        "to": "url",
        "label": "另有URL字段",
        "dashed": true
      },
      {
        "from": "html",
        "to": "script",
        "label": "不等于脚本安全",
        "dashed": true
      },
      {
        "from": "url",
        "to": "policy"
      },
      {
        "from": "script",
        "to": "server",
        "label": "保持数据边界",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/javascript/04-浏览器与安全/48-XSS与可信边界.md",
      "view/learning/nextjs/04-服务与安全/24-安全边界.md",
      "view/learning/vue/01-基础与模板/04-模板与插值.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://developer.mozilla.org/en-US/docs/Web/Security/Attacks/XSS"
    ]
  },
  {
    "id": "browser-history-route-restoration",
    "title": "路由状态：URL驱动、并发切换与退出清理",
    "description": "先解析可恢复状态，再让当前导航有权提交界面。",
    "reading": "图从地址变化进入解析和匹配，URL 中的查询、页码与筛选需要校验后恢复，不能仅存在组件局部变量里。路由驱动给每次切换建立任务身份，异步加载完成后只有当前任务可以提交界面；旧页面的监听和请求则应在退出时清理。pushState 本身不会像浏览器后退那样派发 popstate，驱动需要统一自己的导航入口与外部历史事件。刷新深链接还依赖服务器的回退或路由能力。",
    "notes": [
      "URL不适合放密钥和大体积草稿；默认值与未知参数要有明确规范化策略。",
      "恢复过滤条件不等于自动恢复全部滚动与加载数量，必要状态都要进入协议并测试前进后退。"
    ],
    "nodes": [
      {
        "id": "url",
        "column": 0,
        "row": 0,
        "label": "链接、后退或刷新",
        "detail": "URL作为可分享的状态来源"
      },
      {
        "id": "history",
        "column": 1,
        "row": 0,
        "label": "统一导航驱动",
        "detail": "程序跳转与popstate分开接入"
      },
      {
        "id": "parse",
        "column": 0,
        "row": 1,
        "label": "解析与校验路径查询",
        "detail": "恢复过滤、页码和默认值"
      },
      {
        "id": "load",
        "column": 1,
        "row": 1,
        "label": "开始本次异步加载",
        "detail": "分配导航身份并传递signal"
      },
      {
        "id": "match",
        "column": 0,
        "row": 2,
        "label": "匹配路由或缺失页",
        "detail": "动态参数仍是不可信输入"
      },
      {
        "id": "current",
        "column": 1,
        "row": 2,
        "label": "核验仍为当前导航",
        "detail": "过期响应不能覆盖新页面"
      },
      {
        "id": "render",
        "column": 0,
        "row": 3,
        "label": "提交界面与地址状态",
        "detail": "必要时恢复数量和滚动"
      },
      {
        "id": "leave",
        "column": 1,
        "row": 3,
        "label": "退出旧页面并清理",
        "detail": "取消请求、监听和计时"
      }
    ],
    "edges": [
      {
        "from": "url",
        "to": "history"
      },
      {
        "from": "history",
        "to": "parse"
      },
      {
        "from": "parse",
        "to": "match"
      },
      {
        "from": "match",
        "to": "load",
        "label": "准备进入"
      },
      {
        "from": "load",
        "to": "current",
        "label": "加载返回"
      },
      {
        "from": "current",
        "to": "render",
        "label": "身份仍匹配"
      },
      {
        "from": "render",
        "to": "leave",
        "label": "替换旧页面"
      },
      {
        "from": "leave",
        "to": "url",
        "label": "下一次导航",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/javascript/04-浏览器与安全/42-BOM地址与历史.md",
      "view/learning/javascript/07-手写与项目/69-简易路由项目.md",
      "view/learning/nextjs/06-知识笔记项目/33-查询搜索.md",
      "view/blogs/react/useSyncExternalStore.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://developer.mozilla.org/en-US/docs/Web/API/History_API/Working_with_the_History_API"
    ]
  },
  {
    "id": "typescript-control-flow-narrowing",
    "title": "类型收窄：沿可达分支保存事实",
    "description": "类型检查器分析控制流，真实数据检查仍在运行时执行。",
    "reading": "左列是运行时代码做出的检查，右列是检查器据此缩小当前位置可能的值集合。分支返回后，不可达的成员会被排除；判别字段能保留载荷与状态之间的关联。用户写的类型谓词可能被检查器信任，因此谓词实现错误会制造虚假的证据。可变对象在回调或异步间隙可能改变，收窄不是给外部系统加锁；需要稳定事实时显式保存经过验证的值。",
    "notes": [
      "typeof、in、instanceof各自证明的范围不同，真值检查还会排除0与空串。",
      "never用于检查没有剩余成员，不会自动替你处理未来运行时传入的未知值。"
    ],
    "nodes": [
      {
        "id": "input",
        "column": 0,
        "row": 0,
        "label": "输入为联合或unknown",
        "detail": "尚未证明具体成员"
      },
      {
        "id": "set",
        "column": 1,
        "row": 0,
        "label": "当前位置的可能类型集合",
        "detail": "检查器跟踪可达控制流"
      },
      {
        "id": "guard",
        "column": 0,
        "row": 1,
        "label": "执行真实条件判断",
        "detail": "检查类型、字段或判别值"
      },
      {
        "id": "branch",
        "column": 1,
        "row": 1,
        "label": "本分支保留相符成员",
        "detail": "条件不是类型断言"
      },
      {
        "id": "return",
        "column": 0,
        "row": 2,
        "label": "返回、抛错或继续",
        "detail": "退出分支不再到达下方"
      },
      {
        "id": "remain",
        "column": 1,
        "row": 2,
        "label": "后续排除不可能成员",
        "detail": "赋值可能改变已知事实"
      },
      {
        "id": "consume",
        "column": 0,
        "row": 3,
        "label": "消费已建立的事实",
        "detail": "仍需满足范围与业务约束"
      },
      {
        "id": "exhaust",
        "column": 1,
        "row": 3,
        "label": "穷尽检查剩余成员",
        "detail": "新增合法状态时暴露缺口"
      }
    ],
    "edges": [
      {
        "from": "input",
        "to": "set",
        "label": "初始静态描述"
      },
      {
        "from": "input",
        "to": "guard"
      },
      {
        "from": "guard",
        "to": "branch",
        "label": "真分支证据"
      },
      {
        "from": "guard",
        "to": "return",
        "label": "控制流"
      },
      {
        "from": "return",
        "to": "remain",
        "label": "不可达分支被排除"
      },
      {
        "from": "branch",
        "to": "consume"
      },
      {
        "from": "remain",
        "to": "exhaust"
      }
    ],
    "docs": [
      "view/learning/typescript/02-控制流与泛型/01-类型收窄.md",
      "view/learning/typescript/02-控制流与泛型/02-自定义类型守卫.md",
      "view/learning/typescript/02-控制流与泛型/03-never与穷尽检查.md",
      "view/learning/typescript/01-类型基础/10-联合类型.md",
      "view/learning/typescript/01-类型基础/13-any与unknown.md",
      "view/blogs/typescript/2. TypeScript任意类型.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://www.typescriptlang.org/docs/handbook/2/narrowing.html"
    ]
  },
  {
    "id": "typescript-generic-inference-constraints",
    "title": "泛型：先保留关系，再检查约束",
    "description": "约束给最低能力，不承诺能构造任意具体子类型。",
    "reading": "图中调用实参提供推断候选，检查器把这些候选用于同一个类型参数的多个出现位置，再验证约束是否满足。约束只允许函数体使用已知能力，不能把一个符合约束的新对象冒充调用方更具体的 T。默认类型参数用于未显式指定且无法从推断确定的相应位置，不是无条件覆盖实参信息。所有这些步骤发生在静态检查中，不会生成输入校验器或运行时泛型实例。",
    "notes": [
      "只出现一次且不连接任何关系的类型参数，常可改成更简单的类型。",
      "推断结果受上下文、可变性和签名设计影响；具体项目应以实际编译诊断为证据。"
    ],
    "nodes": [
      {
        "id": "args",
        "column": 0,
        "row": 0,
        "label": "调用实参与上下文",
        "detail": "提供推断候选信息"
      },
      {
        "id": "signature",
        "column": 1,
        "row": 0,
        "label": "泛型签名中的关系",
        "detail": "输入与输出共享类型参数"
      },
      {
        "id": "infer",
        "column": 0,
        "row": 1,
        "label": "选择合适的类型实参",
        "detail": "也可由调用方显式指定"
      },
      {
        "id": "constraint",
        "column": 1,
        "row": 1,
        "label": "验证extends约束",
        "detail": "只证明所需最低能力"
      },
      {
        "id": "check",
        "column": 0,
        "row": 2,
        "label": "检查函数体与返回",
        "detail": "不能随意构造任意T"
      },
      {
        "id": "default",
        "column": 1,
        "row": 2,
        "label": "必要时采用类型默认",
        "detail": "不替代已有有效推断"
      },
      {
        "id": "result",
        "column": 0,
        "row": 3,
        "label": "返回保留的类型关系",
        "detail": "调用方继续获得具体信息"
      },
      {
        "id": "runtime",
        "column": 1,
        "row": 3,
        "label": "运行时仍是JavaScript",
        "detail": "没有自动解析与权限校验"
      }
    ],
    "edges": [
      {
        "from": "args",
        "to": "infer"
      },
      {
        "from": "signature",
        "to": "infer",
        "label": "约束候选"
      },
      {
        "from": "infer",
        "to": "constraint"
      },
      {
        "from": "constraint",
        "to": "check",
        "label": "满足要求"
      },
      {
        "from": "infer",
        "to": "default",
        "label": "无相应候选时",
        "dashed": true
      },
      {
        "from": "check",
        "to": "result"
      },
      {
        "from": "result",
        "to": "runtime",
        "label": "类型通常被擦除",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/typescript/02-控制流与泛型/04-泛型.md",
      "view/learning/typescript/02-控制流与泛型/05-泛型约束.md",
      "view/learning/typescript/02-控制流与泛型/06-泛型默认值.md",
      "view/learning/typescript/01-类型基础/15-类型推断.md",
      "view/learning/typescript/05-完整项目/03-分页类型与校验.md",
      "view/blogs/typescript/99.keyof和extends的作用.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://www.typescriptlang.org/docs/handbook/2/generics.html"
    ]
  },
  {
    "id": "typescript-key-projection-mapping",
    "title": "键、索引访问与映射类型",
    "description": "从同一结构投影键和值，避免把关联拆成两个无关联合。",
    "reading": "左列由对象类型得到合法键，再以某个键投影对应的值类型；泛型 K extends keyof T 能让两个位置共享同一个键选择。右列的映射类型遍历的是类型层的键集合，逐项生成属性描述，并可修改修饰符或重映射键名。箭头表示检查器计算，不会在运行时创建字段、删除私密数据或遍历接口；真正投影公开对象仍需要可执行代码。",
    "notes": [
      "Object.keys返回实际自有可枚举字符串键，不能无条件断言它精确等于任意keyof T。",
      "属性可选与索引越界可能引入undefined；配置和数据来源都要一起判断。"
    ],
    "nodes": [
      {
        "id": "type",
        "column": 0,
        "row": 0,
        "label": "对象类型T",
        "detail": "已有字段与修饰符关系"
      },
      {
        "id": "mapped",
        "column": 1,
        "row": 0,
        "label": "映射类型选择键集合",
        "detail": "从联合键逐项构造描述"
      },
      {
        "id": "keys",
        "column": 0,
        "row": 1,
        "label": "keyof T得到合法键",
        "detail": "这是类型层面的集合"
      },
      {
        "id": "modify",
        "column": 1,
        "row": 1,
        "label": "变换值与属性修饰符",
        "detail": "可选、只读或重映射键名"
      },
      {
        "id": "key",
        "column": 0,
        "row": 2,
        "label": "K约束为keyof T",
        "detail": "一次调用选择关联的键"
      },
      {
        "id": "newtype",
        "column": 1,
        "row": 2,
        "label": "得到新的对象类型",
        "detail": "未生成任何真实对象"
      },
      {
        "id": "value",
        "column": 0,
        "row": 3,
        "label": "T[K]投影对应值类型",
        "detail": "键和值保持同一个参数关系"
      },
      {
        "id": "project",
        "column": 1,
        "row": 3,
        "label": "运行时显式投影数据",
        "detail": "类型工具不能自动删字段"
      }
    ],
    "edges": [
      {
        "from": "type",
        "to": "keys"
      },
      {
        "from": "keys",
        "to": "key"
      },
      {
        "from": "key",
        "to": "value"
      },
      {
        "from": "type",
        "to": "mapped",
        "label": "类型变换"
      },
      {
        "from": "mapped",
        "to": "modify"
      },
      {
        "from": "modify",
        "to": "newtype"
      },
      {
        "from": "newtype",
        "to": "project",
        "label": "实现仍需代码",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/typescript/03-类型运算/01-keyof.md",
      "view/learning/typescript/03-类型运算/02-typeof类型查询.md",
      "view/learning/typescript/03-类型运算/03-索引访问类型.md",
      "view/learning/typescript/03-类型运算/04-映射类型.md",
      "view/learning/typescript/03-类型运算/08-工具类型.md",
      "view/learning/typescript/03-类型运算/10-模板字面量类型.md",
      "view/typescript-problem/TS练习.md",
      "view/blogs/typescript/99.keyof和extends的作用.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://www.typescriptlang.org/docs/handbook/2/mapped-types.html",
      "https://www.typescriptlang.org/docs/handbook/2/indexed-access-types.html"
    ]
  },
  {
    "id": "typescript-variance-substitution",
    "title": "变型：把替换后的真实调用写出来",
    "description": "生产者和消费者的方向不同，可变容器还同时承担读写。",
    "reading": "左侧从更具体的值可交给更宽类型出发，说明只返回值的生产者为什么通常沿相同方向可替换。右侧从消费者真正会收到的参数出发：接受所有 Animal 的函数可以处理 Dog，但只接受 Dog 的函数不能保证处理任意 Animal。可变容器既输出又接收值，简单套用生产者方向会暴露写入风险。图是替换安全的推理，TypeScript 的方法双变等兼容规则仍需按具体签名与配置检查。",
    "notes": [
      "strictFunctionTypes主要约束函数参数位置；方法签名存在兼容性例外。",
      "readonly减少写入能力，不代表对象已深冻结或不存在其他可变别名。"
    ],
    "nodes": [
      {
        "id": "dog",
        "column": 0,
        "row": 0,
        "label": "Dog值可作为Animal",
        "detail": "具体值满足更宽描述"
      },
      {
        "id": "consumer",
        "column": 1,
        "row": 0,
        "label": "需要一个Dog消费者",
        "detail": "调用方只传入Dog"
      },
      {
        "id": "producer",
        "column": 0,
        "row": 1,
        "label": "产生Dog的函数",
        "detail": "返回结果满足Animal要求"
      },
      {
        "id": "wide",
        "column": 1,
        "row": 1,
        "label": "接受Animal的函数",
        "detail": "它也能安全处理Dog"
      },
      {
        "id": "out",
        "column": 0,
        "row": 2,
        "label": "可用于Animal生产者",
        "detail": "返回值方向通常协变"
      },
      {
        "id": "in",
        "column": 1,
        "row": 2,
        "label": "可替代Dog消费者",
        "detail": "参数方向通常逆变"
      },
      {
        "id": "mutable",
        "column": 0,
        "row": 3,
        "label": "可变容器同时读与写",
        "detail": "仅凭读方向替换有写入风险"
      },
      {
        "id": "check",
        "column": 1,
        "row": 3,
        "label": "检查实际签名与配置",
        "detail": "不要套用一种箭头到所有类型"
      }
    ],
    "edges": [
      {
        "from": "dog",
        "to": "producer",
        "label": "只看输出"
      },
      {
        "from": "producer",
        "to": "out"
      },
      {
        "from": "consumer",
        "to": "wide",
        "label": "检查能否处理输入"
      },
      {
        "from": "wide",
        "to": "in"
      },
      {
        "from": "out",
        "to": "mutable",
        "label": "加入写入后需重算",
        "dashed": true
      },
      {
        "from": "in",
        "to": "check"
      }
    ],
    "docs": [
      "view/learning/typescript/03-类型运算/12-协变与逆变.md",
      "view/learning/typescript/01-类型基础/09-函数类型.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://www.typescriptlang.org/docs/handbook/type-compatibility.html"
    ]
  },
  {
    "id": "vue-effect-branch-cleanup",
    "title": "响应式分支：正向依赖与反向清理",
    "description": "每次执行重新确认真正读取的键，避免旧分支持续触发。",
    "reading": "左侧是副作用执行与读取：当前活动 effect 只订阅本轮实际访问的目标和键。右侧反向保存 effect 曾加入的依赖集合，重跑前清理旧关联，再依据新分支重建；stop 则切断订阅并按约定停止后续自动执行。嵌套 effect 必须恢复上一层活动上下文，异常也要走 finally。图对应教学实现的清理模型，当前 Vue 内部可能通过版本化链等结构维护同样目标，不能把某一种容器形状当作稳定公共 API。",
    "notes": [
      "触发时复制待执行集合可避免教学实现边删边加造成重复遍历；框架实际实现需按版本阅读。",
      "停止依赖订阅不等于自动终止已发出的网络请求，外部资源另行清理。"
    ],
    "nodes": [
      {
        "id": "effect",
        "column": 0,
        "row": 0,
        "label": "进入本轮effect",
        "detail": "保存并切换活动上下文"
      },
      {
        "id": "old",
        "column": 1,
        "row": 0,
        "label": "上轮依赖关联",
        "detail": "记录effect加入过哪些依赖"
      },
      {
        "id": "read",
        "column": 0,
        "row": 1,
        "label": "只读取当前分支",
        "detail": "未走到的分支不产生新订阅"
      },
      {
        "id": "cleanup",
        "column": 1,
        "row": 1,
        "label": "重跑前移除旧关联",
        "detail": "避免旧分支长期保留"
      },
      {
        "id": "track",
        "column": 0,
        "row": 2,
        "label": "按目标与键track",
        "detail": "建立本轮有效关联"
      },
      {
        "id": "reverse",
        "column": 1,
        "row": 2,
        "label": "维护反向依赖记录",
        "detail": "供下轮清理或stop使用"
      },
      {
        "id": "restore",
        "column": 0,
        "row": 3,
        "label": "finally恢复外层上下文",
        "detail": "嵌套与异常不串活动effect"
      },
      {
        "id": "stop",
        "column": 1,
        "row": 3,
        "label": "停止时解除订阅",
        "detail": "外部资源另按所有者释放"
      }
    ],
    "edges": [
      {
        "from": "old",
        "to": "cleanup"
      },
      {
        "from": "cleanup",
        "to": "effect",
        "label": "本轮开始"
      },
      {
        "from": "effect",
        "to": "read"
      },
      {
        "from": "read",
        "to": "track"
      },
      {
        "from": "track",
        "to": "reverse",
        "label": "记录双向关系"
      },
      {
        "from": "track",
        "to": "restore"
      },
      {
        "from": "reverse",
        "to": "stop",
        "label": "最终停止",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/javascript/07-手写与项目/70-简易响应式项目.md",
      "view/learning/vue/04-原理与源码/44-依赖收集track.md",
      "view/blogs/vue/10.effect.md",
      "view/blogs/vue/4.Vue3 响应式原理.md",
      "view/vue-problem/Vue3源码.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://vuejs.org/guide/extras/reactivity-in-depth.html"
    ]
  },
  {
    "id": "vue-ref-property-link",
    "title": "ref、属性ref与解构快照",
    "description": "把属性取出来和把属性读取关系传出去是不同操作。",
    "reading": "左侧普通解构在当时读取对象属性，得到一个局部绑定；若值是原始值，它不会因为源属性后来被替换而自动同步。右侧 toRef/toRefs 建立属性访问关系，通过 .value 继续读写源对象的对应键；这是连接，不是深拷贝。独立 ref 自己持有可追踪的 value，模板解包则按 Vue 语境的规则发生，不能推成所有数组、Map或普通 JavaScript都自动解包。",
    "notes": [
      "如果解构得到的本身是代理对象，其内部属性仍可能响应；断开的是原属性替换关系。",
      "编译器对响应式Props解构的转换有版本与作用域规则，不能套用到任意对象解构。"
    ],
    "nodes": [
      {
        "id": "source",
        "column": 0,
        "row": 0,
        "label": "响应式对象的属性",
        "detail": "源对象仍拥有对应键"
      },
      {
        "id": "ref",
        "column": 1,
        "row": 0,
        "label": "独立ref容器",
        "detail": "value有自己的追踪入口"
      },
      {
        "id": "destructure",
        "column": 0,
        "row": 1,
        "label": "普通JavaScript解构",
        "detail": "此刻读取一次属性值"
      },
      {
        "id": "linked",
        "column": 1,
        "row": 1,
        "label": "toRef或toRefs",
        "detail": "保存对象与键的访问关系"
      },
      {
        "id": "local",
        "column": 0,
        "row": 2,
        "label": "得到局部绑定",
        "detail": "原始值是当时的值"
      },
      {
        "id": "access",
        "column": 1,
        "row": 2,
        "label": "经属性ref的value访问",
        "detail": "继续代理到源对象的键"
      },
      {
        "id": "replace",
        "column": 0,
        "row": 3,
        "label": "源属性随后被替换",
        "detail": "局部旧值不自动跟随"
      },
      {
        "id": "consumer",
        "column": 1,
        "row": 3,
        "label": "跨函数传递读取关系",
        "detail": "使用方无需再次解构快照"
      }
    ],
    "edges": [
      {
        "from": "source",
        "to": "destructure"
      },
      {
        "from": "destructure",
        "to": "local"
      },
      {
        "from": "local",
        "to": "replace",
        "label": "之后源发生变化"
      },
      {
        "from": "source",
        "to": "linked",
        "label": "建立连接"
      },
      {
        "from": "linked",
        "to": "access"
      },
      {
        "from": "access",
        "to": "consumer"
      },
      {
        "from": "ref",
        "to": "consumer",
        "label": "也可传递独立引用",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/vue/02-响应式与组件/12-ref.md",
      "view/learning/vue/02-响应式与组件/14-toRef.md",
      "view/learning/vue/02-响应式与组件/15-toRefs.md",
      "view/blogs/vue/1.Ref.md",
      "view/blogs/vue/3.认识to系列全家桶.md",
      "view/problem/面试记录.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://vuejs.org/api/reactivity-utilities.html",
      "https://vuejs.org/guide/essentials/reactivity-fundamentals.html"
    ]
  },
  {
    "id": "vue-watch-flush-cleanup",
    "title": "watch：批处理时点与失效清理",
    "description": "依赖变化、组件DOM更新和异步请求完成不是同一时刻。",
    "reading": "左侧描述一次变更后的调度：默认 watcher 通常在所属组件 DOM 更新前运行，post 在该组件 DOM 更新后，sync 则走同步触发并失去批处理收益。右侧表示每次回调拥有自己的请求和清理函数；下一轮失效或停止时清理旧工作，旧响应仍要有防覆盖判断。watchEffect 只自动追踪同步执行期间的读取，第一次 await 之后的新读取不会自然成为它的依赖。",
    "notes": [
      "onWatcherCleanup需要同步登记；回调参数提供的清理接口与其约束应按所用API区分。",
      "nextTick等待当前DOM更新批次完成，不是等待网络完成或保证屏幕已经绘制。"
    ],
    "nodes": [
      {
        "id": "change",
        "column": 0,
        "row": 0,
        "label": "响应式状态改变",
        "detail": "状态本身先更新"
      },
      {
        "id": "old",
        "column": 1,
        "row": 0,
        "label": "上一轮回调的资源",
        "detail": "请求、计时器或订阅"
      },
      {
        "id": "queue",
        "column": 0,
        "row": 1,
        "label": "按flush策略调度",
        "detail": "默认批处理，sync单独考虑"
      },
      {
        "id": "clean",
        "column": 1,
        "row": 1,
        "label": "失效时清理旧工作",
        "detail": "取消或标记旧结果无效"
      },
      {
        "id": "pre",
        "column": 0,
        "row": 2,
        "label": "默认pre回调",
        "detail": "所属组件DOM仍可能是旧值"
      },
      {
        "id": "run",
        "column": 1,
        "row": 2,
        "label": "运行新一轮回调",
        "detail": "同步登记本轮清理"
      },
      {
        "id": "dom",
        "column": 0,
        "row": 3,
        "label": "组件DOM更新",
        "detail": "队列按框架规则处理"
      },
      {
        "id": "await",
        "column": 1,
        "row": 3,
        "label": "异步结果稍后返回",
        "detail": "提交前确认仍属于当前轮"
      },
      {
        "id": "post",
        "column": 0,
        "row": 4,
        "label": "post与更新批次完成",
        "detail": "DOM更新不等于浏览器已绘制"
      },
      {
        "id": "commit",
        "column": 1,
        "row": 4,
        "label": "仅当前结果可提交",
        "detail": "忽略已失效响应"
      }
    ],
    "edges": [
      {
        "from": "change",
        "to": "queue"
      },
      {
        "from": "queue",
        "to": "pre",
        "label": "默认策略"
      },
      {
        "from": "pre",
        "to": "dom"
      },
      {
        "from": "dom",
        "to": "post"
      },
      {
        "from": "old",
        "to": "clean",
        "label": "下一轮失效"
      },
      {
        "from": "clean",
        "to": "run"
      },
      {
        "from": "run",
        "to": "await"
      },
      {
        "from": "await",
        "to": "commit",
        "label": "身份仍有效"
      },
      {
        "from": "pre",
        "to": "run",
        "label": "执行回调",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/vue/02-响应式与组件/18-watch.md",
      "view/learning/vue/02-响应式与组件/19-watchEffect.md",
      "view/learning/vue/04-原理与源码/48-Scheduler.md",
      "view/blogs/vue/6.认识watch侦听器.md",
      "view/blogs/vue/7.认识watchEffect高级侦听器.md",
      "view/vue-problem/vue的异步更新原理和nextTick的实现.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://vuejs.org/guide/essentials/watchers.html",
      "https://vuejs.org/api/general.html#nexttick"
    ]
  },
  {
    "id": "vue-keyed-diff-identity-movement",
    "title": "Vue keyed diff：复用身份与移动节点",
    "description": "key帮助寻找同一身份，移动优化不等于改变业务数据。",
    "reading": "从新旧子列表比较开始，算法先处理可直接对齐的前后区域，再在剩余区域按 key 与类型寻找可复用节点；缺失旧身份需要卸载，新身份需要挂载。对于已匹配的中间区域，Vue 的 keyed children 实现可用旧索引序列和最长递增子序列减少移动。图展示机制步骤，不把它当成任意输入的复杂度或最少DOM操作保证。重复 key、索引充当身份或不稳定类型会破坏你希望保留的组件状态。",
    "notes": [
      "key是同一父级子列表中的身份提示，不是全局数据库主键约束。",
      "VNode描述与真实DOM操作分层；同一身份通常仍需要patch属性与后代。"
    ],
    "nodes": [
      {
        "id": "lists",
        "column": 0,
        "row": 0,
        "label": "比较新旧子列表",
        "detail": "先判断类型与key身份"
      },
      {
        "id": "ends",
        "column": 1,
        "row": 0,
        "label": "同步前后可对齐区域",
        "detail": "缩小需要匹配的中间范围"
      },
      {
        "id": "middle",
        "column": 0,
        "row": 1,
        "label": "建立剩余key索引关系",
        "detail": "识别可复用、新建与删除"
      },
      {
        "id": "patch",
        "column": 1,
        "row": 1,
        "label": "patch已匹配节点",
        "detail": "复用不等于跳过属性更新"
      },
      {
        "id": "remove",
        "column": 0,
        "row": 2,
        "label": "卸载不再存在的身份",
        "detail": "清理组件与外部资源"
      },
      {
        "id": "sequence",
        "column": 1,
        "row": 2,
        "label": "分析旧索引序列",
        "detail": "递增子序列可减少移动"
      },
      {
        "id": "mount",
        "column": 0,
        "row": 3,
        "label": "挂载新身份",
        "detail": "创建对应实例与DOM"
      },
      {
        "id": "move",
        "column": 1,
        "row": 3,
        "label": "按新顺序移动必要节点",
        "detail": "以正确锚点放置节点"
      }
    ],
    "edges": [
      {
        "from": "lists",
        "to": "ends"
      },
      {
        "from": "ends",
        "to": "middle"
      },
      {
        "from": "middle",
        "to": "patch",
        "label": "匹配到相同身份"
      },
      {
        "from": "middle",
        "to": "remove",
        "label": "旧身份消失"
      },
      {
        "from": "middle",
        "to": "mount",
        "label": "出现新身份"
      },
      {
        "from": "patch",
        "to": "sequence"
      },
      {
        "from": "sequence",
        "to": "move"
      },
      {
        "from": "mount",
        "to": "move",
        "label": "完成新顺序",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/vue/01-基础与模板/09-列表渲染v-for.md",
      "view/learning/vue/01-基础与模板/10-列表身份key.md",
      "view/learning/vue/04-原理与源码/46-VNode.md",
      "view/learning/vue/04-原理与源码/47-Diff.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://vuejs.org/guide/extras/rendering-mechanism.html",
      "https://vuejs.org/guide/essentials/list.html#maintaining-state-with-key"
    ]
  },
  {
    "id": "vue-component-effect-resource-scope",
    "title": "组件、effect作用域与活动资源",
    "description": "停用缓存实例和卸载销毁实例有不同的资源责任。",
    "reading": "左列是通常组件生命周期：setup 建立状态与同步创建的响应式副作用，挂载后取得DOM资源，最终卸载时停止组件管理的副作用并清理外部资源。右列是 KeepAlive 的额外分支：停用保留实例，不能当作卸载，轮询和订阅可能需要主动暂停；再次激活时恢复，但要避免重复登记。手动 effectScope、异步创建的 watcher及外部库监听不应无条件假定都由组件自动管理。",
    "notes": [
      "Composable默认复用逻辑，不代表每次调用共享一份状态；作用域与所有权要显式选择。",
      "onScopeDispose用于作用域清理；离开文档的DOM与外部连接仍有各自释放协议。"
    ],
    "nodes": [
      {
        "id": "setup",
        "column": 0,
        "row": 0,
        "label": "创建组件实例并setup",
        "detail": "建立状态与同步作用域副作用"
      },
      {
        "id": "cache",
        "column": 1,
        "row": 0,
        "label": "被KeepAlive缓存",
        "detail": "身份由组件类型与key等决定"
      },
      {
        "id": "mounted",
        "column": 0,
        "row": 1,
        "label": "挂载后建立DOM资源",
        "detail": "监听、计时器与第三方实例"
      },
      {
        "id": "deactivate",
        "column": 1,
        "row": 1,
        "label": "停用但保留实例",
        "detail": "按活动状态暂停外部工作"
      },
      {
        "id": "update",
        "column": 0,
        "row": 2,
        "label": "更新并复用实例",
        "detail": "同身份继续保留局部状态"
      },
      {
        "id": "activate",
        "column": 1,
        "row": 2,
        "label": "重新激活缓存实例",
        "detail": "恢复时避免重复建立资源"
      },
      {
        "id": "unmount",
        "column": 0,
        "row": 3,
        "label": "最终卸载或scope停止",
        "detail": "结束受管理副作用并清理"
      },
      {
        "id": "evict",
        "column": 1,
        "row": 3,
        "label": "淘汰、注销或权限变化",
        "detail": "需要明确销毁缓存与草稿策略"
      }
    ],
    "edges": [
      {
        "from": "setup",
        "to": "mounted"
      },
      {
        "from": "mounted",
        "to": "update"
      },
      {
        "from": "update",
        "to": "unmount",
        "label": "身份消失"
      },
      {
        "from": "setup",
        "to": "cache",
        "label": "启用缓存时"
      },
      {
        "from": "cache",
        "to": "deactivate"
      },
      {
        "from": "deactivate",
        "to": "activate",
        "label": "重新进入"
      },
      {
        "from": "activate",
        "to": "deactivate",
        "label": "再次离开",
        "dashed": true
      },
      {
        "from": "cache",
        "to": "evict",
        "label": "容量或业务策略",
        "dashed": true
      },
      {
        "from": "evict",
        "to": "unmount",
        "label": "最终销毁"
      }
    ],
    "docs": [
      "view/learning/vue/02-响应式与组件/20-生命周期.md",
      "view/learning/vue/02-响应式与组件/25-Composables.md",
      "view/learning/vue/03-生态与工程/32-KeepAlive.md",
      "view/learning/vue/03-生态与工程/36-自定义指令.md",
      "view/learning/vue/04-原理与源码/50-组件实例.md",
      "view/blogs/vue/9.认识 effectScope 使用方法.md",
      "view/vue-problem/vue3 如何监听子组件的生命周期.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://vuejs.org/guide/built-ins/keep-alive.html",
      "https://vuejs.org/api/reactivity-advanced.html#effectscope"
    ]
  },
  {
    "id": "vue-sfc-compiler-runtime-contract",
    "title": "SFC编译信息如何帮助运行时更新",
    "description": "宏和模板转换在编译侧产生信息，运行时消费这些信息。",
    "reading": "左列是构建阶段：SFC 分块后，脚本宏与模板分别进入相应转换；模板 AST 经过节点转换再生成 render 代码，适用时附带静态提升、patch flag 或动态节点信息。右列是执行阶段：组件 setup 建立实例绑定，render 产生 VNode，patch 消费编译信息缩小需要检查的范围。优化标记不是所有输入都存在的普遍保证；运行时编译或手写 render 也必须走适用的路径。",
    "notes": [
      "defineProps等编译宏不等于浏览器中的普通全局函数，版本和上下文决定转换。",
      "静态提升不能随意共享有实例状态的对象；标记只描述可安全采用的优化信息。"
    ],
    "nodes": [
      {
        "id": "sfc",
        "column": 0,
        "row": 0,
        "label": "SFC解析与分块",
        "detail": "得到script、template、style"
      },
      {
        "id": "setup",
        "column": 1,
        "row": 0,
        "label": "模块加载与组件setup",
        "detail": "建立本实例绑定与渲染上下文"
      },
      {
        "id": "transform",
        "column": 0,
        "row": 1,
        "label": "脚本宏与模板AST转换",
        "detail": "收集绑定、指令和静态信息"
      },
      {
        "id": "render",
        "column": 1,
        "row": 1,
        "label": "render被执行",
        "detail": "读取本轮数据并产生VNode"
      },
      {
        "id": "codegen",
        "column": 0,
        "row": 2,
        "label": "生成模块与render代码",
        "detail": "适用时包含提升与patch标记"
      },
      {
        "id": "patch",
        "column": 1,
        "row": 2,
        "label": "运行时patch",
        "detail": "利用标记减少不必要检查"
      },
      {
        "id": "artifact",
        "column": 0,
        "row": 3,
        "label": "交付JavaScript与CSS",
        "detail": "编译代码本身还需运行"
      },
      {
        "id": "dom",
        "column": 1,
        "row": 3,
        "label": "提交DOM变化",
        "detail": "未参与动态变化的部分可复用"
      }
    ],
    "edges": [
      {
        "from": "sfc",
        "to": "transform"
      },
      {
        "from": "transform",
        "to": "codegen"
      },
      {
        "from": "codegen",
        "to": "artifact"
      },
      {
        "from": "artifact",
        "to": "setup",
        "label": "加载执行",
        "dashed": true
      },
      {
        "from": "setup",
        "to": "render"
      },
      {
        "from": "render",
        "to": "patch"
      },
      {
        "from": "patch",
        "to": "dom"
      },
      {
        "from": "codegen",
        "to": "patch",
        "label": "提供优化信息",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/vue/01-基础与模板/03-单文件组件SFC.md",
      "view/learning/vue/04-原理与源码/49-Compiler与组件源码.md",
      "guide/compiler-and-runtime.md",
      "guide/vue-to-js.md",
      "view/blogs/vue/11.baseCompile.md",
      "view/blogs/vue/12.generate.md",
      "view/blogs/vue/13.hoistStatic.md",
      "view/blogs/vue/15.patchFlag.md",
      "view/blogs/vue/17.transform.md",
      "view/blogs/script/what-macros.md",
      "view/blogs/script/what-setup.md",
      "view/blogs/script/setup-vars.md",
      "view/blogs/script/setup-component.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://vuejs.org/guide/extras/rendering-mechanism.html",
      "https://vuejs.org/api/sfc-script-setup.html"
    ]
  },
  {
    "id": "vue-model-state-ownership",
    "title": "v-model：语法双向，数据所有权仍明确",
    "description": "子组件报告更新意图，父级决定新的权威值。",
    "reading": "左侧父级持有权威状态，将当前值通过 prop 传给子组件；右侧子组件读取并展示，在输入时发出约定的 update 事件。父级接到事件后校验与赋值，下一次渲染再把新值传下来。原生输入的指令实现还处理具体 DOM 事件、组合输入与值同步，不能把任意自定义组件当成天然支持 v-model。defineModel 是这份协议的便捷表达，不会取消服务端校验或让每个对象都深度不可变。",
    "notes": [
      "子组件可直接修改嵌套对象并不代表这种所有权设计合理；需明确业务更新入口。",
      "类型化Props和Emits提供静态约束，真实HTTP或跨窗口消息仍需运行时校验。"
    ],
    "nodes": [
      {
        "id": "owner",
        "column": 0,
        "row": 0,
        "label": "父级拥有源状态",
        "detail": "决定允许的业务变化"
      },
      {
        "id": "prop",
        "column": 1,
        "row": 0,
        "label": "子组件收到当前prop",
        "detail": "读取并展示本轮值"
      },
      {
        "id": "render",
        "column": 0,
        "row": 1,
        "label": "父级渲染绑定",
        "detail": "传值与更新监听分别生成"
      },
      {
        "id": "input",
        "column": 1,
        "row": 1,
        "label": "用户产生输入意图",
        "detail": "原生指令或组件事件接入"
      },
      {
        "id": "validate",
        "column": 0,
        "row": 2,
        "label": "父级处理update事件",
        "detail": "校验并更新权威状态"
      },
      {
        "id": "emit",
        "column": 1,
        "row": 2,
        "label": "子组件发出update事件",
        "detail": "报告值而非私自接管状态"
      },
      {
        "id": "next",
        "column": 0,
        "row": 3,
        "label": "下一轮渲染传下新值",
        "detail": "异步业务可另有pending状态"
      },
      {
        "id": "model",
        "column": 1,
        "row": 3,
        "label": "defineModel封装协议",
        "detail": "仍依赖同一份所有权约定"
      }
    ],
    "edges": [
      {
        "from": "owner",
        "to": "render"
      },
      {
        "from": "render",
        "to": "prop",
        "label": "向下传值"
      },
      {
        "from": "prop",
        "to": "input"
      },
      {
        "from": "input",
        "to": "emit"
      },
      {
        "from": "emit",
        "to": "validate",
        "label": "向上报告"
      },
      {
        "from": "validate",
        "to": "next"
      },
      {
        "from": "next",
        "to": "prop",
        "label": "新值再次下传",
        "dashed": true
      },
      {
        "from": "model",
        "to": "emit",
        "label": "便捷表达",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/vue/01-基础与模板/11-表单绑定v-model.md",
      "view/learning/vue/02-响应式与组件/21-Props.md",
      "view/learning/vue/02-响应式与组件/22-Emits.md",
      "view/learning/vue/03-生态与工程/34-TSProps.md",
      "view/learning/vue/03-生态与工程/35-TSEmits.md",
      "view/blogs/script/defineModel.md",
      "view/blogs/vue/19.v-model-component.md",
      "view/blogs/vue/20.v-model-input.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://vuejs.org/guide/components/v-model.html"
    ]
  },
  {
    "id": "vue-router-guard-dynamic-rematch",
    "title": "路由守卫：进入决策与动态重匹配",
    "description": "注册路由只修改匹配表，不会自动把当前404匹配改成目标页。",
    "reading": "左列从目标地址进入路由匹配与守卫，身份、权限或依赖未就绪时，可以取消、重定向或等待。右列是动态注册分支：先按可信权限快照登记允许路由，再明确重新导航到目标，使匹配器使用新表；单纯 addRoute 不等于当前已匹配结果自动更新。守卫只控制前端体验，每个服务端资源仍要独立授权；撤权时要处理已打开页面、缓存与进行中的请求。",
    "notes": [
      "重定向必须改变未满足条件或有已注册标记，否则容易形成无限导航循环。",
      "导航失败、参数变化与同组件复用需要分别处理，不能一律当作全新挂载。"
    ],
    "nodes": [
      {
        "id": "target",
        "column": 0,
        "row": 0,
        "label": "请求进入目标地址",
        "detail": "保留原始路径与查询"
      },
      {
        "id": "ready",
        "column": 1,
        "row": 0,
        "label": "身份与权限尚未就绪",
        "detail": "先建立可用的权限快照"
      },
      {
        "id": "match",
        "column": 0,
        "row": 1,
        "label": "按当前路由表匹配",
        "detail": "可能暂时命中兜底404"
      },
      {
        "id": "register",
        "column": 1,
        "row": 1,
        "label": "登记被允许的动态路由",
        "detail": "注册改变匹配能力"
      },
      {
        "id": "guard",
        "column": 0,
        "row": 2,
        "label": "运行相关导航守卫",
        "detail": "通过、取消、重定向或报错"
      },
      {
        "id": "rematch",
        "column": 1,
        "row": 2,
        "label": "显式重新导航目标",
        "detail": "让匹配器读取更新后的表"
      },
      {
        "id": "commit",
        "column": 0,
        "row": 3,
        "label": "确认导航并显示页面",
        "detail": "同组件可能继续复用实例"
      },
      {
        "id": "revoke",
        "column": 1,
        "row": 3,
        "label": "退出或撤权清理",
        "detail": "路由、缓存、状态与请求一起考虑"
      }
    ],
    "edges": [
      {
        "from": "target",
        "to": "match"
      },
      {
        "from": "match",
        "to": "guard"
      },
      {
        "from": "guard",
        "to": "commit",
        "label": "允许进入"
      },
      {
        "from": "guard",
        "to": "ready",
        "label": "需要初始化",
        "dashed": true
      },
      {
        "from": "ready",
        "to": "register"
      },
      {
        "from": "register",
        "to": "rematch"
      },
      {
        "from": "rematch",
        "to": "match",
        "label": "重新匹配",
        "dashed": true
      },
      {
        "from": "commit",
        "to": "revoke",
        "label": "权限或主体变化",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/vue/03-生态与工程/27-VueRouter.md",
      "view/learning/vue/03-生态与工程/28-路由守卫.md",
      "view/learning/vue/03-生态与工程/39-RBAC权限.md",
      "view/learning/vue/06-项目实战/62-后台权限项目.md",
      "view/vue-problem/vueRouter动态路由跳转到404页面.md",
      "view/vue-problem/Vue3搭建过程的心得.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://router.vuejs.org/guide/advanced/dynamic-routing.html",
      "https://router.vuejs.org/guide/advanced/navigation-guards.html"
    ]
  },
  {
    "id": "vue-virtual-window-offsets",
    "title": "虚拟列表：数据全集与可见窗口",
    "description": "固定行高模型用索引区间和占位高度减少DOM数量。",
    "reading": "左列从滚动位置和视口高度计算固定行高下的可见索引，再加 overscan 得到渲染区间。右列保留全量数据与总高度，用顶部偏移把少量真实行放回正确位置；稳定 key 保证行复用时仍属于正确数据。它减少 DOM 数量，不会减少原始数据下载量或让过滤算法自然变快。可变行高、焦点和辅助技术需要更复杂的测量与语义策略，不能直接套固定高度公式。",
    "notes": [
      "首次测量、容器尺寸变化和空列表都要夹紧索引范围。",
      "不要让组件复用把未受控输入的局部状态带到另一条记录。"
    ],
    "nodes": [
      {
        "id": "scroll",
        "column": 0,
        "row": 0,
        "label": "滚动位置与视口尺寸",
        "detail": "取得scrollTop与可见高度"
      },
      {
        "id": "data",
        "column": 1,
        "row": 0,
        "label": "完整业务数据",
        "detail": "顺序、稳定id与真实条目数"
      },
      {
        "id": "range",
        "column": 0,
        "row": 1,
        "label": "计算可见索引区间",
        "detail": "固定行高下用位置换算"
      },
      {
        "id": "height",
        "column": 1,
        "row": 1,
        "label": "保留列表总高度",
        "detail": "数据量乘行高的教学模型"
      },
      {
        "id": "overscan",
        "column": 0,
        "row": 2,
        "label": "扩展并夹紧渲染窗口",
        "detail": "减少边缘闪烁且处理空列表"
      },
      {
        "id": "offset",
        "column": 1,
        "row": 2,
        "label": "计算顶部占位偏移",
        "detail": "把窗口放回应在的位置"
      },
      {
        "id": "slice",
        "column": 0,
        "row": 3,
        "label": "只渲染窗口内真实行",
        "detail": "行数随视口而非全集增长"
      },
      {
        "id": "identity",
        "column": 1,
        "row": 3,
        "label": "以稳定key复用行",
        "detail": "测量、焦点与输入另有责任"
      }
    ],
    "edges": [
      {
        "from": "scroll",
        "to": "range"
      },
      {
        "from": "range",
        "to": "overscan"
      },
      {
        "from": "overscan",
        "to": "slice"
      },
      {
        "from": "data",
        "to": "height"
      },
      {
        "from": "height",
        "to": "offset"
      },
      {
        "from": "offset",
        "to": "identity"
      },
      {
        "from": "slice",
        "to": "identity",
        "label": "关联真实身份"
      }
    ],
    "docs": [
      "view/learning/vue/05-高级与架构/52-虚拟列表.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://vuejs.org/guide/best-practices/performance.html#virtualize-large-lists"
    ]
  },
  {
    "id": "react-fiber-begin-complete-traversal",
    "title": "Fiber：向下begin，回溯complete",
    "description": "以React18源码模型说明工作单元如何沿child、sibling、return移动。",
    "reading": "左侧从当前工作单元进入 beginWork，可能创建或复用子 Fiber，也可能提前 bailout；若有子工作则继续向下，没有子工作才进入 complete。右侧的 completeWork 准备宿主节点或更新信息并向上汇总标记，随后先找兄弟，再沿 return 回溯父节点。这个过程属于 render，挂载时可能创建脱离文档的 DOM 对象，但并不据此提交可见页面。可中断渲染的未提交结果仍可能被放弃或重做。",
    "notes": [
      "图对应React18系列的概念路径，内部函数与数据结构不是稳定公共API。",
      "completeWork不是生命周期回调，也不是所有分支都无条件操作DOM。"
    ],
    "nodes": [
      {
        "id": "unit",
        "column": 0,
        "row": 0,
        "label": "选择当前工作单元",
        "detail": "current与workInProgress分工"
      },
      {
        "id": "complete",
        "column": 1,
        "row": 0,
        "label": "completeWork回溯处理",
        "detail": "准备宿主结果并汇总标记"
      },
      {
        "id": "begin",
        "column": 0,
        "row": 1,
        "label": "beginWork处理节点",
        "detail": "协调子节点或采用bailout"
      },
      {
        "id": "sibling",
        "column": 1,
        "row": 1,
        "label": "还有兄弟节点吗",
        "detail": "有则转向兄弟继续begin"
      },
      {
        "id": "child",
        "column": 0,
        "row": 2,
        "label": "存在下一层子工作",
        "detail": "沿child继续向下"
      },
      {
        "id": "parent",
        "column": 1,
        "row": 2,
        "label": "无兄弟则沿return向上",
        "detail": "父节点也进入complete"
      },
      {
        "id": "leaf",
        "column": 0,
        "row": 3,
        "label": "没有子工作或已完成",
        "detail": "转入回溯，不是直接提交"
      },
      {
        "id": "finished",
        "column": 1,
        "row": 3,
        "label": "回到根得到完成树",
        "detail": "等待commit或被后续工作替代"
      }
    ],
    "edges": [
      {
        "from": "unit",
        "to": "begin"
      },
      {
        "from": "begin",
        "to": "child",
        "label": "有子工作"
      },
      {
        "from": "child",
        "to": "begin",
        "label": "下一个节点",
        "dashed": true
      },
      {
        "from": "begin",
        "to": "leaf",
        "label": "无子工作",
        "dashed": true
      },
      {
        "from": "leaf",
        "to": "complete",
        "label": "进入回溯"
      },
      {
        "from": "complete",
        "to": "sibling"
      },
      {
        "from": "sibling",
        "to": "begin",
        "label": "有兄弟",
        "dashed": true
      },
      {
        "from": "sibling",
        "to": "parent",
        "label": "无兄弟"
      },
      {
        "from": "parent",
        "to": "complete",
        "label": "继续回溯",
        "dashed": true
      },
      {
        "from": "parent",
        "to": "finished",
        "label": "根已完成",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/react/04-调度与协调/14-fiber-探寻阶段beginwork.md",
      "view/learning/react/04-调度与协调/15-fiber-回溯阶段completeWork.md",
      "view/learning/react/03-源码起步/05-createRoot.md",
      "view/learning/react/03-源码起步/06-render.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://github.com/facebook/react/blob/v18.2.0/packages/react-reconciler/src/ReactFiberWorkLoop.new.js"
    ]
  },
  {
    "id": "react-commit-effect-phases",
    "title": "React提交：DOM、ref与不同Effect",
    "description": "commit子阶段与浏览器paint需要分开，不承诺所有Effect都在绘制后。",
    "reading": "左列给出本系列 React18 模型的 before-mutation、mutation、layout 与后续 passive 处理。Mutation 对可见宿主树应用变化，并处理对应清理；layout 阶段运行布局类 setup 与相关 ref 挂接。右侧强调 insertion effect 在变更相关处理中工作，不能依赖整个DOM或ref已经就绪；passive effect 可在不同调度条件下于绘制前执行，不能把本文中“绘制后”的简化描述当作保证。浏览器是否获得绘制机会由宿主和工作负载共同决定。",
    "notes": [
      "effect更新通常先清理旧依赖对应的工作，再建立新工作；StrictMode开发检查可能增加一次setup/cleanup。",
      "useInsertionEffect的清理与建立可按组件交错，不代表全树先清理再全树建立。"
    ],
    "nodes": [
      {
        "id": "finished",
        "column": 0,
        "row": 0,
        "label": "取得可提交的完成树",
        "detail": "未提交渲染可被放弃"
      },
      {
        "id": "insertion",
        "column": 1,
        "row": 0,
        "label": "插入类Effect的边界",
        "detail": "不依赖DOM或ref全部就绪"
      },
      {
        "id": "before",
        "column": 0,
        "row": 1,
        "label": "Before Mutation",
        "detail": "读取需在宿主变更前取的快照"
      },
      {
        "id": "ref",
        "column": 1,
        "row": 1,
        "label": "ref清理与挂接有阶段",
        "detail": "不是render时任意修改引用"
      },
      {
        "id": "mutation",
        "column": 0,
        "row": 2,
        "label": "Mutation",
        "detail": "应用宿主变更与相关清理"
      },
      {
        "id": "layout",
        "column": 1,
        "row": 2,
        "label": "Layout",
        "detail": "布局类setup及相关ref处理"
      },
      {
        "id": "passive",
        "column": 0,
        "row": 3,
        "label": "处理Passive Effects",
        "detail": "旧cleanup后运行相应setup"
      },
      {
        "id": "paint",
        "column": 1,
        "row": 3,
        "label": "浏览器绘制机会",
        "detail": "不能给passive固定排在其后"
      }
    ],
    "edges": [
      {
        "from": "finished",
        "to": "before"
      },
      {
        "from": "before",
        "to": "mutation"
      },
      {
        "from": "mutation",
        "to": "layout"
      },
      {
        "from": "layout",
        "to": "passive",
        "label": "按调度处理",
        "dashed": true
      },
      {
        "from": "mutation",
        "to": "insertion",
        "label": "插入类处理",
        "dashed": true
      },
      {
        "from": "layout",
        "to": "ref",
        "label": "相关挂接",
        "dashed": true
      },
      {
        "from": "layout",
        "to": "paint",
        "label": "宿主可获得机会",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/react/01-入门与组件/06-Effect与外部系统.md",
      "view/learning/react/05-Hooks与并发/17-useEffect-源码解析.md",
      "view/learning/react/05-Hooks与并发/21-useInsertionEffect-源码详解.md",
      "view/learning/react/05-Hooks与并发/22-useImperativeHandle-源码详解.md",
      "view/blogs/react/useEffect.md",
      "view/blogs/react/useLayoutEffect.md",
      "view/blogs/react/useImperativeHandle.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://react.dev/reference/react/useEffect",
      "https://react.dev/reference/react/useInsertionEffect",
      "https://github.com/facebook/react/blob/v18.2.0/packages/react-reconciler/src/ReactFiberCommitWork.new.js"
    ]
  },
  {
    "id": "react-hook-slots-state-queue",
    "title": "Hook：稳定调用槽位与状态更新队列",
    "description": "同一组件实例按相同次序解释Hook，状态更新不直接改当前渲染快照。",
    "reading": "左列表示挂载时按调用次序建立 Hook 记录，更新时按相同次序复用；若条件分支跳过一个普通 Hook，后面的调用会对不上原来的记录。右列以状态 Hook 为例，dispatch 把更新加入对应队列并请求调度，下次渲染按选定优先级计算新状态。这里并非每种 Hook 都有相同的状态队列；ref保存对象、effect保存副作用描述，必须区分其负载。当前正在执行的函数仍读取本轮快照。",
    "notes": [
      "这是React18源码系列的普通Hook模型；React的use等特殊API规则需单独阅读。",
      "相同调用次序依赖组件身份稳定，任意改key重建组件也会重置这一组记录。"
    ],
    "nodes": [
      {
        "id": "mount",
        "column": 0,
        "row": 0,
        "label": "挂载时依次调用Hook",
        "detail": "建立本实例的有序记录"
      },
      {
        "id": "dispatch",
        "column": 1,
        "row": 0,
        "label": "状态Hook的dispatch",
        "detail": "捕获对应队列与调度目标"
      },
      {
        "id": "slots",
        "column": 0,
        "row": 1,
        "label": "保存Hook记录关系",
        "detail": "state、ref、effect负载不同"
      },
      {
        "id": "queue",
        "column": 1,
        "row": 1,
        "label": "更新进入状态队列",
        "detail": "值更新或函数更新分别处理"
      },
      {
        "id": "update",
        "column": 0,
        "row": 2,
        "label": "更新时依序复用记录",
        "detail": "不能随分支随意增减调用"
      },
      {
        "id": "calculate",
        "column": 1,
        "row": 2,
        "label": "渲染消费相关更新",
        "detail": "按本轮lanes等规则计算"
      },
      {
        "id": "mismatch",
        "column": 0,
        "row": 3,
        "label": "跳过调用会造成错位",
        "detail": "规则检查与运行检查暴露问题"
      },
      {
        "id": "snapshot",
        "column": 1,
        "row": 3,
        "label": "形成下一轮状态快照",
        "detail": "当前闭包不会被原地改写"
      }
    ],
    "edges": [
      {
        "from": "mount",
        "to": "slots"
      },
      {
        "from": "slots",
        "to": "update"
      },
      {
        "from": "update",
        "to": "mismatch",
        "label": "次序被破坏"
      },
      {
        "from": "dispatch",
        "to": "queue"
      },
      {
        "from": "queue",
        "to": "calculate",
        "label": "请求渲染后"
      },
      {
        "from": "calculate",
        "to": "snapshot"
      },
      {
        "from": "update",
        "to": "calculate",
        "label": "按对应槽位读取"
      },
      {
        "from": "snapshot",
        "to": "dispatch",
        "label": "下一次交互",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/react/05-Hooks与并发/18-useState-源码解析.md",
      "view/learning/react/05-Hooks与并发/20-useRef-源码解析.md",
      "view/learning/react/05-Hooks与并发/26-为什么-hooks-不能写在-if-判断里面.md",
      "view/blogs/react/useState.md",
      "view/blogs/react/useReducer.md",
      "view/blogs/react/useRef.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://react.dev/learn/state-as-a-snapshot",
      "https://react.dev/reference/rules/rules-of-hooks"
    ]
  },
  {
    "id": "react-keyed-state-identity",
    "title": "React身份：状态归属于树中的位置与key",
    "description": "替换类型或key会重建一组状态，列表移动需要稳定身份。",
    "reading": "左列先比较同一父级中的元素类型与 key；可匹配时 React 尝试复用已有组件身份，仍需重新计算本轮输出。右列展示不能匹配时的卸载与挂载，旧 Hook 状态和外部订阅应随旧身份清理。列表索引作为 key 在重排时可能把另一项数据交给原来的实例，导致输入草稿或局部状态串项。key 不会作为普通 prop 自动传给组件，也不是跨父级移动的通用保留凭证。",
    "notes": [
      "更改key可有意重置表单，但不应当作为修复状态管理问题的默认办法。",
      "render计算与DOM提交分开；复用组件身份不保证跳过渲染。"
    ],
    "nodes": [
      {
        "id": "new",
        "column": 0,
        "row": 0,
        "label": "同父级的新元素描述",
        "detail": "类型、key与所在位置参与匹配"
      },
      {
        "id": "old",
        "column": 1,
        "row": 0,
        "label": "已有组件身份",
        "detail": "持有Hook状态与资源"
      },
      {
        "id": "match",
        "column": 0,
        "row": 1,
        "label": "检查是否能对应旧身份",
        "detail": "列表优先使用稳定业务key"
      },
      {
        "id": "unmount",
        "column": 1,
        "row": 1,
        "label": "无法匹配则结束旧身份",
        "detail": "清理Effect与引用"
      },
      {
        "id": "reuse",
        "column": 0,
        "row": 2,
        "label": "复用身份并计算新输出",
        "detail": "输入变了仍可能重新render"
      },
      {
        "id": "mount",
        "column": 1,
        "row": 2,
        "label": "建立新的组件身份",
        "detail": "重新初始化状态与Effect"
      },
      {
        "id": "move",
        "column": 0,
        "row": 3,
        "label": "重排时保持数据归属",
        "detail": "不让局部草稿跟错记录"
      },
      {
        "id": "reset",
        "column": 1,
        "row": 3,
        "label": "有意更改key可重置",
        "detail": "这是产品决定而非性能保证"
      }
    ],
    "edges": [
      {
        "from": "new",
        "to": "match"
      },
      {
        "from": "old",
        "to": "match",
        "label": "比较已有身份"
      },
      {
        "from": "match",
        "to": "reuse",
        "label": "类型与key可复用"
      },
      {
        "from": "match",
        "to": "unmount",
        "label": "身份不同"
      },
      {
        "from": "unmount",
        "to": "mount"
      },
      {
        "from": "reuse",
        "to": "move"
      },
      {
        "from": "mount",
        "to": "reset",
        "label": "理解重建代价",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/react/01-入门与组件/03-组件与Props.md",
      "view/learning/react/01-入门与组件/05-表单与列表更新.md",
      "view/learning/react/04-调度与协调/13-虚拟DOM.md",
      "view/blogs/react/99.React16 18.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://react.dev/learn/preserving-and-resetting-state"
    ]
  },
  {
    "id": "react-scheduler-two-heaps",
    "title": "React18调度：延迟队列与可执行队列",
    "description": "lanes表达渲染优先关系，Scheduler堆负责协作任务的选择。",
    "reading": "左列从更新 lanes 的选择与根调度进入 Scheduler 任务，映射后的调度优先级不是把 lane 位图原样塞进堆。右列 timerQueue 按 startTime 管理未到时任务，到期后移入按 expirationTime 排序的 taskQueue。执行循环在适用时检查让出条件，返回 continuation 可表示仍有后续工作。让出只发生在实现安排的检查点，不能抢占任意正在执行的 JavaScript；过期任务也有不同处理路径。",
    "notes": [
      "图以React18.2 Scheduler源码为依据，队列结构、宿主API与时间预算均不是公共固定保证。",
      "最小堆只保证堆顶选择，不等于把所有任务始终按最终执行次序完全排序。"
    ],
    "nodes": [
      {
        "id": "lanes",
        "column": 0,
        "row": 0,
        "label": "更新标记与选择lanes",
        "detail": "Reconciler管理渲染工作范围"
      },
      {
        "id": "timer",
        "column": 1,
        "row": 0,
        "label": "延迟任务进入timerQueue",
        "detail": "按startTime决定何时可运行"
      },
      {
        "id": "schedule",
        "column": 0,
        "row": 1,
        "label": "根请求合适优先级任务",
        "detail": "转换为Scheduler任务信息"
      },
      {
        "id": "ready",
        "column": 1,
        "row": 1,
        "label": "到时移入taskQueue",
        "detail": "按expirationTime选择堆顶"
      },
      {
        "id": "host",
        "column": 0,
        "row": 2,
        "label": "宿主回调进入工作循环",
        "detail": "当前JS不能被任意抢占"
      },
      {
        "id": "task",
        "column": 1,
        "row": 2,
        "label": "执行当前任务回调",
        "detail": "检查到期与让出条件"
      },
      {
        "id": "yield",
        "column": 0,
        "row": 3,
        "label": "必要时让出宿主",
        "detail": "后续回调继续工作"
      },
      {
        "id": "continuation",
        "column": 1,
        "row": 3,
        "label": "保留continuation或完成",
        "detail": "完成任务从队列中移除"
      }
    ],
    "edges": [
      {
        "from": "lanes",
        "to": "schedule"
      },
      {
        "from": "schedule",
        "to": "timer",
        "label": "有延迟"
      },
      {
        "from": "timer",
        "to": "ready",
        "label": "到达startTime"
      },
      {
        "from": "schedule",
        "to": "ready",
        "label": "可立即调度"
      },
      {
        "from": "ready",
        "to": "host",
        "label": "安排宿主回调"
      },
      {
        "from": "host",
        "to": "task"
      },
      {
        "from": "task",
        "to": "continuation"
      },
      {
        "from": "continuation",
        "to": "yield",
        "label": "仍有工作且需让出"
      },
      {
        "from": "yield",
        "to": "host",
        "label": "下一次机会",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/react/03-源码起步/04-React-任务优先级.md",
      "view/learning/react/04-调度与协调/07-React-任务队列-最小堆.md",
      "view/learning/react/04-调度与协调/08-schedule调度-任务生成.md",
      "view/learning/react/04-调度与协调/09-schedule调度-任务入队与调度.md",
      "view/learning/react/04-调度与协调/10-Schedule调度-任务执行启动机制.md",
      "view/learning/react/04-调度与协调/11-schedule调度-flushWork执行入口.md",
      "view/learning/react/04-调度与协调/12-schedule调度-workLoop任务循环.md",
      "view/learning/react/04-调度与协调/16-Reconciler-与-Scheduler-的协作-时间切片与可中断渲染.md",
      "view/learning/react/05-Hooks与并发/23-useTransition-源码详解.md",
      "view/blogs/react/useTransition.md",
      "view/blogs/react/useDeferredValue.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://github.com/facebook/react/blob/v18.2.0/packages/scheduler/src/forks/Scheduler.js"
    ]
  },
  {
    "id": "react-context-provider-dependencies",
    "title": "Context：最近Provider与消费者依赖",
    "description": "跨层读取由组件树范围决定，更新传播不是全局变量赋值。",
    "reading": "左列表示渲染遍历进入与离开 Provider 时维护当前作用域，内层 Provider 为其后代覆盖同一个 Context 的值。右列表示消费者读取最近值并记录依赖，Provider 值按 Object.is 比较发生变化时，React 使相关消费工作重新参与渲染。memo不会阻止组件读取的Context更新，但这也不等于Provider下所有无关组件必然执行同样的工作。高频状态应拆范围并保持适当值身份，不能靠空依赖掩盖真正变化。",
    "notes": [
      "默认值只在没有匹配Provider时使用，Provider显式传undefined不会自动回到默认值。",
      "Context传播值与业务更新能力是不同设计；可把读值与动作分别提供。"
    ],
    "nodes": [
      {
        "id": "provider",
        "column": 0,
        "row": 0,
        "label": "进入外层Provider",
        "detail": "建立此子树的当前值范围"
      },
      {
        "id": "consumer",
        "column": 1,
        "row": 0,
        "label": "消费者读取Context",
        "detail": "沿组件树取得最近提供值"
      },
      {
        "id": "nested",
        "column": 0,
        "row": 1,
        "label": "进入同Context内层Provider",
        "detail": "只覆盖它自己的后代"
      },
      {
        "id": "depend",
        "column": 1,
        "row": 1,
        "label": "记录本次消费依赖",
        "detail": "与普通props比较分开考虑"
      },
      {
        "id": "leave",
        "column": 0,
        "row": 2,
        "label": "离开内层范围",
        "detail": "恢复外层提供值"
      },
      {
        "id": "changed",
        "column": 1,
        "row": 2,
        "label": "Provider值发生变化",
        "detail": "使用Object.is比较新旧值"
      },
      {
        "id": "outer",
        "column": 0,
        "row": 3,
        "label": "其他分支仍读外层值",
        "detail": "不是整个应用被全局覆盖"
      },
      {
        "id": "update",
        "column": 1,
        "row": 3,
        "label": "相关消费者重新计算",
        "detail": "memo不屏蔽已消费Context"
      }
    ],
    "edges": [
      {
        "from": "provider",
        "to": "consumer",
        "label": "提供当前值"
      },
      {
        "from": "provider",
        "to": "nested"
      },
      {
        "from": "nested",
        "to": "leave"
      },
      {
        "from": "leave",
        "to": "outer"
      },
      {
        "from": "consumer",
        "to": "depend"
      },
      {
        "from": "changed",
        "to": "update",
        "label": "传播相关变化"
      },
      {
        "from": "depend",
        "to": "update",
        "label": "已登记消费者",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/react/05-Hooks与并发/25-context-源码详解.md",
      "view/blogs/react/useContext.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://react.dev/reference/react/useContext"
    ]
  },
  {
    "id": "react-suspense-retry-boundary",
    "title": "Suspense：挂起、边界反馈与重试",
    "description": "等待信号不等于错误，普通Effect请求也不会自动进入Suspense。",
    "reading": "左列是在受支持的数据或代码加载方案下渲染子树，尚未就绪时让最近合适的 Suspense 边界处理等待。右列区分首次 fallback 与过渡中可能保留已有界面的策略。图中错误边限定为客户端渲染或客户端重试仍失败时交给错误边界。流式服务器渲染中的某些子树错误可先输出最近 Suspense 的 fallback，客户端再尝试渲染；不能把服务器首次错误直接等同于最终错误页。普通 Effect 请求仍需自行管理 loading。",
    "notes": [
      "这张图总结React公共行为，并以18系列源码解释重试，内部wakeable与flags并非稳定API。",
      "服务器流式错误可先fallback再由客户端重试；客户端成功时不必显示原服务器错误，仍失败才进入相应ErrorBoundary。",
      "Suspense不保证请求去重、持久缓存或取消，数据层仍要管理资源身份与生命周期。"
    ],
    "nodes": [
      {
        "id": "render",
        "column": 0,
        "row": 0,
        "label": "渲染需要异步资源的子树",
        "detail": "必须使用受支持的接入方式"
      },
      {
        "id": "boundary",
        "column": 1,
        "row": 0,
        "label": "找到合适Suspense边界",
        "detail": "等待反馈有自己的显示策略"
      },
      {
        "id": "pending",
        "column": 0,
        "row": 1,
        "label": "资源尚未就绪而挂起",
        "detail": "不是返回一个空字符串"
      },
      {
        "id": "feedback",
        "column": 1,
        "row": 1,
        "label": "首次fallback或保留旧界面",
        "detail": "取决于边界与更新方式"
      },
      {
        "id": "ready",
        "column": 0,
        "row": 2,
        "label": "资源就绪并通知重试",
        "detail": "数据层应保持稳定资源身份"
      },
      {
        "id": "retry",
        "column": 1,
        "row": 2,
        "label": "重新尝试渲染子树",
        "detail": "未提交的工作可重新执行"
      },
      {
        "id": "success",
        "column": 0,
        "row": 3,
        "label": "成功后提交实际内容",
        "detail": "清理与挂接按提交规则处理"
      },
      {
        "id": "error",
        "column": 1,
        "row": 3,
        "label": "客户端仍失败才交边界",
        "detail": "服务器可先fallback再客户端重试"
      }
    ],
    "edges": [
      {
        "from": "render",
        "to": "pending",
        "label": "尚未就绪"
      },
      {
        "from": "pending",
        "to": "boundary"
      },
      {
        "from": "boundary",
        "to": "feedback"
      },
      {
        "from": "pending",
        "to": "ready",
        "label": "等待信号"
      },
      {
        "from": "ready",
        "to": "retry"
      },
      {
        "from": "retry",
        "to": "success",
        "label": "成功"
      },
      {
        "from": "retry",
        "to": "error",
        "label": "客户端仍失败"
      }
    ],
    "docs": [
      "view/learning/react/05-Hooks与并发/24-Suspense-源码详解.md",
      "view/learning/nextjs/03-渲染与数据/16-streaming流式.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://react.dev/reference/react/Suspense"
    ]
  },
  {
    "id": "react-memo-dependency-cache",
    "title": "memo与Hook缓存：身份、依赖和重新计算",
    "description": "缓存值或函数不能用来证明副作用安全或永久保留。",
    "reading": "左列是 useMemo/useCallback 的依赖比较：React 按 Object.is 逐项比较本轮与前轮依赖，相同时可复用之前的值或函数身份，变化时重新计算或采用本轮函数。右列是 memo 组件的 props 比较，它与 Hook 缓存不是同一个缓存入口；组件自身状态和消费的 Context 仍能触发更新。遗漏依赖会让旧闭包被继续使用，增加缓存本身也有比较和保留成本。正确性不应依赖这些性能缓存永远不被丢弃。",
    "notes": [
      "useCallback缓存函数身份而非运行函数并缓存其结果；useMemo计算函数应保持纯。",
      "若工作本来很便宜或引用稳定无收益，先保持简单并量测再决定。"
    ],
    "nodes": [
      {
        "id": "render",
        "column": 0,
        "row": 0,
        "label": "当前渲染调用缓存Hook",
        "detail": "提供计算或函数与依赖"
      },
      {
        "id": "props",
        "column": 1,
        "row": 0,
        "label": "父级产生组件props",
        "detail": "对象与函数身份也参与比较"
      },
      {
        "id": "compare",
        "column": 0,
        "row": 1,
        "label": "逐项Object.is比较依赖",
        "detail": "数量和书写次序应保持稳定"
      },
      {
        "id": "memo",
        "column": 1,
        "row": 1,
        "label": "memo比较本轮props",
        "detail": "有自定义比较时需覆盖真实影响"
      },
      {
        "id": "reuse",
        "column": 0,
        "row": 2,
        "label": "未变则可复用缓存",
        "detail": "值缓存或函数身份缓存"
      },
      {
        "id": "state",
        "column": 1,
        "row": 2,
        "label": "状态或Context仍可更新",
        "detail": "props相同不等于绝不render"
      },
      {
        "id": "recompute",
        "column": 0,
        "row": 3,
        "label": "依赖变则计算或更新函数",
        "detail": "遗漏依赖可能保留过期闭包"
      },
      {
        "id": "measure",
        "column": 1,
        "row": 3,
        "label": "观察真实交互性能",
        "detail": "缓存属于优化而非业务事实"
      }
    ],
    "edges": [
      {
        "from": "render",
        "to": "compare"
      },
      {
        "from": "compare",
        "to": "reuse",
        "label": "依赖相同"
      },
      {
        "from": "compare",
        "to": "recompute",
        "label": "依赖变化"
      },
      {
        "from": "props",
        "to": "memo"
      },
      {
        "from": "memo",
        "to": "state",
        "label": "另有更新来源"
      },
      {
        "from": "state",
        "to": "measure"
      },
      {
        "from": "recompute",
        "to": "measure",
        "label": "检查收益"
      },
      {
        "from": "reuse",
        "to": "measure",
        "label": "也有保留成本",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/react/05-Hooks与并发/19-01-useMemo源码解析.md",
      "view/learning/react/05-Hooks与并发/19-02-useCallback源码解析.md",
      "view/blogs/react/useMemo.md",
      "view/blogs/react/useCallback.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://react.dev/reference/react/useMemo",
      "https://react.dev/reference/react/useCallback",
      "https://react.dev/reference/react/memo"
    ]
  },
  {
    "id": "promise-resolution-read-once",
    "title": "A+解析：身份、类型与一次性读取then",
    "description": "采用结果前先确定分支，读取getter本身就可能执行用户代码。",
    "reading": "图从解析子 Promise 与返回值 x 的关系开始，先排除直接自解析。x 为普通值时成功交付；为对象或函数时只读取一次 then，getter 抛错就拒绝，非函数 then 则仍把 x 作为普通值交付。可调用 then 必须以 x 为接收者调用，并进入带首次通知保护的采用过程。这里讲 A+ 的互操作核心，不规定原生 Promise 的全部构造器、微任务和组合器行为；旧手写代码也需要逐项检查，图本身不证明它已经通过官方测试。",
    "notes": [
      "直接自解析必须拒绝；多对象循环的检测范围不能随意扩张成A+强制规则。",
      "原生PromiseResolve还包含身份与构造器相关规则，不等同于只写一个instanceof判断。"
    ],
    "nodes": [
      {
        "id": "input",
        "column": 0,
        "row": 0,
        "label": "解析promise与返回值x",
        "detail": "解析目标是子链的结果"
      },
      {
        "id": "self",
        "column": 1,
        "row": 0,
        "label": "x就是该promise吗",
        "detail": "是则以TypeError拒绝"
      },
      {
        "id": "kind",
        "column": 0,
        "row": 1,
        "label": "判断x是否对象或函数",
        "detail": "其余可直接成功交付"
      },
      {
        "id": "read",
        "column": 1,
        "row": 1,
        "label": "只读取一次x.then",
        "detail": "getter可能有副作用或抛错"
      },
      {
        "id": "plain",
        "column": 0,
        "row": 2,
        "label": "普通值或不可调用then",
        "detail": "以x作为成功值"
      },
      {
        "id": "call",
        "column": 1,
        "row": 2,
        "label": "then可调用则调用",
        "detail": "以x为this传入两个通知器"
      },
      {
        "id": "finish",
        "column": 0,
        "row": 3,
        "label": "交付本层结果",
        "detail": "拒绝原因保持原有身份"
      },
      {
        "id": "adopt",
        "column": 1,
        "row": 3,
        "label": "采用后续通知",
        "detail": "成功值继续解析而非直接装箱"
      }
    ],
    "edges": [
      {
        "from": "input",
        "to": "self",
        "label": "先检查身份"
      },
      {
        "from": "self",
        "to": "kind",
        "label": "非自解析"
      },
      {
        "from": "kind",
        "to": "plain",
        "label": "非对象函数"
      },
      {
        "from": "kind",
        "to": "read",
        "label": "对象或函数"
      },
      {
        "from": "read",
        "to": "plain",
        "label": "then不可调用"
      },
      {
        "from": "read",
        "to": "finish",
        "label": "getter抛错"
      },
      {
        "from": "read",
        "to": "call",
        "label": "then为函数"
      },
      {
        "from": "call",
        "to": "adopt"
      }
    ],
    "docs": [
      "view/learning/promise/02-采用与调度/09-resolve同化.md",
      "view/learning/promise/02-采用与调度/11-thenable协议.md",
      "view/learning/promise/04-Promises-A+规范/22-解析过程类型与读取.md",
      "view/learning/promise/04-Promises-A+规范/24-自引用与恶意thenable.md",
      "view/learning/promise/05-实现与验收/25-手写完整实现.md",
      "view/learning/javascript/07-手写与项目/65-手写Promise.md",
      "view/problem/Promise.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://promisesaplus.com/"
    ]
  },
  {
    "id": "promise-first-notification-lock",
    "title": "首次通知锁与最终结算是两层状态",
    "description": "先resolve一个pending thenable，也已经用掉本次决定权。",
    "reading": "左列是某次 thenable 调用自己的 called 保护，首次成功或失败通知先占用决定权，后续通知与调用后抛错不再改写这次决定。右列说明成功通知的值还会递归采用：如果它是 pending Promise，外层仍 pending，但已经不能被同一次调用随后发出的 reject 抢走。外部构造器 resolve/reject 的首次决定锁与每层 thenable 的 called 也应分开管理，不能只用最终 state===pending 作为全部保护条件。",
    "notes": [
      "每次采用可调用then都需要相应的首次通知保护，不能用一个全局布尔量管所有嵌套层。",
      "finally的异步清理会形成另一段结果采用，不表示原结果可被任意再次写入。"
    ],
    "nodes": [
      {
        "id": "then",
        "column": 0,
        "row": 0,
        "label": "调用当前thenable.then",
        "detail": "本层建立called保护"
      },
      {
        "id": "pending",
        "column": 1,
        "row": 0,
        "label": "被采用值仍pending",
        "detail": "尚未给出最终成功或失败"
      },
      {
        "id": "first",
        "column": 0,
        "row": 1,
        "label": "首次resolve或reject通知",
        "detail": "先占用本层决定权"
      },
      {
        "id": "resolve",
        "column": 1,
        "row": 1,
        "label": "resolve值继续解析",
        "detail": "成功通知也可能采用等待结果"
      },
      {
        "id": "later",
        "column": 0,
        "row": 2,
        "label": "随后重复通知或抛错",
        "detail": "已占用时忽略改写尝试"
      },
      {
        "id": "wait",
        "column": 1,
        "row": 2,
        "label": "外层跟随采用结果",
        "detail": "pending不代表决定权还空闲"
      },
      {
        "id": "settled",
        "column": 0,
        "row": 3,
        "label": "拒绝则进入拒绝结果",
        "detail": "原因按规则保留"
      },
      {
        "id": "final",
        "column": 1,
        "row": 3,
        "label": "最终成功或失败",
        "detail": "状态结算后不再反转"
      }
    ],
    "edges": [
      {
        "from": "then",
        "to": "first"
      },
      {
        "from": "first",
        "to": "resolve",
        "label": "首次为成功通知"
      },
      {
        "from": "first",
        "to": "settled",
        "label": "首次为拒绝通知"
      },
      {
        "from": "first",
        "to": "later",
        "label": "之后任何通知"
      },
      {
        "from": "resolve",
        "to": "pending",
        "label": "需要等待时"
      },
      {
        "from": "pending",
        "to": "wait"
      },
      {
        "from": "wait",
        "to": "final",
        "label": "采用结果到达"
      },
      {
        "from": "settled",
        "to": "final",
        "label": "已确定拒绝"
      }
    ],
    "docs": [
      "view/learning/promise/01-结果与链/02-状态与命运.md",
      "view/learning/promise/02-采用与调度/11-thenable协议.md",
      "view/learning/promise/04-Promises-A+规范/23-解析过程通知与异常.md",
      "view/learning/promise/04-Promises-A+规范/24-自引用与恶意thenable.md",
      "view/learning/promise/05-实现与验收/25-手写完整实现.md",
      "view/learning/javascript/03-模块与异步/34-Promise状态与链.md",
      "view/learning/javascript/07-手写与项目/65-手写Promise.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://promisesaplus.com/"
    ]
  },
  {
    "id": "promise-limited-factory-scheduling",
    "title": "受限并发：限制工厂启动，不是限制等待",
    "description": "调度器保存游标、活动数、结果位置与停止原因。",
    "reading": "左列从任务工厂集合进入调度，只有获得空闲槽位的工厂才被调用，因此它能限制实际启动数量。右列是完成回调更新活动数与按输入索引保存结果，然后再放入下一项。首次失败或取消后应停止新的启动；已在运行的任务只有接入取消协议才会停止。同步展开自定义 iterable 也会执行用户代码，因此展开前后的取消状态与错误都要检查。按索引输出并不要求按索引完成。",
    "notes": [
      "把已经启动的Promise交给all不会倒过来限制它们的启动。",
      "本图不承诺多线程CPU并行或事务回滚；是否等待运行中任务退出属于返回契约。"
    ],
    "nodes": [
      {
        "id": "factories",
        "column": 0,
        "row": 0,
        "label": "接收可延迟调用的工厂",
        "detail": "展开iterable也可能执行代码"
      },
      {
        "id": "state",
        "column": 1,
        "row": 0,
        "label": "调度状态",
        "detail": "next、active、results与stop"
      },
      {
        "id": "check",
        "column": 0,
        "row": 1,
        "label": "检查取消与停止原因",
        "detail": "展开后和启动前仍要确认"
      },
      {
        "id": "slot",
        "column": 1,
        "row": 1,
        "label": "有槽位才调用工厂",
        "detail": "active保持在并发上限内"
      },
      {
        "id": "work",
        "column": 0,
        "row": 2,
        "label": "任务成功、失败或取消",
        "detail": "捕获同步抛错和异步拒绝"
      },
      {
        "id": "record",
        "column": 1,
        "row": 2,
        "label": "释放槽位并记录索引结果",
        "detail": "首次失败或取消更新stop"
      },
      {
        "id": "more",
        "column": 0,
        "row": 3,
        "label": "未停止且还有输入",
        "detail": "补入下一项直到无可启动项"
      },
      {
        "id": "finish",
        "column": 1,
        "row": 3,
        "label": "按契约完成或拒绝",
        "detail": "清理监听，运行中任务另行管理"
      }
    ],
    "edges": [
      {
        "from": "factories",
        "to": "check"
      },
      {
        "from": "state",
        "to": "check",
        "label": "读取调度约束"
      },
      {
        "from": "check",
        "to": "slot",
        "label": "允许启动"
      },
      {
        "from": "slot",
        "to": "work"
      },
      {
        "from": "work",
        "to": "record",
        "label": "完成通知"
      },
      {
        "from": "record",
        "to": "more",
        "label": "可继续时"
      },
      {
        "from": "more",
        "to": "check",
        "label": "下一项",
        "dashed": true
      },
      {
        "from": "record",
        "to": "finish",
        "label": "已停止或全部完成"
      }
    ],
    "docs": [
      "view/learning/javascript/03-模块与异步/39-受限并发.md",
      "view/learning/promise/03-组合与控制/19-受限并发.md",
      "view/problem/Promise管理.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/all",
      "https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal"
    ]
  },
  {
    "id": "promise-all-indexed-aggregation",
    "title": "Promise.all：计数与输入索引分别保存",
    "description": "先为每项登记结果位置，再判断全部完成或首次拒绝。",
    "reading": "左列枚举输入并为每项保存稳定索引，采用每项结果后登记成功与失败处理器。右列中不同项可按任意顺序完成，成功时写回原索引位置并递减剩余计数，全部成功后交付数组；首次拒绝则让聚合结果拒绝，但不会自动取消其他任务。实现还必须正确处理空输入、迭代抛错与 thenable 重复通知，不能只在最后一个索引回调里返回结果。",
    "notes": [
      "all负责聚合结果，不负责受限并发、启动任务工厂或撤销已发生的副作用。",
      "手写教学实现需说明目标规范范围，不能仅凭常见数组输入就声称兼容所有原生行为。"
    ],
    "nodes": [
      {
        "id": "input",
        "column": 0,
        "row": 0,
        "label": "枚举可迭代输入",
        "detail": "记录每一项的输入索引"
      },
      {
        "id": "results",
        "column": 1,
        "row": 0,
        "label": "建立结果数组与计数",
        "detail": "输出位置和完成顺序分离"
      },
      {
        "id": "adopt",
        "column": 0,
        "row": 1,
        "label": "逐项采用结果",
        "detail": "值、Promise与thenable均需处理"
      },
      {
        "id": "success",
        "column": 1,
        "row": 1,
        "label": "某项成功",
        "detail": "写results[index]并减少剩余"
      },
      {
        "id": "handlers",
        "column": 0,
        "row": 2,
        "label": "登记各项成功失败反应",
        "detail": "枚举抛错也进入拒绝路径"
      },
      {
        "id": "failure",
        "column": 1,
        "row": 2,
        "label": "任一项首次拒绝",
        "detail": "聚合结果拒绝但其他项继续"
      },
      {
        "id": "empty",
        "column": 0,
        "row": 3,
        "label": "空输入单独完成",
        "detail": "无需等待不存在的回调"
      },
      {
        "id": "finish",
        "column": 1,
        "row": 3,
        "label": "剩余为零则全部成功",
        "detail": "按输入顺序交付结果"
      }
    ],
    "edges": [
      {
        "from": "input",
        "to": "results"
      },
      {
        "from": "input",
        "to": "adopt"
      },
      {
        "from": "adopt",
        "to": "handlers"
      },
      {
        "from": "handlers",
        "to": "success",
        "label": "成功反应"
      },
      {
        "from": "handlers",
        "to": "failure",
        "label": "拒绝反应"
      },
      {
        "from": "success",
        "to": "finish",
        "label": "全部成功"
      },
      {
        "from": "input",
        "to": "empty",
        "label": "没有条目"
      },
      {
        "from": "empty",
        "to": "finish"
      }
    ],
    "docs": [
      "view/learning/javascript/03-模块与异步/35-Promise并发组合.md",
      "view/learning/promise/03-组合与控制/14-all全部成功.md",
      "view/problem/模拟Promise.all 的实现.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/all"
    ]
  },
  {
    "id": "engineering-sourcemap-composition",
    "title": "SourceMap：多次转换要保留映射链",
    "description": "定位关系从生成位置逐层回到原始位置，不是把源码复制回去执行。",
    "reading": "左列表示源码经过编译与压缩产生最终输出，每一步改变行列位置。右列保存每一步生成位置到上一份输入位置的映射，工具需要组合映射才能把线上堆栈定位回原始源码。只生成最后一步映射可能仅回到中间代码；缺失 sourcesContent、路径或部署版本不一致也会让定位失败。SourceMap不会改变正在执行的代码，也不能替代真实断点和调用栈证据。",
    "notes": [
      "映射内容可能公开源码与路径，是否部署到公网要由发布策略决定。",
      "sourceRoot、URL、构建版本和浏览器实际加载资源需要一起核验。"
    ],
    "nodes": [
      {
        "id": "source",
        "column": 0,
        "row": 0,
        "label": "原始TypeScript或SFC",
        "detail": "开发者阅读的位置"
      },
      {
        "id": "mapA",
        "column": 1,
        "row": 0,
        "label": "第一次转换映射",
        "detail": "中间代码位置指向原始位置"
      },
      {
        "id": "transpile",
        "column": 0,
        "row": 1,
        "label": "编译生成中间JavaScript",
        "detail": "语法和行列位置改变"
      },
      {
        "id": "mapB",
        "column": 1,
        "row": 1,
        "label": "压缩或再次转换映射",
        "detail": "最终代码位置指向中间位置"
      },
      {
        "id": "bundle",
        "column": 0,
        "row": 2,
        "label": "最终bundle与错误位置",
        "detail": "浏览器执行的实际文件"
      },
      {
        "id": "compose",
        "column": 1,
        "row": 2,
        "label": "组合映射链",
        "detail": "跨越每次转换回到原文"
      },
      {
        "id": "stack",
        "column": 0,
        "row": 3,
        "label": "收集真实堆栈或断点位置",
        "detail": "匹配准确的构建版本"
      },
      {
        "id": "original",
        "column": 1,
        "row": 3,
        "label": "展示原始位置与上下文",
        "detail": "映射不保证业务逻辑正确"
      }
    ],
    "edges": [
      {
        "from": "source",
        "to": "transpile"
      },
      {
        "from": "transpile",
        "to": "bundle"
      },
      {
        "from": "source",
        "to": "mapA",
        "label": "建立定位关系"
      },
      {
        "from": "transpile",
        "to": "mapB",
        "label": "下一次转换"
      },
      {
        "from": "mapA",
        "to": "compose"
      },
      {
        "from": "mapB",
        "to": "compose"
      },
      {
        "from": "bundle",
        "to": "stack"
      },
      {
        "from": "stack",
        "to": "compose",
        "label": "查生成位置"
      },
      {
        "from": "compose",
        "to": "original"
      }
    ],
    "docs": [
      "view/learning/engineering/01-模块与编译原理/05-SourceMap源码映射.md",
      "view/learning/react/03-源码起步/01-如何阅读大型项目源码.md",
      "view/blogs/webpack/6.webpack3升级webpack5(一).md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://developer.mozilla.org/en-US/docs/Glossary/Source_map",
      "https://webpack.js.org/configuration/devtool/"
    ]
  },
  {
    "id": "engineering-plugin-completion-contract",
    "title": "插件钩子：一次构建与异步完成契约",
    "description": "Compiler跨构建存在，Compilation描述本轮产物与依赖。",
    "reading": "左列从长生命周期 Compiler 进入每轮 Compilation，插件要在正确生命周期登记和读取本轮资产，不能把上轮结果误当作新一轮状态。右列比较同步、callback与Promise钩子的完成方式：tapAsync必须正确调用完成回调，tapPromise必须交付会正确结算的Promise；异步任务不返回就可能让构建过早结束或永久等待。错误也要走该钩子的失败出口，不能只写日志并继续发布错误产物。",
    "notes": [
      "Loader处理模块转换，Plugin参与更广构建生命周期，不能仅按文件扩展名互相替代。",
      "具体钩子的串并行和可改写资产阶段以锁定webpack版本为准。"
    ],
    "nodes": [
      {
        "id": "compiler",
        "column": 0,
        "row": 0,
        "label": "Compiler与插件注册",
        "detail": "watch中可经历多轮构建"
      },
      {
        "id": "sync",
        "column": 1,
        "row": 0,
        "label": "同步钩子tap",
        "detail": "完成调用后继续下个工作"
      },
      {
        "id": "compilation",
        "column": 0,
        "row": 1,
        "label": "本轮Compilation",
        "detail": "持有本轮依赖与资产"
      },
      {
        "id": "async",
        "column": 1,
        "row": 1,
        "label": "回调式异步钩子tapAsync",
        "detail": "结束时调用callback且只完成一次"
      },
      {
        "id": "hook",
        "column": 0,
        "row": 2,
        "label": "进入适用生命周期钩子",
        "detail": "按钩子类型选择完成协议"
      },
      {
        "id": "promise",
        "column": 1,
        "row": 2,
        "label": "Promise式钩子tapPromise",
        "detail": "返回可等待且正确失败的Promise"
      },
      {
        "id": "assets",
        "column": 0,
        "row": 3,
        "label": "处理本轮资产与报告",
        "detail": "选对processAssets等具体阶段"
      },
      {
        "id": "done",
        "column": 1,
        "row": 3,
        "label": "完成或失败传回构建器",
        "detail": "不遗留未被等待的工作"
      }
    ],
    "edges": [
      {
        "from": "compiler",
        "to": "compilation"
      },
      {
        "from": "compilation",
        "to": "hook"
      },
      {
        "from": "hook",
        "to": "sync",
        "label": "同步协议"
      },
      {
        "from": "hook",
        "to": "async",
        "label": "回调协议"
      },
      {
        "from": "hook",
        "to": "promise",
        "label": "Promise协议"
      },
      {
        "from": "hook",
        "to": "assets",
        "label": "在正确阶段处理",
        "dashed": true
      },
      {
        "from": "assets",
        "to": "done"
      },
      {
        "from": "async",
        "to": "done",
        "label": "callback结果",
        "dashed": true
      },
      {
        "from": "promise",
        "to": "done",
        "label": "结算结果",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/engineering/01-模块与编译原理/07-Plugin机制.md",
      "view/learning/engineering/02-构建工具/09-Webpack编译链.md",
      "view/blogs/webpack/97.详解CopyWebpackPlugin.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://webpack.js.org/api/compiler-hooks/",
      "https://webpack.js.org/api/compilation-hooks/",
      "https://webpack.js.org/api/plugins/"
    ]
  },
  {
    "id": "engineering-task-cache-input-output",
    "title": "任务缓存：完整输入决定可复用结果",
    "description": "缓存命中恢复输出，不能把外部副作用也当作安全重放。",
    "reading": "左侧构造任务依赖与输入集合，源码、锁文件、影响结果的配置和环境都应进入适用的指纹。右侧比较已有缓存：命中后恢复声明的输出，未命中则按依赖顺序执行任务，成功后记录结果。漏掉环境变量可能错误复用旧产物，漏掉输出可能显示命中却没有可运行文件。受影响任务选择与任务结果缓存是两种不同决策；带发布、发消息等外部副作用的任务不能只靠缓存命中策略保证正确性。",
    "notes": [
      "图描述Nx/Turborepo类任务缓存的共同思路，具体默认输入、远程缓存权限与恢复行为须查工具配置。",
      "不能用一次本地命中推断所有机器和环境都安全，缓存也是需要授权与完整性保护的产物。"
    ],
    "nodes": [
      {
        "id": "graph",
        "column": 0,
        "row": 0,
        "label": "确定任务与依赖顺序",
        "detail": "上游输出可能影响下游"
      },
      {
        "id": "cache",
        "column": 1,
        "row": 0,
        "label": "查询相同指纹的结果",
        "detail": "本地或受控远程缓存"
      },
      {
        "id": "inputs",
        "column": 0,
        "row": 1,
        "label": "收集所有影响结果的输入",
        "detail": "源码、锁、配置、环境等"
      },
      {
        "id": "hit",
        "column": 1,
        "row": 1,
        "label": "命中则恢复声明输出",
        "detail": "不是仅打印一句已完成"
      },
      {
        "id": "fingerprint",
        "column": 0,
        "row": 2,
        "label": "计算任务指纹",
        "detail": "漏输入会造成错误命中"
      },
      {
        "id": "run",
        "column": 1,
        "row": 2,
        "label": "未命中执行真实任务",
        "detail": "依赖成功后再执行当前任务"
      },
      {
        "id": "outputs",
        "column": 0,
        "row": 3,
        "label": "声明可恢复的产物",
        "detail": "构建文件与必要报告"
      },
      {
        "id": "save",
        "column": 1,
        "row": 3,
        "label": "成功后保存结果",
        "detail": "副作用任务需要单独策略"
      }
    ],
    "edges": [
      {
        "from": "graph",
        "to": "inputs"
      },
      {
        "from": "inputs",
        "to": "fingerprint"
      },
      {
        "from": "fingerprint",
        "to": "cache"
      },
      {
        "from": "cache",
        "to": "hit",
        "label": "命中"
      },
      {
        "from": "cache",
        "to": "run",
        "label": "未命中"
      },
      {
        "from": "run",
        "to": "save",
        "label": "成功"
      },
      {
        "from": "outputs",
        "to": "hit",
        "label": "恢复范围"
      },
      {
        "from": "outputs",
        "to": "save",
        "label": "声明产物"
      }
    ],
    "docs": [
      "view/learning/engineering/05-Monorepo/48-Nx任务图与缓存.md",
      "view/learning/engineering/05-Monorepo/49-Turborepo任务与缓存.md",
      "view/learning/engineering/06-构建优化/55-构建缓存.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://nx.dev/docs/concepts/how-caching-works",
      "https://turborepo.com/docs/crafting-your-repository/caching"
    ]
  },
  {
    "id": "nextjs-nested-route-feedback",
    "title": "App Router：布局保留与等待错误边界",
    "description": "文件约定形成嵌套树，每个反馈文件有自己的覆盖范围。",
    "reading": "左侧由路由段形成 layout 与 page 树，在适用的客户端导航中，共用布局可以保留状态，变化的子段被替换。右侧是该段内的等待与错误处理：loading为相应子树建立等待反馈，error处理其覆盖子树的未捕获渲染错误，但不能捕获同一段自身 layout 抛出的错误；真正缺失由 notFound 控制流进入适用的缺失界面。pending、业务校验失败和异常是不同状态，不能统一送给错误页。",
    "notes": [
      "ServerAction的预期校验错误通常作为可显示状态返回，不必throw到全局错误边界。",
      "流式响应开始后HTTP头与状态可能已发送，界面缺失反馈不总能等同于独立404响应。"
    ],
    "nodes": [
      {
        "id": "segments",
        "column": 0,
        "row": 0,
        "label": "URL匹配路由段树",
        "detail": "动态参数仍需校验与授权"
      },
      {
        "id": "layout",
        "column": 1,
        "row": 0,
        "label": "共享layout保留范围",
        "detail": "同身份导航可保留交互状态"
      },
      {
        "id": "page",
        "column": 0,
        "row": 1,
        "label": "渲染变化的子段与page",
        "detail": "数据和组件可分段等待"
      },
      {
        "id": "loading",
        "column": 1,
        "row": 1,
        "label": "loading等待边界",
        "detail": "覆盖约定的后代内容"
      },
      {
        "id": "result",
        "column": 0,
        "row": 2,
        "label": "正常结果或控制流",
        "detail": "缺失、等待与失败分别处理"
      },
      {
        "id": "error",
        "column": 1,
        "row": 2,
        "label": "error覆盖子树错误",
        "detail": "不捕获本段自身layout错误"
      },
      {
        "id": "content",
        "column": 0,
        "row": 3,
        "label": "呈现实际内容",
        "detail": "Client局部交互按身份保留"
      },
      {
        "id": "notfound",
        "column": 1,
        "row": 3,
        "label": "notFound缺失反馈",
        "detail": "不要泄露无权访问资源详情"
      }
    ],
    "edges": [
      {
        "from": "segments",
        "to": "layout"
      },
      {
        "from": "layout",
        "to": "page",
        "label": "嵌入后代"
      },
      {
        "from": "page",
        "to": "loading",
        "label": "后代等待时"
      },
      {
        "from": "page",
        "to": "result"
      },
      {
        "from": "result",
        "to": "error",
        "label": "未捕获渲染错误"
      },
      {
        "from": "result",
        "to": "content",
        "label": "成功"
      },
      {
        "from": "result",
        "to": "notfound",
        "label": "缺失控制流"
      }
    ],
    "docs": [
      "view/learning/nextjs/01-入门与路由/03-AppRouter与page.md",
      "view/learning/nextjs/01-入门与路由/04-layout布局.md",
      "view/learning/nextjs/01-入门与路由/05-Link导航.md",
      "view/learning/nextjs/01-入门与路由/06-动态路由.md",
      "view/learning/nextjs/02-反馈与组件边界/07-loading等待.md",
      "view/learning/nextjs/02-反馈与组件边界/08-error错误.md",
      "view/learning/nextjs/02-反馈与组件边界/09-not-found缺失.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://nextjs.org/docs/app/api-reference/file-conventions/loading",
      "https://nextjs.org/docs/app/api-reference/file-conventions/error",
      "https://nextjs.org/docs/app/api-reference/file-conventions/layout"
    ]
  },
  {
    "id": "nextjs-file-repository-serialized-commit",
    "title": "文件仓库：队列、版本检查与原子替换",
    "description": "只约束本仓库实例的单进程写入，不冒充数据库事务。",
    "reading": "左列按队列顺序把一次变更放到前一项后面；读取当前文件、校验owner与revision、变更和序列化预算必须处在同一次串行操作里，不能先在队列外检查后再盲写。右列先写同目录唯一临时文件，再rename替换目标，finally清理残留。本次任务的错误交还调用者，同时恢复队尾的可继续性；否则一次失败会堵死后续写入。跨进程互斥、断电持久性和外部编辑器绕过均不在此教学契约内。",
    "notes": [
      "当前读取实现先readFile再检查8MiB，不是阻止外部巨型文件占用内存的硬上限。",
      "快照复制、主体授权、乐观版本和临时替换各解决不同问题，不能互相替代。"
    ],
    "nodes": [
      {
        "id": "request",
        "column": 0,
        "row": 0,
        "label": "收到一次变更请求",
        "detail": "携带主体、输入和预期revision"
      },
      {
        "id": "temp",
        "column": 1,
        "row": 0,
        "label": "写同目录唯一临时文件",
        "detail": "保留原有效文件直到替换"
      },
      {
        "id": "enqueue",
        "column": 0,
        "row": 1,
        "label": "接到当前队尾之后",
        "detail": "等待前一项完成"
      },
      {
        "id": "rename",
        "column": 1,
        "row": 1,
        "label": "rename替换目标",
        "detail": "依赖实际文件系统语义"
      },
      {
        "id": "check",
        "column": 0,
        "row": 2,
        "label": "队列内读取并校验",
        "detail": "owner、revision与业务不变量"
      },
      {
        "id": "cleanup",
        "column": 1,
        "row": 2,
        "label": "finally清理残留临时文件",
        "detail": "错误也必须走清理出口"
      },
      {
        "id": "serialize",
        "column": 0,
        "row": 3,
        "label": "生成新状态并检查字节预算",
        "detail": "超预算不替换有效旧文件"
      },
      {
        "id": "return",
        "column": 1,
        "row": 3,
        "label": "向调用者成功或拒绝",
        "detail": "队尾恢复以便后续任务继续"
      }
    ],
    "edges": [
      {
        "from": "request",
        "to": "enqueue"
      },
      {
        "from": "enqueue",
        "to": "check"
      },
      {
        "from": "check",
        "to": "serialize",
        "label": "校验通过"
      },
      {
        "from": "serialize",
        "to": "temp",
        "label": "预算通过"
      },
      {
        "from": "temp",
        "to": "rename"
      },
      {
        "from": "rename",
        "to": "cleanup"
      },
      {
        "from": "cleanup",
        "to": "return"
      },
      {
        "from": "return",
        "to": "enqueue",
        "label": "后续任务",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/nextjs/06-知识笔记项目/31-项目需求.md",
      "view/learning/nextjs/06-知识笔记项目/32-文件仓库.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://nodejs.org/docs/latest-v24.x/api/fs.html"
    ]
  },
  {
    "id": "vue-injection-component-tree",
    "title": "Vue注入：沿组件树找最近提供者",
    "description": "依赖范围属于组件关系，不随Teleport改变DOM容器而改变。",
    "reading": "左列在组件祖先链上按同一个键寻找最近提供者，内层 provide 会遮蔽外层同键服务；找不到时才按接口决定默认值或明确失败。右列对比 DOM 放置：Teleport 改变渲染节点的位置，却不把组件改挂到另一个提供者下。provide普通值不会自动变成响应式，提供ref或reactive才保留对应追踪关系；所有权可通过readonly读值和动作接口表达，不能把注入当作保密与授权边界。",
    "notes": [
      "共享Symbol键应来自同一模块实例，描述文字相同的两个Symbol仍不是同一键。",
      "插槽内容的作用域、组件父子关系和真实DOM嵌套是不同关系，排错时分别确认。"
    ],
    "nodes": [
      {
        "id": "consumer",
        "column": 0,
        "row": 0,
        "label": "组件按键inject",
        "detail": "使用与提供者相同的键身份"
      },
      {
        "id": "dom",
        "column": 1,
        "row": 0,
        "label": "真实DOM位于容器A",
        "detail": "DOM嵌套不是依赖查找链"
      },
      {
        "id": "nearest",
        "column": 0,
        "row": 1,
        "label": "检查最近组件祖先提供值",
        "detail": "内层同键提供者优先"
      },
      {
        "id": "teleport",
        "column": 1,
        "row": 1,
        "label": "Teleport把DOM放到容器B",
        "detail": "逻辑组件父子关系保持"
      },
      {
        "id": "outer",
        "column": 0,
        "row": 2,
        "label": "没有则继续向外查找",
        "detail": "可到应用级提供范围"
      },
      {
        "id": "value",
        "column": 1,
        "row": 2,
        "label": "取得服务与读值动作",
        "detail": "响应性取决于被提供的值"
      },
      {
        "id": "missing",
        "column": 0,
        "row": 3,
        "label": "仍缺失则默认或报错",
        "detail": "关键服务不静默伪造成功"
      },
      {
        "id": "owner",
        "column": 1,
        "row": 3,
        "label": "提供者拥有修改与清理",
        "detail": "消费者按契约调用动作"
      }
    ],
    "edges": [
      {
        "from": "consumer",
        "to": "nearest"
      },
      {
        "from": "nearest",
        "to": "outer",
        "label": "本层没有同键值"
      },
      {
        "from": "outer",
        "to": "missing",
        "label": "全链未找到"
      },
      {
        "from": "nearest",
        "to": "value",
        "label": "最近匹配值"
      },
      {
        "from": "dom",
        "to": "teleport"
      },
      {
        "from": "teleport",
        "to": "value",
        "label": "注入范围不随DOM移动",
        "dashed": true
      },
      {
        "from": "value",
        "to": "owner",
        "label": "所有权约定"
      }
    ],
    "docs": [
      "view/learning/vue/02-响应式与组件/26-ProvideInject.md",
      "view/learning/vue/03-生态与工程/31-Teleport.md",
      "view/vue-problem/Vue用法.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://vuejs.org/guide/components/provide-inject.html",
      "https://vuejs.org/guide/built-ins/teleport.html"
    ]
  },
  {
    "id": "vue-pinia-instance-ownership",
    "title": "Pinia：共享状态属于哪一个实例",
    "description": "组件、守卫与SSR请求必须明确使用同一份或各自隔离的Pinia。",
    "reading": "左侧在应用或请求开始时创建 Pinia，组件和组件外的守卫显式进入相应实例，才能访问预期的一组 store。右侧每个 store 以 state 为源、getter派生、action编排变化；storeToRefs保留状态连接，不能用普通解构制造静态副本。SSR的不同请求应使用不同实例，模块单例跨用户共享会泄漏状态。异步action也没有自动事务，结果提交前仍要确认任务身份、主体和版本。",
    "notes": [
      "退出登录需清理用户范围store、缓存和动态路由，持久化插件本身不提供安全会话。",
      "state可直接变更不等于所有业务都应到处写；公共动作有助于维护业务不变量。"
    ],
    "nodes": [
      {
        "id": "app",
        "column": 0,
        "row": 0,
        "label": "应用或SSR请求开始",
        "detail": "确定本次状态所有者范围"
      },
      {
        "id": "state",
        "column": 1,
        "row": 0,
        "label": "当前store的源状态",
        "detail": "用户数据与偏好按生命周期拆分"
      },
      {
        "id": "pinia",
        "column": 0,
        "row": 1,
        "label": "创建或传入对应Pinia",
        "detail": "不同SSR请求必须隔离实例"
      },
      {
        "id": "getter",
        "column": 1,
        "row": 1,
        "label": "getter按源状态派生",
        "detail": "避免重复保存可计算结果"
      },
      {
        "id": "consumer",
        "column": 0,
        "row": 2,
        "label": "组件与守卫使用该实例",
        "detail": "组件外调用避免偶然active实例"
      },
      {
        "id": "action",
        "column": 1,
        "row": 2,
        "label": "action编排业务变化",
        "detail": "异步结果要核验当前任务"
      },
      {
        "id": "leave",
        "column": 0,
        "row": 3,
        "label": "退出、请求结束或测试结束",
        "detail": "不复用另一个主体的用户状态"
      },
      {
        "id": "cleanup",
        "column": 1,
        "row": 3,
        "label": "清理订阅与用户范围缓存",
        "detail": "恢复存储前校验主体和版本"
      }
    ],
    "edges": [
      {
        "from": "app",
        "to": "pinia"
      },
      {
        "from": "pinia",
        "to": "consumer"
      },
      {
        "from": "consumer",
        "to": "state",
        "label": "读取连接"
      },
      {
        "from": "state",
        "to": "getter"
      },
      {
        "from": "consumer",
        "to": "action",
        "label": "报告意图"
      },
      {
        "from": "action",
        "to": "state",
        "label": "提交已验证变更",
        "dashed": true
      },
      {
        "from": "consumer",
        "to": "leave",
        "label": "所有者结束"
      },
      {
        "from": "leave",
        "to": "cleanup"
      }
    ],
    "docs": [
      "view/learning/vue/03-生态与工程/29-Pinia状态管理.md",
      "view/learning/vue/05-高级与架构/54-SSR.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://pinia.vuejs.org/core-concepts/",
      "https://pinia.vuejs.org/ssr/"
    ]
  },
  {
    "id": "vue-async-component-suspense-boundary",
    "title": "Vue异步依赖：加载包装器与Suspense",
    "description": "异步组件加载、async setup等待与错误处理各有自己的边界。",
    "reading": "左列通过 defineAsyncComponent 的加载器在需要渲染时请求组件模块，其等待、超时和错误展示按该包装器及外层配置处理。右列的 Suspense 追踪所属子树支持的异步依赖，在等待期间呈现适用的fallback，依赖就绪后再切换实际内容。Suspense不是捕获任意Promise或任意网络请求的通用机制；普通挂载后请求不会因为外包一个边界就自动接入。它的公共状态和组合行为仍需按Vue版本核验，不提供自动权限、去重或取消。",
    "notes": [
      "异步组件与动态import的模块缓存不等于业务数据始终新鲜。",
      "失败需要错误捕获或组件错误策略；Suspense等待反馈不能替代错误处理。"
    ],
    "nodes": [
      {
        "id": "render",
        "column": 0,
        "row": 0,
        "label": "渲染到异步组件包装器",
        "detail": "按需要调用loader"
      },
      {
        "id": "boundary",
        "column": 1,
        "row": 0,
        "label": "进入Suspense边界",
        "detail": "收集支持的异步子树依赖"
      },
      {
        "id": "module",
        "column": 0,
        "row": 1,
        "label": "loader请求组件模块",
        "detail": "成功后交付组件定义"
      },
      {
        "id": "setup",
        "column": 1,
        "row": 1,
        "label": "子树含async setup等依赖",
        "detail": "等待已登记的依赖完成"
      },
      {
        "id": "feedback",
        "column": 0,
        "row": 2,
        "label": "组件加载反馈与错误策略",
        "detail": "外层Suspense可影响等待控制"
      },
      {
        "id": "fallback",
        "column": 1,
        "row": 2,
        "label": "适用时显示fallback",
        "detail": "不是任意Promise都可登记"
      },
      {
        "id": "resolve",
        "column": 0,
        "row": 3,
        "label": "模块或依赖准备完成",
        "detail": "重试与缓存遵循具体策略"
      },
      {
        "id": "content",
        "column": 1,
        "row": 3,
        "label": "显示已就绪的内容",
        "detail": "挂载与清理按组件生命周期"
      }
    ],
    "edges": [
      {
        "from": "render",
        "to": "module"
      },
      {
        "from": "module",
        "to": "feedback",
        "label": "等待或失败"
      },
      {
        "from": "module",
        "to": "resolve",
        "label": "成功"
      },
      {
        "from": "boundary",
        "to": "setup"
      },
      {
        "from": "setup",
        "to": "fallback",
        "label": "仍有待完成依赖"
      },
      {
        "from": "setup",
        "to": "resolve",
        "label": "依赖就绪"
      },
      {
        "from": "resolve",
        "to": "content"
      }
    ],
    "docs": [
      "view/learning/vue/03-生态与工程/30-异步组件.md",
      "view/learning/vue/03-生态与工程/33-Suspense.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://vuejs.org/guide/components/async.html",
      "https://vuejs.org/guide/built-ins/suspense.html"
    ]
  },
  {
    "id": "arkui-v1-state-sync-direction",
    "title": "ArkUI V1：单向副本与双向同步",
    "description": "旧笔记中的@State、@Prop和@Link需要分别判断修改传播方向。",
    "reading": "两列比较同一个父级源状态的两种连接。@Prop 接收父级同步并允许子组件本地修改，但本地修改不自动回传，下一次源更新还可能覆盖本地变化；@Link与对应父级状态建立双向同步，一方修改会传播到另一方。图只解释本页V1装饰器模型，不能把Vue的Props或V2的@Param/@Event规则直接套进来。嵌套对象的观察深度与支持类型仍取决于装饰器和API版本，状态同步也不是权限校验。",
    "notes": [
      "双向绑定应由业务有意选择，多个任意写入入口会增加不变量维护难度。",
      "页面显示隐藏与组件销毁不同，异步结果提交前还应确认页面和任务仍有效。"
    ],
    "nodes": [
      {
        "id": "parent",
        "column": 0,
        "row": 0,
        "label": "父级@State源状态",
        "detail": "父级保存本份状态所有权"
      },
      {
        "id": "linkSource",
        "column": 1,
        "row": 0,
        "label": "父级对应状态",
        "detail": "作为@Link的初始化源"
      },
      {
        "id": "prop",
        "column": 0,
        "row": 1,
        "label": "子组件@Prop",
        "detail": "父级变化向下同步"
      },
      {
        "id": "link",
        "column": 1,
        "row": 1,
        "label": "子组件@Link",
        "detail": "与父级建立双向同步"
      },
      {
        "id": "local",
        "column": 0,
        "row": 2,
        "label": "子组件修改Prop本地值",
        "detail": "不会自动同步回父级"
      },
      {
        "id": "change",
        "column": 1,
        "row": 2,
        "label": "任一方修改Link关系值",
        "detail": "另一方按规则同步更新"
      },
      {
        "id": "overwrite",
        "column": 0,
        "row": 3,
        "label": "下次父级更新可覆盖本地",
        "detail": "本地草稿与源更新要有策略"
      },
      {
        "id": "boundary",
        "column": 1,
        "row": 3,
        "label": "核对类型与观察范围",
        "detail": "不把V1装饰器当V2或Vue规则"
      }
    ],
    "edges": [
      {
        "from": "parent",
        "to": "prop",
        "label": "向下同步"
      },
      {
        "from": "prop",
        "to": "local"
      },
      {
        "from": "parent",
        "to": "overwrite",
        "label": "之后源更新",
        "dashed": true
      },
      {
        "from": "local",
        "to": "overwrite"
      },
      {
        "from": "linkSource",
        "to": "link",
        "label": "向下同步"
      },
      {
        "from": "link",
        "to": "linkSource",
        "label": "向上同步",
        "dashed": true
      },
      {
        "from": "link",
        "to": "change"
      },
      {
        "from": "change",
        "to": "boundary"
      }
    ],
    "docs": [
      "view/goldenHouse/1.HarmonyOS-NEXT.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://github.com/openharmony/docs/blob/master/zh-cn/application-dev/ui/state-management/arkts-prop.md",
      "https://github.com/openharmony/docs/blob/master/zh-cn/application-dev/ui/state-management/arkts-link.md"
    ]
  },
  {
    "id": "harmony-taskpool-host-result",
    "title": "TaskPool：宿主提交，工作线程计算",
    "description": "等待execute的Promise不会把UI组件实例搬到工作线程。",
    "reading": "左列是宿主线程创建Task、提交execute并继续响应事件；右列由系统调度工作线程执行@Concurrent函数。参数与返回值必须满足相应跨线程传递规则，不能捕获并任意操作UI状态或只允许主线程使用的模块。执行成功后宿主等待的结果继续，失败进入受控错误出口，随后由仍有效的页面更新UI。线程池复用与扩缩容由系统管理，不保证每个Task新建一个线程，也不保证搬入线程池就一定更快。",
    "notes": [
      "ArrayBuffer等数据存在转移与拷贝差异，使用前核对目标API版本，源数据可能失效。",
      "任务返回、页面退出与取消是不同事件；迟到结果必须核验页面和任务身份。"
    ],
    "nodes": [
      {
        "id": "host",
        "column": 0,
        "row": 0,
        "label": "宿主收到用户操作",
        "detail": "保留当前页面与任务身份"
      },
      {
        "id": "queue",
        "column": 1,
        "row": 0,
        "label": "系统TaskPool队列",
        "detail": "工作线程由系统复用与管理"
      },
      {
        "id": "task",
        "column": 0,
        "row": 1,
        "label": "创建Task并execute",
        "detail": "提供可传递参数"
      },
      {
        "id": "worker",
        "column": 1,
        "row": 1,
        "label": "工作线程执行@Concurrent",
        "detail": "不任意访问UI或主线程模块"
      },
      {
        "id": "wait",
        "column": 0,
        "row": 2,
        "label": "await结果让出当前执行",
        "detail": "UI线程仍可处理其他事件"
      },
      {
        "id": "result",
        "column": 1,
        "row": 2,
        "label": "结果或错误传回宿主",
        "detail": "遵守跨线程数据边界"
      },
      {
        "id": "check",
        "column": 0,
        "row": 3,
        "label": "核验页面与任务仍有效",
        "detail": "迟到结果不能覆盖新状态"
      },
      {
        "id": "update",
        "column": 1,
        "row": 3,
        "label": "宿主更新UI状态或报错",
        "detail": "并行收益需要实际量测"
      }
    ],
    "edges": [
      {
        "from": "host",
        "to": "task"
      },
      {
        "from": "task",
        "to": "queue",
        "label": "提交任务"
      },
      {
        "from": "queue",
        "to": "worker",
        "label": "调度执行"
      },
      {
        "from": "task",
        "to": "wait",
        "label": "等待结果"
      },
      {
        "from": "worker",
        "to": "result"
      },
      {
        "from": "result",
        "to": "check",
        "label": "恢复宿主处理"
      },
      {
        "from": "check",
        "to": "update",
        "label": "本次结果仍有效"
      }
    ],
    "docs": [
      "view/goldenHouse/1.HarmonyOS-NEXT.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://github.com/openharmony/docs/blob/master/zh-cn/application-dev/arkts-utils/taskpool-introduction.md",
      "https://github.com/openharmony/docs/blob/master/zh-cn/application-dev/arkts-utils/taskpool-communicates-with-mainthread.md"
    ]
  },
  {
    "id": "vue-workflow-validate-execute",
    "title": "工作流：先验证图，再执行受控分支",
    "description": "编辑中的图可以暂时无效，执行入口必须重新检查当前完整快照。",
    "reading": "左列是结构验证：检查节点身份、边端点与出线规则，再用遍历中的 visiting 与已完成 visited 集合识别环，并确认所有节点可达。通过后右列才从唯一开始节点推进；decision只读取明确布尔量选择yes/no，终点表示教学模拟完成，超步数或缺分支则失败。删除节点要同步删除相关边，不能只让画布看起来消失。这个引擎没有真实审批身份、持久检查点或副作用事务，不能把布尔开关当成组织批准。",
    "notes": [
      "visiting表示本条DFS活动路径；遇到visited不等于发现环。",
      "按钮disabled只是反馈，runWorkflow仍必须验证结构与规模，拒绝直接执行任意字符串条件。"
    ],
    "nodes": [
      {
        "id": "snapshot",
        "column": 0,
        "row": 0,
        "label": "取得当前nodes与edges快照",
        "detail": "删除节点同时处理相关连线"
      },
      {
        "id": "start",
        "column": 1,
        "row": 0,
        "label": "从唯一start开始执行",
        "detail": "只接收已验证的有限图"
      },
      {
        "id": "shape",
        "column": 0,
        "row": 1,
        "label": "检查身份、端点与分支规则",
        "detail": "限制节点与边的规模"
      },
      {
        "id": "current",
        "column": 1,
        "row": 1,
        "label": "记录当前节点与步数",
        "detail": "每步读取受控节点与连线"
      },
      {
        "id": "dfs",
        "column": 0,
        "row": 2,
        "label": "DFS区分活动与完成集合",
        "detail": "再遇活动路径节点才是环"
      },
      {
        "id": "decision",
        "column": 1,
        "row": 2,
        "label": "decision读取approved布尔",
        "detail": "显式选择yes或no目标"
      },
      {
        "id": "valid",
        "column": 0,
        "row": 3,
        "label": "确认无环且全部可达",
        "detail": "结构合法仍不证明业务正确"
      },
      {
        "id": "end",
        "column": 1,
        "row": 3,
        "label": "到达end返回执行路径",
        "detail": "显示文字与图形中的同一路径"
      },
      {
        "id": "invalid",
        "column": 0,
        "row": 4,
        "label": "结构错误则禁止执行",
        "detail": "返回可定位的验证错误"
      },
      {
        "id": "budget",
        "column": 1,
        "row": 4,
        "label": "缺目标或步数超限失败",
        "detail": "不靠无限循环寻找终点"
      }
    ],
    "edges": [
      {
        "from": "snapshot",
        "to": "shape"
      },
      {
        "from": "shape",
        "to": "dfs",
        "label": "基础规则通过"
      },
      {
        "from": "dfs",
        "to": "valid",
        "label": "遍历通过"
      },
      {
        "from": "shape",
        "to": "invalid",
        "label": "字段或出线非法"
      },
      {
        "from": "dfs",
        "to": "invalid",
        "label": "环或不可达",
        "dashed": true
      },
      {
        "from": "valid",
        "to": "start",
        "label": "验证成功"
      },
      {
        "from": "start",
        "to": "current"
      },
      {
        "from": "current",
        "to": "decision",
        "label": "分支节点"
      },
      {
        "from": "decision",
        "to": "current",
        "label": "选择后推进",
        "dashed": true
      },
      {
        "from": "current",
        "to": "end",
        "label": "结束节点",
        "dashed": true
      },
      {
        "from": "current",
        "to": "budget",
        "label": "不能合法推进",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/vue/06-项目实战/64-工作流编辑项目.md"
    ],
    "verifiedOn": "2026-12-07",
    "sources": [
      "https://vuejs.org/guide/essentials/computed.html"
    ]
  }
]

