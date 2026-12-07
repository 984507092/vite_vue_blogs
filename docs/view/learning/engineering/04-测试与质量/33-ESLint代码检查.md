---
title: ESLint代码检查：语法树、规则与失败门禁
description: 在独立纯JavaScript工程中使用flat config，理解静态规则、检查范围、自动修复和退出码。
track: engineering
stage: 04-测试与质量
order: 33
date: 2026-12-07
sources:
  - https://eslint.org/docs/latest/use/configure/configuration-files
  - https://eslint.org/docs/latest/use/command-line-interface
  - https://eslint.org/docs/latest/use/core-concepts/
---

# ESLint代码检查：语法树、规则与失败门禁

## 先确定检查的对象

前置是JavaScript模块、AST与npm脚本。ESLint读取文件、解析语法树、分析作用域，再让启用的规则检查节点或引用关系；结果包含文件、位置、规则编号和严重程度。它适合发现未声明变量、无用绑定和团队明确禁止的写法，不会证明业务结果正确，也不会代替类型检查或浏览器测试。

规则只约束被发现且未被忽略的文件。检查命令成功前，先问实际检查了什么；把源码全部排除后得到零错误，没有质量意义。本课从纯JS开始，不假定已经安装Vue处理器或TypeScript解析器。

## 创建独立练习目录

以下操作在博客仓库之外的新目录执行。现有`engineering-workspace`与`build-tool-lab`没有配置本课工具；这些命令是新增练习，不是已有示例的验证记录。使用Node.js 24，并保留安装生成的`package-lock.json`。

```sh
mkdir eslint-lab
cd eslint-lab
npm init -y
npm pkg set type=module
npm install --save-dev --save-exact eslint @eslint/js
npm pkg set "scripts.lint=eslint src --max-warnings 0"
mkdir src
```

这里用本地开发依赖提供CLI。`npm run lint`从本工程查找命令，避免全局版本与项目配置不一致；新安装记录精确版本，复现已有练习时使用`npm ci`。若当前版本要求不同Node环境，按安装错误和对应[入门说明](https://eslint.org/docs/latest/use/getting-started)核对，不忽略引擎检查继续猜测。

## 编写flat config

在根目录保存`eslint.config.mjs`：

```js
import js from '@eslint/js'

export default [
  { ignores: ['dist/**', 'coverage/**'] },
  {
    ...js.configs.recommended,
    files: ['src/**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
    },
    rules: {
      ...js.configs.recommended.rules,
      eqeqeq: 'error',
    },
  },
]
```

配置数组按照顺序匹配和合并。这里第一项只包含忽略范围，第二项将官方推荐规则限定到`src`中的JS文件，再增加严格相等规则。`files`匹配输入，`rules`定义诊断政策，解析器及语言选项决定怎样理解语法；它们不是同一个开关。

`ecmaVersion`允许解析相应语法，不会补齐运行环境API。本例没有使用`window`或`process`；若课程改为浏览器或Node程序，应按实际宿主声明所需globals。不要为了消除`no-undef`就把所有名字都设为全局，否则拼写错误也会失去检查。

flat config与旧式`.eslintrc`有不同的发现和合并机制，不能把旧字段原样粘入新文件。配置本身由Node加载，语法错误或导入失败会使检查在规则运行前终止。详细语义见[配置文件](https://eslint.org/docs/latest/use/configure/configuration-files)。

## 用正反结果确认规则生效

保存`src/sum.js`：

```js
export function sum(left, right) {
  return left + right
}
```

运行`npm run lint`应退出零。然后把文件临时改成：

```js
export function sum(left, right) {
  const unused = 1
  if (left == null) return right
  return missing + right
}
```

再次运行应报告未使用绑定、`eqeqeq`和未声明变量，并返回非零退出码。修复时恢复第一个版本，重新运行检查。这个过程证明当前规则能拒绝对应反例；无需为了让示例绿色而关闭三条规则。

```sh
npm run lint
npm exec eslint -- --print-config src/sum.js
npm exec eslint -- src --fix
npm run lint
```

`--print-config`展示目标文件最终生效配置，适合定位“为什么这条规则没运行”。`--fix`只应用工具能安全表达的修复；未声明变量没有可靠的自动业务答案，仍需手动修改。运行修复后查看差异，再重新检查与测试，不能把“命令修改了文件”当作“语义已正确”。

## 严重程度与门禁

`off`关闭规则，`warn`报告警告，`error`使普通检查失败。本例加`--max-warnings 0`，因此新增警告也阻断门禁。退出码由CLI约定，常见的检查错误与配置执行失败需要分开排查，参考[命令行接口](https://eslint.org/docs/latest/use/command-line-interface)。

ESLint偏向程序结构和可疑行为，Prettier负责稳定排版。若同时启用大量缩进、引号等格式规则，两个工具可能来回改写；应明确由谁负责格式，并在需要时关闭冲突规则。把所有格式化都放进ESLint并不是本课的前置要求。

## 故障路径与成本

出现“未找到配置”时核对工作目录、文件名和CLI版本；没有发现文件时检查`src`是否存在、扩展名与glob是否匹配。语法无法解析时先确认输入语言，Vue模板和TS类型语法需要对应生态配置，不能从本例推导已支持它们。

本地编辑器没有提示时，先在终端运行相同命令，再检查编辑器是否使用本地ESLint及正确工作目录。只有编辑器绿线，没有命令退出码，不能作为CI门禁。

规则越多不一定越有效。引入新规则应说明能发现哪类缺陷、误报怎样处理、存量代码如何迁移；先修实际问题，再收紧政策。不要一次给大量文件添加disable注释掩盖失效范围。

## 练习与验收

1. 保留一个纯JS函数，分别制造未声明名称与宽松相等，记录规则编号、位置和退出码。
2. 对同一文件打印最终配置，解释匹配顺序、忽略范围和推荐规则的来源。
3. 加一项行为单测，说明它能发现的错误与ESLint能够发现的错误各是什么。

验收提交Node和本地工具版本、锁文件、配置、正反运行结果及修复差异。通过标准是同一份源码能重复检查，反例能失败，恢复后重新通过；不是编辑器截图没有红线。

[上一阶段](../03-编译与样式/index.md) · [下一课](./34-Prettier代码格式化.md) · [阶段目录](./index.md)
