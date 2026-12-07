export const es6ExpandedDiagrams = [
  {
    "id": "es6-binding-initialization",
    "title": "词法绑定：环境建立与初始化",
    "description": "名字已经遮蔽外层，不代表其值已经可读。",
    "reading": "左侧按进入作用域、建立绑定和执行初始化推进；右侧区分初始化前读取与完成后读取。箭头表示执行时刻，不能将声明前的名字当成不存在而去读外层。循环每轮绑定与对象共享又是另一层，const只约束重新赋值。",
    "notes": [
      "TDZ按执行顺序判断，不只是声明在文件中的行号。",
      "模块顶层绑定不等于globalThis同名属性。"
    ],
    "nodes": [
      {
        "id": "n0",
        "label": "进入词法作用域",
        "detail": "先建立当前作用域关系",
        "column": 0,
        "row": 0
      },
      {
        "id": "n1",
        "label": "创建未初始化绑定",
        "detail": "同名绑定已遮蔽外层",
        "column": 0,
        "row": 1
      },
      {
        "id": "n2",
        "label": "初始化前读取",
        "detail": "仍在暂时性死区",
        "column": 1,
        "row": 1
      },
      {
        "id": "n3",
        "label": "执行声明右侧",
        "detail": "先求表达式再存入值",
        "column": 0,
        "row": 2
      },
      {
        "id": "n4",
        "label": "绑定完成初始化",
        "detail": "之后可按声明规则读取",
        "column": 0,
        "row": 3
      },
      {
        "id": "n5",
        "label": "读取当前绑定",
        "detail": "const仍不冻结内部对象",
        "column": 1,
        "row": 3
      }
    ],
    "edges": [
      {
        "from": "n0",
        "to": "n1"
      },
      {
        "from": "n1",
        "to": "n2",
        "label": "提前读取"
      },
      {
        "from": "n1",
        "to": "n3"
      },
      {
        "from": "n3",
        "to": "n4"
      },
      {
        "from": "n4",
        "to": "n5"
      }
    ],
    "docs": [
      "view/learning/es6/01-标准与绑定/02-let与块级作用域.md",
      "view/learning/es6/01-标准与绑定/03-const绑定与可变对象.md",
      "view/learning/es6/01-标准与绑定/04-暂时性死区.md",
      "view/learning/es6/12-解构装饰器与知识核验/102-顶层对象与globalThis.md"
    ]
  },
  {
    "id": "es6-destructure-read-default",
    "title": "对象解构：按键读取与局部默认",
    "description": "重命名创建局部绑定，默认表达式只在undefined时执行。",
    "reading": "先读取模式指定的源键，结果为undefined才走默认分支，否则保留零、false或null。最后赋给局部目标名，不改写源对象的键名；嵌套模式在下一层再次进行同样判断。图中的读取可能触发getter，结构校验仍需在外部输入边界完成。",
    "notes": [
      "重命名不等于复制，也不把对象字段直接变可信。",
      "参数默认和字段默认属于不同层，显式null不自动用空对象。"
    ],
    "nodes": [
      {
        "id": "n0",
        "label": "输入对象与模式",
        "detail": "先确认允许的结构",
        "column": 0,
        "row": 0
      },
      {
        "id": "n1",
        "label": "读取源属性键",
        "detail": "getter可能执行或抛错",
        "column": 0,
        "row": 1
      },
      {
        "id": "n2",
        "label": "结果为undefined",
        "detail": "满足默认值触发条件",
        "column": 0,
        "row": 2
      },
      {
        "id": "n3",
        "label": "结果为其他值",
        "detail": "零、false与null均保留",
        "column": 1,
        "row": 2
      },
      {
        "id": "n4",
        "label": "求值默认表达式",
        "detail": "只在此路径执行",
        "column": 0,
        "row": 3
      },
      {
        "id": "n5",
        "label": "赋给局部目标名",
        "detail": "源键和局部名可以不同",
        "column": 1,
        "row": 3
      }
    ],
    "edges": [
      {
        "from": "n0",
        "to": "n1"
      },
      {
        "from": "n1",
        "to": "n2",
        "label": "缺省分支"
      },
      {
        "from": "n1",
        "to": "n3",
        "label": "保留分支"
      },
      {
        "from": "n2",
        "to": "n4"
      },
      {
        "from": "n4",
        "to": "n5"
      },
      {
        "from": "n3",
        "to": "n5"
      }
    ],
    "docs": [
      "view/learning/es6/01-标准与绑定/05-解构赋值.md",
      "view/learning/es6/12-解构装饰器与知识核验/103-对象解构重命名与默认值.md",
      "view/learning/es6/12-解构装饰器与知识核验/104-嵌套与参数解构.md"
    ]
  },
  {
    "id": "es6-pattern-iterator-close",
    "title": "数组解构：推进、跳项与关闭",
    "description": "解构消费迭代器，空位也推进，剩余模式会继续收集。",
    "reading": "从可迭代入口取得游标，每个位置推进一次；跳项只是不建立绑定，并不跳过next工作。满足有限模式后，按协议请求提前关闭，来源finally因此可能执行。rest则继续收集到结束，所以无限来源不能直接用它全量物化。",
    "notes": [
      "取得两项不证明来源恰好只有两项。",
      "关闭协议不回滚已经发生的读取或外部副作用。"
    ],
    "nodes": [
      {
        "id": "n0",
        "label": "取得迭代入口",
        "detail": "类数组不自动可迭代",
        "column": 0,
        "row": 0
      },
      {
        "id": "n1",
        "label": "创建或取得游标",
        "detail": "每个消费器拥有进度",
        "column": 0,
        "row": 1
      },
      {
        "id": "n2",
        "label": "推进next",
        "detail": "空位同样消耗一项",
        "column": 0,
        "row": 2
      },
      {
        "id": "n3",
        "label": "绑定或采用默认",
        "detail": "根据结果值创建局部名",
        "column": 1,
        "row": 2
      },
      {
        "id": "n4",
        "label": "有限模式已满足",
        "detail": "不继续收集所有结果",
        "column": 0,
        "row": 3
      },
      {
        "id": "n5",
        "label": "请求return关闭",
        "detail": "执行已进入的清理作用域",
        "column": 1,
        "row": 3
      },
      {
        "id": "n6",
        "label": "rest继续收集",
        "detail": "直到来源完成并受预算约束",
        "column": 0,
        "row": 4
      }
    ],
    "edges": [
      {
        "from": "n0",
        "to": "n1"
      },
      {
        "from": "n1",
        "to": "n2"
      },
      {
        "from": "n2",
        "to": "n3"
      },
      {
        "from": "n2",
        "to": "n4"
      },
      {
        "from": "n4",
        "to": "n5"
      },
      {
        "from": "n3",
        "to": "n6",
        "label": "若为rest"
      }
    ],
    "docs": [
      "view/learning/es6/04-迭代与模块/19-迭代器协议.md",
      "view/learning/es6/04-迭代与模块/20-forof与forin.md",
      "view/learning/es6/12-解构装饰器与知识核验/105-数组解构与Iterator消费.md",
      "view/learning/es6/08-数值与数组进阶/56-Array-from与物化预算.md"
    ]
  },
  {
    "id": "es6-tagged-template-fragments",
    "title": "标签模板：静态片段与动态值",
    "description": "raw片段、转义后的片段和插值结果是不同输入。",
    "reading": "模板求值先准备静态片段视图，再执行插值表达式；标签收到片段数组和各个原始插值值，决定返回文本还是其他结构。String.raw只是按原始片段拼接，并不阻止插值求值。有限模板编译器可缓存静态结构，但每次输出仍要按目标上下文编码。",
    "notes": [
      "raw不是原始文件字节，也不是SQL或HTML安全保证。",
      "模板结构和动态数据的信任来源要分别定义。"
    ],
    "nodes": [
      {
        "id": "n0",
        "label": "模板语法位置",
        "detail": "静态结构与插值位置分开",
        "column": 0,
        "row": 0
      },
      {
        "id": "n1",
        "label": "cooked片段",
        "detail": "处理相应转义后的值",
        "column": 0,
        "row": 1
      },
      {
        "id": "n2",
        "label": "raw片段",
        "detail": "保留片段的原始转义形式",
        "column": 1,
        "row": 1
      },
      {
        "id": "n3",
        "label": "插值表达式求值",
        "detail": "可能执行函数或抛错",
        "column": 0,
        "row": 2
      },
      {
        "id": "n4",
        "label": "调用标签函数",
        "detail": "分别取得片段与原始值",
        "column": 1,
        "row": 2
      },
      {
        "id": "n5",
        "label": "输出受控结果",
        "detail": "文本需按上下文编码",
        "column": 1,
        "row": 3
      }
    ],
    "edges": [
      {
        "from": "n0",
        "to": "n1"
      },
      {
        "from": "n0",
        "to": "n2"
      },
      {
        "from": "n1",
        "to": "n3"
      },
      {
        "from": "n2",
        "to": "n4"
      },
      {
        "from": "n3",
        "to": "n4"
      },
      {
        "from": "n4",
        "to": "n5"
      }
    ],
    "docs": [
      "view/learning/es6/02-表达式与函数/06-模板字符串.md",
      "view/learning/es6/07-字符串与正则进阶/39-String-raw与标签模板.md",
      "view/learning/es6/11-规格提案与编程实践/101-模板编译与安全输出.md"
    ]
  },
  {
    "id": "es6-text-units-and-boundaries",
    "title": "文本处理：码元、码点与字素",
    "description": "不同String操作使用的长度单位不能互相替代。",
    "reading": "文本编码为UTF-16码元序列，索引和许多查找、填充方法按码元工作；字符串迭代可将合法代理对按码点产出，但多个码点仍可能组成一个显示字素。箭头是不同解释层，不表示任意截断都可逆；网络字节预算还需按实际编码另算。",
    "notes": [
      "pad的目标长度可能截断代理对，trim也不删除所有不可见字符。",
      "查找命中不等于URL合法、文件类型正确或用户有权限。"
    ],
    "nodes": [
      {
        "id": "n0",
        "label": "字符串输入",
        "detail": "先声明协议和长度单位",
        "column": 0,
        "row": 0
      },
      {
        "id": "n1",
        "label": "UTF16码元序列",
        "detail": "索引与length按码元",
        "column": 0,
        "row": 1
      },
      {
        "id": "n2",
        "label": "码元位置操作",
        "detail": "查找、填充、切片各有规则",
        "column": 1,
        "row": 1
      },
      {
        "id": "n3",
        "label": "按迭代器读码点",
        "detail": "合法代理对可组成一项",
        "column": 0,
        "row": 2
      },
      {
        "id": "n4",
        "label": "按字素理解显示",
        "detail": "可能跨越多个码点",
        "column": 0,
        "row": 3
      },
      {
        "id": "n5",
        "label": "按编码计算字节",
        "detail": "HTTP和文件预算另计",
        "column": 1,
        "row": 3
      }
    ],
    "edges": [
      {
        "from": "n0",
        "to": "n1"
      },
      {
        "from": "n1",
        "to": "n2"
      },
      {
        "from": "n1",
        "to": "n3"
      },
      {
        "from": "n3",
        "to": "n4"
      },
      {
        "from": "n4",
        "to": "n5"
      }
    ],
    "docs": [
      "view/learning/es6/05-内建能力/25-Unicode与字符串.md",
      "view/learning/es6/07-字符串与正则进阶/33-字符串查找与位置.md",
      "view/learning/es6/07-字符串与正则进阶/34-repeat重复与预算.md",
      "view/learning/es6/07-字符串与正则进阶/35-padStart与padEnd.md",
      "view/learning/es6/07-字符串与正则进阶/36-trimStart与trimEnd.md"
    ]
  },
  {
    "id": "es6-regexp-position-and-context",
    "title": "正则：起点、上下文与字符范围",
    "description": "y、m、s和u分别控制不同维度的匹配规则。",
    "reading": "一次匹配先确定起点，再检查断言与主体字符规则；y要求从lastIndex处开始，前后行断言不把上下文计入普通匹配，m改变锚点而s改变点的范围。u涉及Unicode规则，仍不把lastIndex变成字素编号。不同条件要单独预测，避免无意叠加标志。",
    "notes": [
      "零宽断言仍可能消耗计算，不能免除回溯和输入预算。",
      "命名捕获保留字段名，不证明日期或业务范围有效。"
    ],
    "nodes": [
      {
        "id": "n0",
        "label": "输入文本与模式",
        "detail": "明确标志和游标归属",
        "column": 0,
        "row": 0
      },
      {
        "id": "n1",
        "label": "确定匹配起点",
        "detail": "y不能任意跳过前面内容",
        "column": 0,
        "row": 1
      },
      {
        "id": "n2",
        "label": "检查上下文断言",
        "detail": "锚点和后行不消耗普通值",
        "column": 0,
        "row": 2
      },
      {
        "id": "n3",
        "label": "按字符规则匹配",
        "detail": "s与u影响相应字符处理",
        "column": 1,
        "row": 2
      },
      {
        "id": "n4",
        "label": "提取捕获与位置",
        "detail": "命名字段仍需语义验证",
        "column": 1,
        "row": 3
      },
      {
        "id": "n5",
        "label": "更新或结束扫描",
        "detail": "注意失败游标和空匹配进展",
        "column": 0,
        "row": 3
      }
    ],
    "edges": [
      {
        "from": "n0",
        "to": "n1"
      },
      {
        "from": "n1",
        "to": "n2"
      },
      {
        "from": "n2",
        "to": "n3"
      },
      {
        "from": "n3",
        "to": "n4"
      },
      {
        "from": "n4",
        "to": "n5"
      }
    ],
    "docs": [
      "view/learning/es6/05-内建能力/26-正则uy.md",
      "view/learning/es6/07-字符串与正则进阶/40-Unicode属性与字符类.md",
      "view/learning/es6/07-字符串与正则进阶/41-命名捕获与反向引用.md",
      "view/learning/es6/07-字符串与正则进阶/42-后行断言.md",
      "view/learning/es6/07-字符串与正则进阶/43-dotAll与多行锚点.md"
    ]
  },
  {
    "id": "es6-regexp-symbol-delegation",
    "title": "字符串匹配：Symbol委派与结果游标",
    "description": "字符串方法可以调用对象提供的协议，不只是转换参数文本。",
    "reading": "先查相应Symbol入口，存在可调用方法时以对象为接收者委派；原生正则按其规则产生匹配，而自定义对象可以返回自己的结果。matchAll的返回游标继续按需推进，物化时才收集全部。属性读取和协议调用都可能执行外部代码，不能把未知对象当无副作用数据。",
    "notes": [
      "matchAll正则需g，起始lastIndex也要明确。",
      "一次性游标消费后不会自动重放，展开仍要预算。"
    ],
    "nodes": [
      {
        "id": "n0",
        "label": "字符串操作入口",
        "detail": "match或split等请求",
        "column": 0,
        "row": 0
      },
      {
        "id": "n1",
        "label": "读取Symbol方法",
        "detail": "getter也可能执行代码",
        "column": 0,
        "row": 1
      },
      {
        "id": "n2",
        "label": "调用对象协议",
        "detail": "保持接收者与参数",
        "column": 0,
        "row": 2
      },
      {
        "id": "n3",
        "label": "自定义结果",
        "detail": "类型由受控协议约定",
        "column": 1,
        "row": 2
      },
      {
        "id": "n4",
        "label": "原生匹配游标",
        "detail": "matchAll按规则推进",
        "column": 0,
        "row": 3
      },
      {
        "id": "n5",
        "label": "按需或全量消费",
        "detail": "结果规模与来源寿命需管理",
        "column": 1,
        "row": 3
      }
    ],
    "edges": [
      {
        "from": "n0",
        "to": "n1"
      },
      {
        "from": "n1",
        "to": "n2"
      },
      {
        "from": "n2",
        "to": "n3",
        "label": "自定义"
      },
      {
        "from": "n2",
        "to": "n4",
        "label": "匹配协议"
      },
      {
        "from": "n4",
        "to": "n5"
      }
    ],
    "docs": [
      "view/learning/es6/07-字符串与正则进阶/37-replaceAll与替换协议.md",
      "view/learning/es6/07-字符串与正则进阶/38-matchAll与惰性结果.md",
      "view/learning/es6/07-字符串与正则进阶/44-正则的Symbol协议.md"
    ]
  },
  {
    "id": "es6-number-input-calculation",
    "title": "数值：格式、表示与计算后再检查",
    "description": "输入安全不代表乘积或汇总也安全。",
    "reading": "文本先按协议验证，再选择Number或BigInt等表示；Number需要区分有限性、整数性和安全范围，近似计算另设容差。运算后重新检查，因为安全的两个输入相乘也可能超界。输出格式化与线上字符串契约是最后一层，不能修复已经丢失的原始精度。",
    "notes": [
      "EPSILON描述一附近间距，不是所有数量级通用误差。",
      "BigInt也不表示小数；ID是否保留前导零属于协议。"
    ],
    "nodes": [
      {
        "id": "n0",
        "label": "原始文本与单位",
        "detail": "先限制格式和长度",
        "column": 0,
        "row": 0
      },
      {
        "id": "n1",
        "label": "选择数值表示",
        "detail": "Number或大整数字符串",
        "column": 0,
        "row": 1
      },
      {
        "id": "n2",
        "label": "验证属性与范围",
        "detail": "有限、整数和业务边界",
        "column": 0,
        "row": 2
      },
      {
        "id": "n3",
        "label": "执行受控运算",
        "detail": "计算顺序与误差需明确",
        "column": 0,
        "row": 3
      },
      {
        "id": "n4",
        "label": "再检查结果",
        "detail": "乘积与累计可超界",
        "column": 0,
        "row": 4
      },
      {
        "id": "n5",
        "label": "格式化与传输",
        "detail": "不让JSON或转换丢精度",
        "column": 1,
        "row": 4
      }
    ],
    "edges": [
      {
        "from": "n0",
        "to": "n1"
      },
      {
        "from": "n1",
        "to": "n2"
      },
      {
        "from": "n2",
        "to": "n3"
      },
      {
        "from": "n3",
        "to": "n4"
      },
      {
        "from": "n4",
        "to": "n5"
      }
    ],
    "docs": [
      "view/learning/es6/05-内建能力/28-数值扩展与精度.md",
      "view/learning/es6/06-项目实战/31-精度与状态更新.md",
      "view/learning/es6/08-数值与数组进阶/45-进制与数值解析.md",
      "view/learning/es6/08-数值与数组进阶/46-数值判定与负零.md",
      "view/learning/es6/08-数值与数组进阶/47-EPSILON与误差尺度.md",
      "view/learning/es6/08-数值与数组进阶/50-BigInt与传输边界.md"
    ]
  },
  {
    "id": "es6-array-holes-observation",
    "title": "数组空槽：属性缺失如何影响消费",
    "description": "相同length不代表相同索引属性，方法按各自算法观察。",
    "reading": "左侧先判断某索引是否存在；存在时读取值，缺失时某些方法跳过回调，迭代器则按位置读出undefined。展开构造新数组会把这些读到的值写成实际索引，所以之后的map次数可能改变。图比较观察策略，不把全部数组方法归为同一种行为。",
    "notes": [
      "delete留下空槽，splice则改变后续位置。",
      "JSON可能抹平空槽与undefined区别，不能只靠JSON做深比较。"
    ],
    "nodes": [
      {
        "id": "n0",
        "label": "数组length与索引",
        "detail": "长度不等于自有元素数量",
        "column": 0,
        "row": 0
      },
      {
        "id": "n1",
        "label": "检查索引是否存在",
        "detail": "空槽与undefined需区分",
        "column": 0,
        "row": 1
      },
      {
        "id": "n2",
        "label": "存在属性",
        "detail": "取其当前值",
        "column": 0,
        "row": 2
      },
      {
        "id": "n3",
        "label": "缺失属性",
        "detail": "算法决定怎样观察",
        "column": 1,
        "row": 2
      },
      {
        "id": "n4",
        "label": "按位置读取undefined",
        "detail": "迭代器仍产出该位置",
        "column": 1,
        "row": 3
      },
      {
        "id": "n5",
        "label": "按存在性跳过回调",
        "detail": "map等使用不同策略",
        "column": 0,
        "row": 3
      },
      {
        "id": "n6",
        "label": "物化为新索引",
        "detail": "展开后可变成显式值",
        "column": 1,
        "row": 4
      }
    ],
    "edges": [
      {
        "from": "n0",
        "to": "n1"
      },
      {
        "from": "n1",
        "to": "n2",
        "label": "存在"
      },
      {
        "from": "n1",
        "to": "n3",
        "label": "缺失"
      },
      {
        "from": "n3",
        "to": "n4",
        "label": "位置策略"
      },
      {
        "from": "n3",
        "to": "n5",
        "label": "存在性策略"
      },
      {
        "from": "n4",
        "to": "n6"
      }
    ],
    "docs": [
      "view/learning/es6/02-表达式与函数/09-spread展开语法.md",
      "view/learning/es6/05-内建能力/27-数组新方法.md",
      "view/learning/es6/08-数值与数组进阶/51-数组空槽与缺失值.md",
      "view/learning/es6/08-数值与数组进阶/52-数组迭代视图.md",
      "view/learning/es6/08-数值与数组进阶/53-copyWithin与重叠复制.md"
    ]
  },
  {
    "id": "es6-array-lazy-materialization",
    "title": "数据管道：按需推进与全量物化",
    "description": "输出数量、输入扫描量和中间分配是不同预算。",
    "reading": "来源经过filter和map时可以逐项计算，take按消费数量请求下一项；没有命中时，少量输出也可能扫描很多输入。最后Array.from或展开会把所有产出装入结果数组，需要单独限制规模。提前结束沿游标链关闭来源，不表示底层外部副作用回滚。",
    "notes": [
      "flatMap改变输出基数，不自动等待异步回调。",
      "复制式数组方法保留旧外层，内部对象仍可能共享。"
    ],
    "nodes": [
      {
        "id": "n0",
        "label": "有限或受控来源",
        "detail": "先声明输入和工作预算",
        "column": 0,
        "row": 0
      },
      {
        "id": "n1",
        "label": "逐项filter",
        "detail": "未命中仍消耗读取工作",
        "column": 0,
        "row": 1
      },
      {
        "id": "n2",
        "label": "逐项map",
        "detail": "纯转换便于失败推理",
        "column": 0,
        "row": 2
      },
      {
        "id": "n3",
        "label": "take限制产出",
        "detail": "停止后传递关闭请求",
        "column": 0,
        "row": 3
      },
      {
        "id": "n4",
        "label": "完整结果物化",
        "detail": "数组分配另有内存预算",
        "column": 1,
        "row": 3
      },
      {
        "id": "n5",
        "label": "返回结果或错误",
        "detail": "已发生副作用不自动回滚",
        "column": 1,
        "row": 4
      }
    ],
    "edges": [
      {
        "from": "n0",
        "to": "n1"
      },
      {
        "from": "n1",
        "to": "n2"
      },
      {
        "from": "n2",
        "to": "n3"
      },
      {
        "from": "n3",
        "to": "n4",
        "label": "需要数组时"
      },
      {
        "from": "n4",
        "to": "n5"
      }
    ],
    "docs": [
      "view/learning/es6/08-数值与数组进阶/54-flat与flatMap.md",
      "view/learning/es6/08-数值与数组进阶/55-不可变数组方法.md",
      "view/learning/es6/08-数值与数组进阶/56-Array-from与物化预算.md",
      "view/learning/es6/11-规格提案与编程实践/91-惰性数据管道.md"
    ]
  },
  {
    "id": "es6-object-copy-mechanism",
    "title": "对象复制：取键、读取与目标写入",
    "description": "复制值与复制描述符是不同操作。",
    "reading": "先按自有、可枚举和键类型选范围，再读取值；读取访问器可能执行代码。assign对既有目标赋值，可能触发setter，spread则创建数据属性；保留getter结构需使用描述符复制。无论选择哪条路径，嵌套引用、原型和内建内部槽都要另行定义。",
    "notes": [
      "rest删除几个字段不是安全白名单，未知字段仍可能进入结果。",
      "中途抛错不自动撤销目标此前已经写入的属性。"
    ],
    "nodes": [
      {
        "id": "n0",
        "label": "确定来源键范围",
        "detail": "自有与可枚举分别判断",
        "column": 0,
        "row": 0
      },
      {
        "id": "n1",
        "label": "读取来源属性值",
        "detail": "getter可执行或抛错",
        "column": 0,
        "row": 1
      },
      {
        "id": "n2",
        "label": "assign写目标",
        "detail": "可能触发既有setter",
        "column": 0,
        "row": 2
      },
      {
        "id": "n3",
        "label": "spread创建属性",
        "detail": "不等同既有目标赋值",
        "column": 1,
        "row": 2
      },
      {
        "id": "n4",
        "label": "需要保留访问器",
        "detail": "取得并复制相应描述符",
        "column": 1,
        "row": 1
      },
      {
        "id": "n5",
        "label": "明确复制后结构",
        "detail": "嵌套对象通常仍共享",
        "column": 0,
        "row": 3
      }
    ],
    "edges": [
      {
        "from": "n0",
        "to": "n1"
      },
      {
        "from": "n0",
        "to": "n4",
        "label": "描述符路径"
      },
      {
        "from": "n1",
        "to": "n2",
        "label": "值赋值"
      },
      {
        "from": "n1",
        "to": "n3",
        "label": "值创建"
      },
      {
        "from": "n2",
        "to": "n5"
      },
      {
        "from": "n3",
        "to": "n5"
      },
      {
        "from": "n4",
        "to": "n3",
        "label": "创建结构"
      }
    ],
    "docs": [
      "view/learning/es6/02-表达式与函数/11-增强对象字面量.md",
      "view/learning/es6/09-对象函数与类进阶/58-Object-assign与赋值副作用.md",
      "view/learning/es6/09-对象函数与类进阶/59-属性描述符与访问器.md",
      "view/learning/es6/09-对象函数与类进阶/60-属性遍历与键顺序.md",
      "view/learning/es6/09-对象函数与类进阶/61-entries与fromEntries.md",
      "view/learning/es6/09-对象函数与类进阶/63-对象rest与spread.md"
    ]
  },
  {
    "id": "es6-nullish-short-circuit",
    "title": "短路：可选访问与空值缺省",
    "description": "仅null和undefined触发空值分支，合法假值不能误吞。",
    "reading": "先求左侧表达式，它本身仍可能执行getter或抛错；空值时可选链跳过后续访问，空值合并才求默认表达式。非空值继续原访问或保留值，零、false与空串不会自动替换。括号可能中断连续链，方法存在也不保证可调用。",
    "notes": [
      "短路不是catch，getter和不可调用错误仍可传播。",
      "缺省不校验格式、类型和业务范围，必须输入仍应解析。"
    ],
    "nodes": [
      {
        "id": "n0",
        "label": "求左侧表达式",
        "detail": "先发生正常求值与副作用",
        "column": 0,
        "row": 0
      },
      {
        "id": "n1",
        "label": "判断null或undefined",
        "detail": "不把全部假值当缺失",
        "column": 0,
        "row": 1
      },
      {
        "id": "n2",
        "label": "空值分支",
        "detail": "可选链返回undefined",
        "column": 0,
        "row": 2
      },
      {
        "id": "n3",
        "label": "非空值分支",
        "detail": "继续读取或保留原值",
        "column": 1,
        "row": 2
      },
      {
        "id": "n4",
        "label": "按需计算默认值",
        "detail": "空值合并右侧惰性执行",
        "column": 0,
        "row": 3
      },
      {
        "id": "n5",
        "label": "继续业务校验",
        "detail": "NaN和负数不会自动变合法",
        "column": 1,
        "row": 3
      }
    ],
    "edges": [
      {
        "from": "n0",
        "to": "n1"
      },
      {
        "from": "n1",
        "to": "n2",
        "label": "空值"
      },
      {
        "from": "n1",
        "to": "n3",
        "label": "非空值"
      },
      {
        "from": "n2",
        "to": "n4",
        "label": "使用缺省时"
      },
      {
        "from": "n3",
        "to": "n5"
      },
      {
        "from": "n4",
        "to": "n5"
      }
    ],
    "docs": [
      "view/learning/es6/02-表达式与函数/07-默认参数.md",
      "view/learning/es6/09-对象函数与类进阶/64-可选链.md",
      "view/learning/es6/09-对象函数与类进阶/65-空值合并.md"
    ]
  },
  {
    "id": "es6-class-definition-instance",
    "title": "Class：定义、构造和派生字段",
    "description": "类定义、静态初始化与每次实例初始化不是同一时刻。",
    "reading": "左列先定义类并处理静态成员，再由构造调用建立实例；派生路径进入父构造后，子类字段尚未全部准备，所以父构造调用覆盖方法可能过早读取。右列表示实例字段完成后进入派生构造后续代码，私有品牌和真实构造语义不能靠修改原型补齐。",
    "notes": [
      "类方法通常在原型上且不可枚举，assign不会自动复制全部行为。",
      "私有字段、静态块属于后续标准，不统称ES2015新增。"
    ],
    "nodes": [
      {
        "id": "n0",
        "label": "类定义求值",
        "detail": "建立构造器与原型关系",
        "column": 0,
        "row": 0
      },
      {
        "id": "n1",
        "label": "静态字段与静态块",
        "detail": "本次类定义期间执行",
        "column": 0,
        "row": 1
      },
      {
        "id": "n2",
        "label": "创建派生实例",
        "detail": "构造身份保留new.target",
        "column": 0,
        "row": 2
      },
      {
        "id": "n3",
        "label": "进入父构造器",
        "detail": "覆盖方法可能提前被调用",
        "column": 0,
        "row": 3
      },
      {
        "id": "n4",
        "label": "初始化派生字段",
        "detail": "子类状态此时才准备",
        "column": 1,
        "row": 3
      },
      {
        "id": "n5",
        "label": "执行派生构造后续",
        "detail": "接收者仍是当前实例",
        "column": 1,
        "row": 4
      },
      {
        "id": "n6",
        "label": "通过受控方法使用",
        "detail": "私有品牌与业务约束另查",
        "column": 1,
        "row": 5
      }
    ],
    "edges": [
      {
        "from": "n0",
        "to": "n1"
      },
      {
        "from": "n1",
        "to": "n2",
        "label": "实例化时"
      },
      {
        "from": "n2",
        "to": "n3"
      },
      {
        "from": "n3",
        "to": "n4"
      },
      {
        "from": "n4",
        "to": "n5"
      },
      {
        "from": "n5",
        "to": "n6"
      }
    ],
    "docs": [
      "view/learning/es6/03-对象与集合/12-class类.md",
      "view/learning/es6/03-对象与集合/13-extends与super.md",
      "view/learning/es6/09-对象函数与类进阶/68-私有字段与品牌检查.md",
      "view/learning/es6/09-对象函数与类进阶/69-类字段与静态初始化.md",
      "view/learning/es6/09-对象函数与类进阶/70-new-target与内建继承.md"
    ]
  },
  {
    "id": "es6-generator-promise-runner",
    "title": "Generator runner：等待后再恢复",
    "description": "生成器只产出，执行器负责Promise采用与错误注入。",
    "reading": "执行器先推进游标并检查结果，结束时采用最终return，未结束则采用yield值。成功结果进入next，拒绝原因进入throw，生成器内catch可以恢复，否则拒绝最终任务。虚线表示下一轮推进而非线程切换；步骤上限不能中断一个永远pending的底层I/O。",
    "notes": [
      "Thunk工厂控制启动时机，已经启动的Promise不能倒退。",
      "完成游标不自动取消网络，清理和取消需独立传递。"
    ],
    "nodes": [
      {
        "id": "n0",
        "label": "创建受控生成器",
        "detail": "工厂错误也进入最终拒绝",
        "column": 0,
        "row": 0
      },
      {
        "id": "n1",
        "label": "推进next或throw",
        "detail": "检查步骤预算与结果对象",
        "column": 0,
        "row": 1
      },
      {
        "id": "n2",
        "label": "done为true",
        "detail": "采用最终返回值",
        "column": 0,
        "row": 2
      },
      {
        "id": "n3",
        "label": "done为false",
        "detail": "取得当前yield值",
        "column": 1,
        "row": 2
      },
      {
        "id": "n4",
        "label": "Promise采用结果",
        "detail": "普通值与thenable统一处理",
        "column": 1,
        "row": 3
      },
      {
        "id": "n5",
        "label": "成功后next输入",
        "detail": "成为暂停表达式的值",
        "column": 0,
        "row": 4
      },
      {
        "id": "n6",
        "label": "拒绝后throw注入",
        "detail": "局部catch或继续向外失败",
        "column": 1,
        "row": 4
      }
    ],
    "edges": [
      {
        "from": "n0",
        "to": "n1"
      },
      {
        "from": "n1",
        "to": "n2",
        "label": "结束"
      },
      {
        "from": "n1",
        "to": "n3",
        "label": "继续"
      },
      {
        "from": "n3",
        "to": "n4"
      },
      {
        "from": "n4",
        "to": "n5",
        "label": "成功"
      },
      {
        "from": "n4",
        "to": "n6",
        "label": "拒绝"
      },
      {
        "from": "n5",
        "to": "n1",
        "label": "下一轮",
        "dashed": true
      },
      {
        "from": "n6",
        "to": "n1",
        "label": "下一轮",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/es6/04-迭代与模块/21-Generator生成器.md",
      "view/learning/es6/10-生成器异步与模块加载/71-yield委派.md",
      "view/learning/es6/10-生成器异步与模块加载/72-Generator-throw与return.md",
      "view/learning/es6/10-生成器异步与模块加载/73-Thunk与回调适配.md",
      "view/learning/es6/10-生成器异步与模块加载/74-Generator异步执行器.md"
    ]
  },
  {
    "id": "es6-async-iteration-pull",
    "title": "异步遍历：拉取、等待和关闭",
    "description": "next本身可等待，循环消费不自动并发。",
    "reading": "先选择异步迭代入口或同步适配路径，消费者等待next的结果后检查done，再处理当前项；处理完成才请求下一项。提前break或异常按协议关闭游标，必要清理也需等待。箭头表示消费节奏，不保证来源没有提前缓冲，也不等于停止已经开始的远程任务。",
    "notes": [
      "字节块不是完整消息，解码和分帧属于另一层。",
      "返回结果数组的Promise与AsyncGenerator游标是不同接口。"
    ],
    "nodes": [
      {
        "id": "n0",
        "label": "确定迭代协议",
        "detail": "async入口或同步适配",
        "column": 0,
        "row": 0
      },
      {
        "id": "n1",
        "label": "请求next并等待",
        "detail": "推进结果最终必须是对象",
        "column": 0,
        "row": 1
      },
      {
        "id": "n2",
        "label": "检查done",
        "detail": "结束值不是普通产出项",
        "column": 0,
        "row": 2
      },
      {
        "id": "n3",
        "label": "处理当前value",
        "detail": "可在循环体内顺序await",
        "column": 0,
        "row": 3
      },
      {
        "id": "n4",
        "label": "请求下一项",
        "detail": "需求驱动而非无界启动",
        "column": 1,
        "row": 3
      },
      {
        "id": "n5",
        "label": "提前结束时return",
        "detail": "等待关闭并释放自有资源",
        "column": 1,
        "row": 4
      }
    ],
    "edges": [
      {
        "from": "n0",
        "to": "n1"
      },
      {
        "from": "n1",
        "to": "n2"
      },
      {
        "from": "n2",
        "to": "n3",
        "label": "仍有元素"
      },
      {
        "from": "n3",
        "to": "n4"
      },
      {
        "from": "n4",
        "to": "n1",
        "label": "继续拉取",
        "dashed": true
      },
      {
        "from": "n3",
        "to": "n5",
        "label": "break或throw"
      }
    ],
    "docs": [
      "view/learning/es6/10-生成器异步与模块加载/75-异步迭代器协议.md",
      "view/learning/es6/10-生成器异步与模块加载/76-for-await-of与关闭.md",
      "view/learning/es6/10-生成器异步与模块加载/77-AsyncGenerator状态机.md"
    ]
  },
  {
    "id": "es6-module-host-evaluation",
    "title": "Module加载：宿主解析与执行屏障",
    "description": "语言绑定、宿主寻址和运行初始化需要分别观察。",
    "reading": "说明符先由浏览器或Node解析为身份，源码加载和解析后建立导入导出链接，再执行模块体。顶层await让初始化完成成为异步屏障，依赖者在相关结果完成后使用命名空间。循环可链接却可能过早读取，动态import的Promise也等待执行结果，不只是下载文件。",
    "notes": [
      "同一解析身份通常共享模块实例，随机查询可能增加保留实例。",
      "浏览器URL/MIME/CORS与Node的type/exports属于不同宿主规则。"
    ],
    "nodes": [
      {
        "id": "n0",
        "label": "模块说明符",
        "detail": "结合导入者与解析条件",
        "column": 0,
        "row": 0
      },
      {
        "id": "n1",
        "label": "宿主解析为身份",
        "detail": "URL、扩展名或包入口",
        "column": 0,
        "row": 1
      },
      {
        "id": "n2",
        "label": "加载并解析源码",
        "detail": "语法与传输错误先区分",
        "column": 0,
        "row": 2
      },
      {
        "id": "n3",
        "label": "链接导入与导出",
        "detail": "建立实时绑定而非复制值",
        "column": 0,
        "row": 3
      },
      {
        "id": "n4",
        "label": "执行模块体",
        "detail": "循环读取需检查初始化",
        "column": 1,
        "row": 3
      },
      {
        "id": "n5",
        "label": "等待顶层异步结果",
        "detail": "TLA可延后相关依赖完成",
        "column": 1,
        "row": 4
      },
      {
        "id": "n6",
        "label": "交付命名空间",
        "detail": "导入者观察已定义的接口",
        "column": 1,
        "row": 5
      }
    ],
    "edges": [
      {
        "from": "n0",
        "to": "n1"
      },
      {
        "from": "n1",
        "to": "n2"
      },
      {
        "from": "n2",
        "to": "n3"
      },
      {
        "from": "n3",
        "to": "n4"
      },
      {
        "from": "n4",
        "to": "n5",
        "label": "含TLA时"
      },
      {
        "from": "n5",
        "to": "n6"
      }
    ],
    "docs": [
      "view/learning/es6/04-迭代与模块/22-ESModule.md",
      "view/learning/es6/10-生成器异步与模块加载/78-浏览器模块加载.md",
      "view/learning/es6/10-生成器异步与模块加载/79-Node双模块加载.md",
      "view/learning/es6/10-生成器异步与模块加载/80-循环依赖与初始化.md",
      "view/learning/es6/10-生成器异步与模块加载/81-动态import与缓存.md",
      "view/learning/es6/10-生成器异步与模块加载/82-import-meta与资源定位.md",
      "view/learning/es6/10-生成器异步与模块加载/83-顶层await与初始化屏障.md"
    ]
  },
  {
    "id": "es6-curry-argument-branches",
    "title": "柯里化：参数收集与独立分支",
    "description": "显式arity比依赖函数length更能表达本实现契约。",
    "reading": "固定目标参数数后，每次调用把新参数与已有参数组合为新数组；未满足时返回新的收集闭包，满足后才调用原函数。两个偏应用分支不能共享可变参数列表，否则一次调用会污染下一次。图不提供占位符或构造调用，也不自动保留任意动态this。",
    "notes": [
      "柯里化改变调用形状，偏应用固定部分上下文，两者相关但不同。",
      "最终返回Promise时仍需消费者等待，不因闭包创建就完成工作。"
    ],
    "nodes": [
      {
        "id": "n0",
        "label": "声明arity与目标函数",
        "detail": "校验参数数量政策",
        "column": 0,
        "row": 0
      },
      {
        "id": "n1",
        "label": "保存已收集参数",
        "detail": "每个分支拥有其列表",
        "column": 0,
        "row": 1
      },
      {
        "id": "n2",
        "label": "接收本次新参数",
        "detail": "concat形成新的列表",
        "column": 0,
        "row": 2
      },
      {
        "id": "n3",
        "label": "数量已经满足",
        "detail": "调用目标并返回其结果",
        "column": 1,
        "row": 2
      },
      {
        "id": "n4",
        "label": "数量仍然不足",
        "detail": "返回新的收集函数",
        "column": 0,
        "row": 3
      },
      {
        "id": "n5",
        "label": "独立偏应用分支",
        "detail": "再次调用不累积他人参数",
        "column": 1,
        "row": 3
      }
    ],
    "edges": [
      {
        "from": "n0",
        "to": "n1"
      },
      {
        "from": "n1",
        "to": "n2"
      },
      {
        "from": "n2",
        "to": "n3",
        "label": "满足"
      },
      {
        "from": "n2",
        "to": "n4",
        "label": "不足"
      },
      {
        "from": "n4",
        "to": "n5"
      },
      {
        "from": "n5",
        "to": "n2",
        "label": "继续收集",
        "dashed": true
      }
    ],
    "docs": [
      "view/learning/es6/09-对象函数与类进阶/66-函数name-length与参数环境.md",
      "view/learning/es6/11-规格提案与编程实践/87-柯里化函数.md",
      "view/learning/es6/11-规格提案与编程实践/88-偏应用与参数适配.md",
      "view/learning/es6/11-规格提案与编程实践/89-函数组合.md"
    ]
  },
  {
    "id": "es6-mixin-trait-composition",
    "title": "能力组合：类工厂与Trait冲突",
    "description": "组合策略要显式，不把复制方法当原生多重继承。",
    "reading": "左列用Mixin类工厂叠加派生类，构造和super链决定初始化；右列用Trait采集描述符，先检查重名再建立行为对象。两列是不同设计，不是互相转换流程。共享状态要求、方法冲突及私有品牌必须另行验证，库名称不能代替接口规则。",
    "notes": [
      "类原型方法不可枚举，assign复制可能漏掉行为。",
      "方法中的super关联不会因拷到另一个对象而重新定义。"
    ],
    "nodes": [
      {
        "id": "n0",
        "label": "选择复用能力",
        "detail": "先列需要状态与行为",
        "column": 0,
        "row": 0
      },
      {
        "id": "n1",
        "label": "Mixin接收基类",
        "detail": "返回受控派生类",
        "column": 0,
        "row": 1
      },
      {
        "id": "n2",
        "label": "Trait取得描述符",
        "detail": "不通过取值触发getter",
        "column": 1,
        "row": 1
      },
      {
        "id": "n3",
        "label": "按super构造链初始化",
        "detail": "叠加顺序会影响覆盖",
        "column": 0,
        "row": 2
      },
      {
        "id": "n4",
        "label": "检测键名冲突",
        "detail": "包括Symbol键而非只字符串",
        "column": 1,
        "row": 2
      },
      {
        "id": "n5",
        "label": "形成可用实例",
        "detail": "类身份与状态需测试",
        "column": 0,
        "row": 3
      },
      {
        "id": "n6",
        "label": "建立明确行为对象",
        "detail": "要求字段仍需校验",
        "column": 1,
        "row": 3
      }
    ],
    "edges": [
      {
        "from": "n0",
        "to": "n1",
        "label": "类工厂"
      },
      {
        "from": "n0",
        "to": "n2",
        "label": "描述符组合"
      },
      {
        "from": "n1",
        "to": "n3"
      },
      {
        "from": "n3",
        "to": "n5"
      },
      {
        "from": "n2",
        "to": "n4"
      },
      {
        "from": "n4",
        "to": "n6"
      }
    ],
    "docs": [
      "view/learning/es6/09-对象函数与类进阶/59-属性描述符与访问器.md",
      "view/learning/es6/09-对象函数与类进阶/62-原型操作与字典.md",
      "view/learning/es6/11-规格提案与编程实践/92-Mixin类工厂.md",
      "view/learning/es6/11-规格提案与编程实践/93-Trait冲突与描述符.md"
    ]
  },
  {
    "id": "es6-decorator-value-context",
    "title": "装饰器模型：求值、匹配与替换",
    "description": "当前提案、legacy接口与手动模型分开。",
    "reading": "先求装饰器表达式，再由所用提案规则应用到对应元素；value/context明确类别和名字，返回替代值需符合该类别。类替换影响构造身份，方法替换需保留this与返回契约，实例初始化又是独立时点。图只描述机制关系，不表示Node24能直接解析@，也不等于完整降级器。",
    "notes": [
      "核验日decorators仓库写Stage2.7，metadata另为Stage3。",
      "legacy target/key/descriptor与当前模型不可混用。"
    ],
    "nodes": [
      {
        "id": "n0",
        "label": "求装饰器表达式",
        "detail": "定义时与调用时分开",
        "column": 0,
        "row": 0
      },
      {
        "id": "n1",
        "label": "检查value与context",
        "detail": "kind决定允许扩展方式",
        "column": 0,
        "row": 1
      },
      {
        "id": "n2",
        "label": "类替换构造器",
        "detail": "类身份和静态行为需验证",
        "column": 0,
        "row": 2
      },
      {
        "id": "n3",
        "label": "方法替换函数",
        "detail": "保留接收者与返回错误",
        "column": 1,
        "row": 2
      },
      {
        "id": "n4",
        "label": "安排对应初始化",
        "detail": "不提前读取未创建实例",
        "column": 0,
        "row": 3
      },
      {
        "id": "n5",
        "label": "实际调用与实例化",
        "detail": "副作用和权限仍由业务负责",
        "column": 1,
        "row": 3
      }
    ],
    "edges": [
      {
        "from": "n0",
        "to": "n1"
      },
      {
        "from": "n1",
        "to": "n2",
        "label": "class"
      },
      {
        "from": "n1",
        "to": "n3",
        "label": "method"
      },
      {
        "from": "n2",
        "to": "n4"
      },
      {
        "from": "n4",
        "to": "n5"
      },
      {
        "from": "n3",
        "to": "n5"
      }
    ],
    "docs": [
      "view/learning/es6/11-规格提案与编程实践/94-装饰器提案与版本.md",
      "view/learning/es6/11-规格提案与编程实践/95-装饰器应用模型.md",
      "view/learning/es6/11-规格提案与编程实践/96-装饰器元数据.md",
      "view/learning/es6/12-解构装饰器与知识核验/106-类装饰器.md",
      "view/learning/es6/12-解构装饰器与知识核验/107-方法装饰器.md",
      "view/learning/es6/12-解构装饰器与知识核验/109-legacy与core-decorators.md"
    ]
  },
  {
    "id": "es6-published-event-lifecycle",
    "title": "事件发布：成功通知与诊断分离",
    "description": "同步完成通知不等于可靠持久消息。",
    "reading": "原方法先执行，抛错则不进入成功事件；同步成功后构造最小载荷，按监听快照逐个通知。监听异常由明确策略收集，不能假装原写操作因此回滚。异步方法必须等结算后才发布，本图的同步模型不自动适用Promise；取消订阅只影响后续事件。",
    "notes": [
      "通知可能丢失，可靠跨进程事件需要独立存储与投递机制。",
      "载荷最小化，off与生命周期配对，避免闭包长期保留。"
    ],
    "nodes": [
      {
        "id": "n0",
        "label": "调用原方法",
        "detail": "保留参数与this",
        "column": 0,
        "row": 0
      },
      {
        "id": "n1",
        "label": "同步结果成功",
        "detail": "才进入完成通知路径",
        "column": 0,
        "row": 1
      },
      {
        "id": "n2",
        "label": "原方法抛错",
        "detail": "向调用者传播而不发成功",
        "column": 1,
        "row": 1
      },
      {
        "id": "n3",
        "label": "构造有限事件载荷",
        "detail": "不发送内部可变对象全文",
        "column": 0,
        "row": 2
      },
      {
        "id": "n4",
        "label": "逐个通知监听快照",
        "detail": "订阅变化不扰动当前轮",
        "column": 0,
        "row": 3
      },
      {
        "id": "n5",
        "label": "收集监听诊断",
        "detail": "政策决定如何记录和处理",
        "column": 1,
        "row": 3
      },
      {
        "id": "n6",
        "label": "返回原方法结果",
        "detail": "不声称业务写已回滚",
        "column": 0,
        "row": 4
      }
    ],
    "edges": [
      {
        "from": "n0",
        "to": "n1",
        "label": "成功"
      },
      {
        "from": "n0",
        "to": "n2",
        "label": "失败"
      },
      {
        "from": "n1",
        "to": "n3"
      },
      {
        "from": "n3",
        "to": "n4"
      },
      {
        "from": "n4",
        "to": "n5",
        "label": "监听异常"
      },
      {
        "from": "n4",
        "to": "n6"
      },
      {
        "from": "n5",
        "to": "n6"
      }
    ],
    "docs": [
      "view/learning/es6/12-解构装饰器与知识核验/108-装饰事件发布.md"
    ]
  },
  {
    "id": "es6-binary-buffer-views",
    "title": "二进制：共享存储与有界协议视图",
    "description": "长度、偏移、字节序和数值域必须同时明确。",
    "reading": "buffer保存字节，视图选择起点、长度和解释方式；多个视图可观察同一存储，subarray通常共享而复制有独立字节。解析器先验证头和预算，再以视图自己的byteOffset读取字段。协议长度不可信，不能先按声明分配无限结果；共享内存的原子同步又是另一层。",
    "notes": [
      "Uint8转换截断不等于输入合法，编码前要验证范围。",
      "单线程Atomics示例证明操作语义，不冒称多线程竞态测试。"
    ],
    "nodes": [
      {
        "id": "n0",
        "label": "原始字节存储",
        "detail": "ArrayBuffer或共享存储",
        "column": 0,
        "row": 0
      },
      {
        "id": "n1",
        "label": "建立视图范围",
        "detail": "起点、长度和元素类型",
        "column": 0,
        "row": 1
      },
      {
        "id": "n2",
        "label": "共享或复制选择",
        "detail": "明确后续写入是否互相可见",
        "column": 1,
        "row": 1
      },
      {
        "id": "n3",
        "label": "验证协议头与预算",
        "detail": "版本、声明长度和实际剩余",
        "column": 0,
        "row": 2
      },
      {
        "id": "n4",
        "label": "按字节序读取字段",
        "detail": "DataView使用当前视图偏移",
        "column": 0,
        "row": 3
      },
      {
        "id": "n5",
        "label": "返回经过解析的数据",
        "detail": "不把越界转换当业务校验",
        "column": 1,
        "row": 3
      }
    ],
    "edges": [
      {
        "from": "n0",
        "to": "n1"
      },
      {
        "from": "n1",
        "to": "n2"
      },
      {
        "from": "n1",
        "to": "n3"
      },
      {
        "from": "n3",
        "to": "n4"
      },
      {
        "from": "n4",
        "to": "n5"
      }
    ],
    "docs": [
      "view/learning/es6/05-内建能力/29-ArrayBuffer与TypedArray.md",
      "view/learning/es6/08-数值与数组进阶/49-Math整数与位运算.md",
      "view/learning/es6/11-规格提案与编程实践/98-SIMD历史与向量化.md",
      "view/learning/es6/11-规格提案与编程实践/99-共享内存与Atomics.md",
      "view/learning/es6/11-规格提案与编程实践/100-二进制协议与复合视图.md"
    ]
  },
  {
    "id": "es6-spec-completion-flow",
    "title": "规格算法：正常值与突然完成",
    "description": "问号前缀表示传播算法完成，不是可选链语法。",
    "reading": "读算法先确认接收者与参数转换，再跟踪Get和Call等可能执行用户代码的操作。正常完成可以携带NaN等特殊值，异常、return、break等又属于不同完成类型；finally可能替换先前控制流。把规范步骤翻成普通函数只是一种模型，不能据此重建全部内部槽。",
    "notes": [
      "抽象操作不是可import的标准库函数。",
      "工具支持、标准年份与提案阶段必须分别记录。"
    ],
    "nodes": [
      {
        "id": "n0",
        "label": "读取算法前提",
        "detail": "接收者、参数与内部类型",
        "column": 0,
        "row": 0
      },
      {
        "id": "n1",
        "label": "执行抽象操作",
        "detail": "Get或Call可能触发用户代码",
        "column": 0,
        "row": 1
      },
      {
        "id": "n2",
        "label": "正常完成",
        "detail": "继续后续算法或返回值",
        "column": 0,
        "row": 2
      },
      {
        "id": "n3",
        "label": "突然完成",
        "detail": "按规则传播或进入处理",
        "column": 1,
        "row": 2
      },
      {
        "id": "n4",
        "label": "检查清理与控制流",
        "detail": "finally可能替换原完成",
        "column": 1,
        "row": 3
      },
      {
        "id": "n5",
        "label": "构造最小反例",
        "detail": "区分值返回与异常路径",
        "column": 0,
        "row": 3
      }
    ],
    "edges": [
      {
        "from": "n0",
        "to": "n1"
      },
      {
        "from": "n1",
        "to": "n2",
        "label": "正常"
      },
      {
        "from": "n1",
        "to": "n3",
        "label": "异常等"
      },
      {
        "from": "n2",
        "to": "n5"
      },
      {
        "from": "n3",
        "to": "n4"
      },
      {
        "from": "n4",
        "to": "n5"
      }
    ],
    "docs": [
      "view/learning/es6/01-标准与绑定/01-ES6是什么.md",
      "view/learning/es6/11-规格提案与编程实践/84-读懂规格算法.md",
      "view/learning/es6/11-规格提案与编程实践/85-编程风格与契约.md",
      "view/learning/es6/11-规格提案与编程实践/97-提案状态与历史语法.md",
      "view/learning/es6/12-解构装饰器与知识核验/110-参考目录与版本核验.md"
    ]
  }
  ,
  {
    "id": "es6-call-receiver-and-lexical-this",
    "title": "函数调用：动态接收者与词法this",
    "description": "函数包装必须同时保留参数、接收者和返回值。",
    "reading": "左列是普通方法由调用方式取得接收者，再由Reflect.apply显式转发；右列是箭头在定义时取得外层this，call与bind不能改写该来源。两列是对照，不是箭头从普通方法自动转换而来。rest收集参数只处理实参列表，不自动保留this和返回契约。",
    "notes": [
      "提取普通方法后无接收者调用，严格模式下this可能为undefined。",
      "箭头不作为构造器，短语法不代表与普通function完全等价。"
    ],
    "nodes": [
      {
        "id": "ordinary",
        "column": 0,
        "row": 0,
        "label": "普通方法调用",
        "detail": "调用位置提供接收者"
      },
      {
        "id": "arrow",
        "column": 1,
        "row": 0,
        "label": "创建箭头函数",
        "detail": "定义时关联外层this"
      },
      {
        "id": "dynamic",
        "column": 0,
        "row": 1,
        "label": "本次动态this",
        "detail": "提取调用可能丢失接收者"
      },
      {
        "id": "lexical",
        "column": 1,
        "row": 1,
        "label": "词法this来源",
        "detail": "不由后来的call重新指定"
      },
      {
        "id": "forward",
        "column": 0,
        "row": 2,
        "label": "Reflect.apply转发",
        "detail": "显式传目标、this与参数"
      },
      {
        "id": "invoke",
        "column": 1,
        "row": 2,
        "label": "箭头使用外层状态",
        "detail": "字段仍可在以后变化"
      },
      {
        "id": "result",
        "column": 0,
        "row": 3,
        "label": "返回原调用结果",
        "detail": "遗漏return会切断完成链"
      }
    ],
    "edges": [
      {
        "from": "ordinary",
        "to": "dynamic"
      },
      {
        "from": "dynamic",
        "to": "forward"
      },
      {
        "from": "forward",
        "to": "result"
      },
      {
        "from": "arrow",
        "to": "lexical"
      },
      {
        "from": "lexical",
        "to": "invoke"
      }
    ],
    "docs": [
      "view/learning/es6/02-表达式与函数/08-rest剩余参数.md",
      "view/learning/es6/02-表达式与函数/10-箭头函数.md",
      "view/learning/es6/04-迭代与模块/24-Reflect.md"
    ]
  },
  {
    "id": "es6-proxy-receiver-forwarding",
    "title": "Proxy转发：目标、代理与receiver",
    "description": "getter接收者决定内部读取是否再次经过代理。",
    "reading": "消费者从代理读取属性，get trap接到目标、键与receiver。正确转发把receiver交给Reflect.get，getter内部this于是可继续是代理，读取其他字段时再次进入trap；直接target[key]则改变这一关系。末端还要遵守目标不可配置属性等不变量，代理并非任意透明或安全沙箱。",
    "notes": [
      "持有原目标的代码可以绕过代理，私有品牌与内建内部槽也有独立约束。",
      "观察到一次get不等于已实现依赖收集、调度和资源清理。"
    ],
    "nodes": [
      {
        "id": "consumer",
        "column": 0,
        "row": 0,
        "label": "消费者读取代理属性",
        "detail": "代理身份不同于原目标"
      },
      {
        "id": "trap",
        "column": 0,
        "row": 1,
        "label": "进入get拦截",
        "detail": "取得target、key和receiver"
      },
      {
        "id": "reflect",
        "column": 0,
        "row": 2,
        "label": "Reflect.get转发",
        "detail": "保留接收者与访问器语义"
      },
      {
        "id": "direct",
        "column": 1,
        "row": 2,
        "label": "直接读取target[key]",
        "detail": "getter的this会变成目标"
      },
      {
        "id": "getter",
        "column": 0,
        "row": 3,
        "label": "getter以receiver执行",
        "detail": "内部属性读取可再次被拦截"
      },
      {
        "id": "constraints",
        "column": 1,
        "row": 3,
        "label": "运行时检查不变量",
        "detail": "冻结属性不能任意谎报值"
      }
    ],
    "edges": [
      {
        "from": "consumer",
        "to": "trap"
      },
      {
        "from": "trap",
        "to": "reflect",
        "label": "保留语义"
      },
      {
        "from": "trap",
        "to": "direct",
        "label": "对照路径"
      },
      {
        "from": "reflect",
        "to": "getter"
      },
      {
        "from": "getter",
        "to": "trap",
        "label": "内部再次读取",
        "dashed": true
      },
      {
        "from": "reflect",
        "to": "constraints"
      }
    ],
    "docs": [
      "view/learning/es6/04-迭代与模块/23-Proxy.md"
    ]
  }

  ,{
  "id": "es6-inventory-state-roundtrip",
  "title": "库存项目：解析、受控更新与恢复",
  "description": "领域规则、文件文本和实例身份是三层不同契约。",
  "reading": "先把外部字段解析为规范记录，再用SKU建立Map身份；调整先计算并验证数量，成功后才替换状态，失败不提交。查询返回平坦快照，序列化显式输出协议字段，恢复重新校验并构造新仓库。箭头不表示磁盘自动持久化：本项目只生成和解析JSON文本，当前items公开Map仍可绕过方法约定。",
  "notes": [
    "安全输入不保证汇总乘积安全，每次乘加都检查范围。",
    "JSON恢复不保留类和对象原身份，文件持久化需另接I/O闭环。"
  ],
  "nodes": [
    {
      "id": "parse",
      "column": 0,
      "row": 0,
      "label": "解析输入与金额文本",
      "detail": "构造允许字段与整数分值"
    },
    {
      "id": "map",
      "column": 0,
      "row": 1,
      "label": "按SKU建立Map记录",
      "detail": "重复实体与格式明确拒绝"
    },
    {
      "id": "candidate",
      "column": 0,
      "row": 2,
      "label": "计算调整候选值",
      "detail": "先检查非负与安全范围"
    },
    {
      "id": "commit",
      "column": 0,
      "row": 3,
      "label": "通过后替换状态",
      "detail": "失败前后旧记录保持有效"
    },
    {
      "id": "snapshot",
      "column": 1,
      "row": 3,
      "label": "查询与迭代返回快照",
      "detail": "平坦副本不自动深复制"
    },
    {
      "id": "serialize",
      "column": 1,
      "row": 4,
      "label": "显式序列化为JSON",
      "detail": "价格文本和字段组成协议"
    },
    {
      "id": "restore",
      "column": 1,
      "row": 5,
      "label": "有界恢复与逐项校验",
      "detail": "构造新实例而非恢复旧身份"
    }
  ],
  "edges": [
    {
      "from": "parse",
      "to": "map"
    },
    {
      "from": "map",
      "to": "candidate"
    },
    {
      "from": "candidate",
      "to": "commit",
      "label": "验证通过"
    },
    {
      "from": "commit",
      "to": "snapshot"
    },
    {
      "from": "snapshot",
      "to": "serialize"
    },
    {
      "from": "serialize",
      "to": "restore"
    },
    {
      "from": "restore",
      "to": "parse",
      "label": "重新建立业务记录",
      "dashed": true
    }
  ],
  "docs": [
    "view/learning/es6/06-项目实战/30-库存项目与模块.md",
    "view/learning/es6/06-项目实战/31-精度与状态更新.md",
    "view/learning/es6/06-项目实战/32-迭代序列化与验收.md"
  ]
}
]
