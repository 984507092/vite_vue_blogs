# React + TypeScript 个人知识清单

这是从零基础课程配套的完整客户端示例：添加知识点、完成切换、删除、搜索、状态筛选和 localStorage 保存。无后端、登录或云同步；数据仅属于当前浏览器站点。版本在 2026-12-04 从 npm 官方注册表核对并固定，原课程日期与导入检查日期分开记录。

## 运行

需要 Node.js >=22.18，建议满足条件且仍受支持的 LTS。解压后进入 react-knowledge-list：

```sh
npm install
npm test
npm run check
npm run dev
```

保存首次安装生成的 package-lock.json，后续还原可用 npm ci。测试使用 Node 的 TypeScript 语法剥离，只检查纯数据逻辑；不是浏览器交互或存储故障实测。

## 构建

```sh
npm run build
npm run preview
```

部署 dist/。若站点不位于域名根目录，使用 npm run build -- --base=/你的目录/；脚本最终会把 base 参数传给 Vite。实际构建与预览结果以执行输出为准。

## 阅读顺序

src/types.ts → src/model.ts → src/storage.ts → src/App.tsx → src/main.tsx → src/styles.css。

loadItems 只读初始数据；加载失败时阻止自动写入，避免静默覆盖旧值。重置会要求用户确认。saveItems 返回错误信息，让页面继续显示当前内存中的修改。

配套课程路径：/view/learning/react/02-项目实战/。

## 本次核对

2026-12-04，Node 24.18.0：npm test 的 5 个纯数据测试通过；相同源码在临时隔离目录安装固定依赖后执行 npm run check，通过。未在本次导入中启动项目服务或执行浏览器验收，构建由站点维护者统一安排。
