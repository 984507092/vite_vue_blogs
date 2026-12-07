---
title: Nginx 反向代理
description: 将 Vue 静态页面与 Node API 汇入同一入口，理解路径转发、超时和可信代理。
track: fullstack
stage: 07-部署与交付
order: 6
date: 2026-12-07
sources:
  - https://nginx.org/en/docs/http/ngx_http_proxy_module.html
  - https://nginx.org/en/docs/http/ngx_http_core_module.html
  - https://nginx.org/en/docs/http/websocket.html
---

# Nginx 反向代理

<MechanismDiagram id="ops-reverse-proxy" title="反向代理与应用监听边界" />

**读图：** 客户端通过域名连接 Nginx，代理按 server/location 选择静态文件或上游服务。应用端口可仅监听回环或受限网络，由代理负责公开入口；代理到上游的网络边界与 TLS 终止位置需要实际配置。响应沿原链路返回。转发地址和用户身份不能直接相信任意客户端头，只有可信代理生成或清洗后的信息才可按配置使用。

本课目标是让浏览器通过一个站点访问 Vue 3 页面和 WorkspaceHub API。前置是理解 HTTP 路径、端口与容器网络。以下配置面向自己的 Nginx 沙盒，假定前端已构建到 `/usr/share/nginx/html`，API 在同一网络中监听 `api:3100`；域名与证书的正式申请不属于这段配置已经完成的事项。

## 一个入口，两条请求路径

反向代理代表服务端接收请求，再向上游服务发起请求。浏览器只认识公共入口，内部 API 地址可以变化。Nginx 同时擅长发送静态文件，因此 `/assets/` 可以直接读磁盘，`/api/` 转给 Node.js。把前后端放在同源入口还能简化浏览器跨域配置，但身份认证、CSRF 与授权仍需由完整安全设计处理。

```nginx
server {
    listen 8080;
    server_name localhost;
    root /usr/share/nginx/html;

    location /api/ {
        proxy_pass http://api:3100;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_connect_timeout 3s;
        proxy_read_timeout 30s;
    }

    location /assets/ {
        try_files $uri =404;
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

这里 `proxy_pass` 没有附加 URI，因此 `/api/tasks` 仍以 `/api/tasks` 到达上游。若写成带尾部 `/` 的 URI 形式，匹配前缀的替换规则会改变路径，应先弄清目标 API 是否包含 `/api`。路径转错可能表现为后端 404，与后端进程未启动是两回事。

## SPA 回退有范围

Vue Router 的历史路由可能让用户刷新 `/workspaces/42/tasks`。这个路径不是磁盘文件，需要回退到 `index.html` 交给客户端路由。但 API 的 404 必须保留为 API 404，缺失的 JavaScript 文件也应返回真正的 404。若所有路径都回退 HTML，浏览器会把页面当作脚本解析，出现难以直观定位的语法错误。

验证先执行沙盒内的 `nginx -t`，语法通过后再加载配置。分别请求 `/`、前端深层路径、存在的 API、未知 API 和缺失资源。预期页面与深层路径得到 HTML，API 得到 JSON，未知 API 仍保留上游错误，缺失资源返回 404。通过代理得到成功结果后，还应核对后端版本，避免缓存或旧实例造成误判。

## 超时和身份头都需要边界

连接超时限制连接上游的等待；读取超时约束相邻读取操作间的等待，不是一个万能的总请求时长。文件导出、SSE 和 WebSocket 有不同需求，应按路径单独设计。SSE 往往需要关闭代理缓冲并定期发送心跳，WebSocket 需要处理升级头，不能靠无限放大所有接口超时解决。

`X-Forwarded-For` 可以保留访问链，但客户端也能自行发送同名头。Node 只应信任受控代理来源和约定跳数，不能把任意最左侧值直接当作审计身份。代理还可能泄露查询串和授权信息，访问日志应与脱敏规则共同设计。请求体大小也应按上传场景限定，避免默认限制与业务预期不一致。

缓存策略要区分带内容哈希的资源与入口页面。旧的入口页面可能引用已经删除的新旧资源组合，发布时保留合理资源窗口，并让入口及时更新。受身份影响的 API 响应默认不能共享缓存，否则代理层也可能造成跨用户数据泄漏。

## 练习与验收

在沙盒制造错误的尾部斜杠配置，记录上游实际收到的路径，再恢复正确配置。给 API 增加一个两秒响应，调整单独路径的读取超时，比较 200 与超时错误。验收交付请求路径表、`nginx -t` 结果和五类请求的状态及内容类型。能区分客户端错误、代理 502/504、应用错误，并说明公开入口与内部地址之间的关系，才算接通完整链路。

官方参考：[HTTP 代理模块](https://nginx.org/en/docs/http/ngx_http_proxy_module.html)、[核心模块与 try_files](https://nginx.org/en/docs/http/ngx_http_core_module.html)、[WebSocket 代理](https://nginx.org/en/docs/http/websocket.html)。
