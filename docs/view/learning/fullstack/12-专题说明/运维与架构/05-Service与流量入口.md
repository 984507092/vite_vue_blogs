---
title: Service 与流量入口
description: 从 Pod 地址变化出发理解 Service、DNS、Ingress controller 与 Gateway API 的分工。
track: fullstack
stage: 12-专题说明
order: 5
date: 2026-12-07
sources:
  - https://kubernetes.io/docs/concepts/services-networking/service/
  - https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/
  - https://kubernetes.io/docs/concepts/services-networking/ingress/
  - https://kubernetes.io/docs/concepts/services-networking/gateway/
---

# Service 与流量入口

<MechanismDiagram id="fullstack-k8s-service-path" title="Kubernetes流量：入口、Service与就绪端点" />

**读图：** 集群外请求需要已部署的入口控制器或其他暴露方式，Ingress 资源本身只描述规则。入口代理根据配置访问 Service，Service 的虚拟地址和端点由集群控制与网络实现协作处理，流量才抵达可服务 Pod。DNS 负责名称发现，转发由网络数据平面完成；不是每次请求都查询 API Server，也不是 kube-proxy 负责启动或重启容器。

目标是把外部用户请求准确送到健康的 WorkspaceHub API，并解释沿路每一层责任。前置是 Pod、Deployment、HTTP 路径与反向代理。示例只用于自己的 Kubernetes 沙盒，公网地址、DNS、TLS 证书与入口控制器都需要平台另外准备，不会因创建 Service 自动完成。

## 不依赖临时 Pod 地址

Pod 替换后 IP 可能变化，调用者不应把某个 Pod IP 写死。Service 为一组后端提供稳定发现入口，典型 ClusterIP Service 根据 selector 找到符合条件的 Pod，由 EndpointSlice 等对象描述端点，数据平面再把流量转发到合适后端。

```yaml
apiVersion: v1
kind: Service
metadata:
  name: workspacehub-api
  namespace: wh-sandbox
spec:
  type: ClusterIP
  selector:
    app: workspacehub-api
  ports:
    - name: http
      port: 80
      targetPort: http
```

这里 `port: 80` 是 Service 端口，`targetPort: http` 引用 Pod 容器名为 `http` 的端口；此前模板应将该名称映射到 3100。selector 拼错时，Service 对象仍可创建但没有正确后端。`containerPort`、Service 端口和公网入口端口是三个概念，数字相同不是必要条件。

## DNS 发现和网络转发不同

同一命名空间内可通过 `workspacehub-api` 解析服务，跨命名空间可使用带命名空间的名称，完整域名还受集群域配置影响。CoreDNS 常提供这种集群 DNS 能力，它属于附加组件。DNS 解析成功只证明名称获得了地址，不证明后端就绪、端口监听或网络策略允许流量。

Service 数据平面常由 kube-proxy 配合内核转发实现，也可能由其他网络方案替代；不能假定每个请求都经过一个独立的“Service 进程”。ClusterIP 默认面向集群内部。NodePort 在节点暴露端口，LoadBalancer 通常依赖云或本地实现创建外部负载均衡器，裸集群没有对应实现时可能一直等待外部地址。

## Ingress 是规则，控制器才执行

Ingress 对象描述基于主机名和 HTTP 路径的入口路由，需要已经安装且匹配 IngressClass 的 controller 才会生效。不同 controller 的扩展注解与行为可能不同，不能把某一家实现的参数当作 Kubernetes 通用能力。

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: workspacehub
  namespace: wh-sandbox
spec:
  ingressClassName: sandbox-controller
  rules:
    - host: workspacehub.test
      http:
        paths:
          - path: /api
            pathType: Prefix
            backend:
              service:
                name: workspacehub-api
                port:
                  number: 80
```

`sandbox-controller` 必须替换为沙盒实际存在的 class，域名也需要在测试环境解析到正确入口。这份规则保留 `/api` 前缀，并未配置路径重写。不要假设每个 controller 都默认去掉前缀，否则请求可能到达错误的后端路由。

## Gateway API 是另一种能力选择

Gateway API 通过 GatewayClass、Gateway、HTTPRoute 等资源更明确地区分基础设施管理与应用路由责任，并提供更丰富的路由模型。采用它仍需要匹配的实现及相应资源定义，不能只提交 HTTPRoute 就期待流量到达。Ingress 仍可用于已有环境；新项目应结合平台支持与所需能力评估，而不是把某一方案描述成必选或所有旧方案必须立即替换。

TLS 可以在入口终止，也可按需求继续加密到后端。证书放入 Secret 不代表自动轮换、权限最小化或静态加密已经完成。入口透传的身份与转发头同样需要可信代理边界，应用不能把任意客户端头当作认证结果。

## 流量可达与业务安全分别验收

Service 选择健康端点不意味着每个请求都重新选择连接。HTTP keep-alive、WebSocket 与 SSE 可能持续绑定既有连接，因此新副本加入后流量不一定立即均匀。Pod 摘流也有传播与连接排空过程，长连接客户端应具备重连能力；入口的连接和读取超时要与应用契约一致。

网络策略可限制允许的入站与出站路径，但需要支持它的网络实现，且规则必须覆盖 DNS、数据库及遥测等必要依赖。不能把创建命名空间或 Service 当成网络隔离已经生效。即使网络只允许 API 访问数据库，应用仍要校验租户和资源权限，网络边界不能替代业务授权。

公开入口还应有受控请求体大小、速率与超时，避免文件上传和昂贵检索耗尽共享资源。健康端点是否公开要依据平台需要决定，诊断端点、指标与管理接口不应因为通配路由而意外暴露。入口高可用也要检查控制器副本、外部负载均衡和证书依赖，不能只确认后端 API 有两个 Pod。

## 按路径分层验收

在独立沙盒依次检查 Pod Ready、Service selector、EndpointSlice、集群 DNS、入口 class、控制器事件与外部 DNS。只读命令可用 `kubectl -n wh-sandbox get service,endpointslice,ingress`。无后端、连接拒绝、入口 404 和应用 404 是不同问题，应结合状态与日志定位。

练习故意给自己的 Service 写错 selector，再修正，比较端点和请求结果。验收交付“浏览器→入口实现→Service→Ready Pod”的路径图，标明协议、端口、TLS 与权限边界，并证明未知 API 不会被前端 HTML 回退掩盖。公网访问、证书续期和多节点网络仍需在相应环境单独验证。

官方参考：[Service](https://kubernetes.io/docs/concepts/services-networking/service/)、[服务 DNS](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/)、[Ingress](https://kubernetes.io/docs/concepts/services-networking/ingress/)、[Gateway API](https://kubernetes.io/docs/concepts/services-networking/gateway/)。
