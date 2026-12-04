# TypeScript课程补充实验

使用项目固定TypeScript5.9.3，先在项目根目录运行npm ci和npm test。

```sh
node --test lessons/boundaries.test.mjs
node lessons/type-counterexamples.mjs
node lessons/multifile.mjs
```

边界回归4项验证网址规范化不能逃逸配置源、补丁不覆盖标识、响应schema上限与元素一致性、网络/取消/语法/结构错误来源。项目默认npm test包含5项运行行为与4项边界回归，共9项，其中删除测试覆盖版本冲突、成功移除、重复删除与总数变化；单独运行本文件仅用于定位，不把重复运行累加为更多覆盖。

类型实验有2项合法正例和10项必须被拒绝的反例，使用真实编译器API，不执行危险代码，也不在业务实现加忽略指令。多文件实验展示真实format.js与其format.d.ts、主题接口、模块增强与消费者；编译后复制实际JS实现，再运行验证，避免只有声明没有实现。

在博客源码仓库还可运行：

```sh
node lessons/verify-docs.mjs
```

该命令读取仓库docs/view/learning/typescript所有ts代码块，按严格项目选项编译并逐个运行，将已声明的项目模块导入接到真实src。可用第一个参数传其他Markdown目录。独立下载包不含课程Markdown，不必运行此项；它是文档作者的校验入口。代码块自带完整变量，纯声明块只验证不伪装成有实现的调用。

所有临时实验文件放lessons/.review-*并结束清理，不访问真实网络、磁盘业务数据库或密钥。

工作区实验另在`lessons/workspace`执行`npm ci`建立三个本地包链接，再回项目根执行`node lessons/workspace.mjs`。它严格编译并运行web/api两个消费者，验证公开exports的类型入口与真实JS入口一致，不使用跨目录私有源码导入。此实验有独立锁文件，下载打包时排除它的node_modules和dist。
