# Prisma 7 独立实验

此目录有自己的 package.json 和锁文件，不改变上层知识库依赖。

```sh
npm ci
npm run migrate
npm test
```

固定 Prisma CLI/Client/SQLite adapter 为 7.10.1，Node24。当前 npm 的安装脚本安全策略可能拦截引擎与原生SQLite驱动，清单显式批准固定版本 prisma、@prisma/engines、better-sqlite3。若你的npm提示这些脚本仍未执行，先审查提示，针对这三个已锁定包运行 `npm rebuild prisma @prisma/engines better-sqlite3`，不要批准所有未知包。

`migrate` 先创建空SQLite文件（减少Windows首次不存在文件时schema engine的含糊错误），再部署包内已有迁移；更改schema后用 `npm run migrate:dev -- --name descriptive-change` 生成并检查新迁移。不要为修复迁移失败删除真实数据。

`npm test` 重新生成 ESM Prisma Client、严格TypeScript编译并使用真实文件库验证创建+审计同事务、Bob不可读取Alice记录、抛错回滚无残留，最后清理本次随机id的数据。出现表不存在先核对 migrate、工作目录和 lesson.db 路径，不是客户端生成失败。

本实验不连接生产服务器，数据源固定本地lesson.db；生产服务通过服务器环境配置连接和凭证。生成目录、dist、node_modules和数据库均不提交，不打入下载包。
