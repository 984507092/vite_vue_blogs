---
title: Prettier代码格式化：解析打印、统一配置与检查模式
description: 用独立工程区分格式检查与写入，理解稳定排版、忽略范围以及与ESLint的冲突边界。
track: engineering
stage: 04-测试与质量
order: 34
date: 2026-12-07
sources:
  - https://prettier.io/docs/install
  - https://prettier.io/docs/cli
  - https://prettier.io/docs/integrating-with-linters
  - https://prettier.io/docs/configuration
---

# Prettier代码格式化：解析打印、统一配置与检查模式

## 格式化为什么能保持稳定

前置是AST、npm脚本与ESLint职责。Prettier先按语言解析代码，再根据语法结构与配置重新打印文本；输入中原有的许多缩进与换行会被忽略。因此它适合统一机械排版，让审查更集中于行为变化。

相同版本、配置、输入和解析环境应产生一致输出。格式化不是压缩，也不检查业务逻辑；一个格式漂亮的错误函数仍会错误。解析失败时工具无法可靠重打印，应先修复语法，而不是强行写入。

## 在新目录建立实验

以下是博客仓库之外的独立练习，不修改现有示例依赖，也不代表现有教学包已经配置Prettier。使用Node.js 24，首次安装后保留精确版本及锁文件。

```sh
mkdir prettier-lab
cd prettier-lab
npm init -y
npm install --save-dev --save-exact prettier
npm pkg set "scripts.format=prettier . --write"
npm pkg set "scripts.format:check=prettier . --check"
mkdir src
```

本地CLI与编辑器应读取同一依赖。直接运行未安装的`npx prettier`可能临时下载版本，导致排版差异；先安装，再使用`npm run`脚本。配置与版本共同影响结果，团队升级时应单独审查整批格式差异。见[安装说明](https://prettier.io/docs/install)。

## 提供明确的配置和忽略范围

保存根`.prettierrc.json`：

```json
{
  "singleQuote": true,
  "semi": false,
  "trailingComma": "all",
  "printWidth": 80
}
```

再保存`.prettierignore`：

```text
node_modules/
dist/
coverage/
playwright-report/
test-results/
```

`printWidth`是排版目标，不保证每一行严格小于80个字符；某些字符串或不能安全拆分的结构仍会更长。不要把它当作与程序无关的硬截断器。配置发现规则见[配置文件](https://prettier.io/docs/configuration)。

忽略产物是为了避免生成文件被二次改写、结果无法从源码重建。若引入专门格式插件，应把插件及版本放进本地依赖，并确认支持对应文件。能处理JS，不等于所有自定义模板都能直接格式化。

## 对照check与write

保存`src/message.js`，故意混用空格与引号：

```js
export function greet(name){return "hello, "+name}
```

按顺序执行：

```sh
npm run format:check
npm run format
npm run format:check
```

第一次检查应报告有文件不符合格式并非零退出；它不会改写文件。`format`写入格式化文本，最后一次检查应通过。由于扫描根目录，第一次还可能指出`package.json`等文件，不能把输出误读为只检查了JS。

格式化后，目标函数通常呈现为：

```js
export function greet(name) {
  return 'hello, ' + name
}
```

再运行一次`npm run format`，文件内容应不再变化。这是幂等性的观察，前提是工具版本、配置与输入没有改变。保留第一次格式化前后的差异，比单看“formatted”日志更能说明修改范围。

`--check`适合CI中的只读门禁，`--write`适合开发时主动修复。不要让CI自动重写文件却继续发布未审查结果。CLI还区分格式不一致与工具自身故障，定位时保留错误信息和退出码，见[CLI说明](https://prettier.io/docs/cli)。

## 与ESLint怎样分工

ESLint分析可疑程序行为和团队规则，Prettier决定排版。应先让两者关注各自职责；如果ESLint共享配置包含格式规则，可使用`eslint-config-prettier`关闭冲突项，并将其放到需要覆盖的配置之后。

它只关闭冲突规则，不会运行Prettier。下面是已经完成上一课ESLint安装后的可选接法，不能直接拿到只有Prettier的目录运行：

```sh
npm install --save-dev --save-exact eslint-config-prettier
```

在既有`eslint.config.mjs`中导入`eslint-config-prettier/flat`，将该配置追加到数组末尾，并保留自己的行为规则。不要同时让两个修复器以不同政策反复修改缩进和引号。官方解释见[与Linters集成](https://prettier.io/docs/integrating-with-linters)。

格式门禁与静态检查都通过后，仍需要测试行为。不能因为Prettier不报告未使用变量，就认为工具失效；这不是它承担的检查。

## 常见失败与协作成本

编辑器与终端格式不同，先检查本地版本、配置发现位置、解析器与编辑器默认formatter。不要只修改个人全局配置，让同事和CI继续使用另一套政策。

持续出现海量格式差异时，先看换行符与版本升级，再判断是否混进生成产物。整体格式迁移应独立于功能修改，减少审查时的重要行为变化被淹没。

忽略规则过宽也会造成假绿；给新目录补文件后，应确认检查确实发现它。一次性格式化后仍保留持续的check，才能发现后续偏离。

## 练习与验收

1. 对同一文件完成“check失败、write修改、check通过”，比较每步是否修改磁盘内容。
2. 连续格式化两次，确认第二次没有文本差异；再有意改配置，解释为何结果可以变化。
3. 在副本里加入未声明变量，验证格式检查仍可能通过，并说明应由哪项门禁负责。

验收交付本地版本、配置、忽略范围、锁文件和前后差异。能够解释格式一致、静态规则通过与行为正确之间的关系，不以“自动美化”代替验证。

[上一课](./33-ESLint代码检查.md) · [下一课](./35-Husky提交钩子.md) · [阶段目录](./index.md)
