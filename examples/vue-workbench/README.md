# Vue Workbench

Vue 3 + TypeScript + Vite + Pinia + Router 的独立教学项目，配套 65 个 Vue 单点课程。Node.js >=22.12。固定依赖与锁文件随源码保存，不修改宿主博客依赖。

## 运行

```sh
npm ci
npm test
npm run typecheck
npm run check:lessons
npm run build
npm run dev
```

预览产物运行 npm run preview。使用 hash 路由；子目录部署按实际路径设置 Vite base。

## 三个完整模块

- 教学后台：Pinia 模拟角色、统一权限矩阵、菜单过滤、按钮控制、管理员动态路由及降级移除。
- 动态表单：三种受控字段、编辑、增删、原生拖动与按钮排序、Schema 导入校验、实时预览与值校验。
- 工作流：节点标题与增删、连线分支、SVG 图与文字替代、结构校验、批准/拒绝两路径模拟执行。

## 边界

角色是本地演示，无真实认证与服务器授权；数据刷新重置，无数据库。字段模型不是完整 JSON Schema；流程不是 BPMN 引擎，无真实外部审批、任务调度和任意代码执行。图形画布没有生产级拖动节点和缩放。前端权限不能保护真实 API。

lessons/ 中 .vue 例子可替换 src/App.vue 独立浏览；check:lessons 实际解析、编译模板脚本样式，.mjs 例子用 Node 真正运行断言。SFC 编译不等浏览器交互验收，TS 转译不等完整类型检查。项目自身另有严格 vue-tsc。

## 本次验证

2026-12-04：7 个真实 Vitest 测试通过，包含领域、动态表单交互及路由撤权；vue-tsc 和 Vite 构建通过。另已在本地浏览器验证管理员菜单与路由、降级撤权、表单空值错误和填写提交、动态新增字段、工作流批准与拒绝路径，控制台无错误。键盘全流程、窄屏画布、原生拖拽、真实接口和目标部署仍需分别验收。
