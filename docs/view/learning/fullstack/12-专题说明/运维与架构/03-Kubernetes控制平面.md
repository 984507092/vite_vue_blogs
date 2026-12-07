---
title: Kubernetes 控制平面
description: 理解 API Server、etcd、调度器与控制器如何把声明状态逐步协调为实际工作负载。
track: fullstack
stage: 12-专题说明
order: 3
date: 2026-12-07
sources:
  - https://kubernetes.io/docs/concepts/overview/components/
  - https://kubernetes.io/docs/concepts/architecture/controller/
  - https://kubernetes.io/docs/concepts/containers/cri/
  - https://kubernetes.io/docs/concepts/overview/working-with-objects/
---

# Kubernetes 控制平面

本专题目标是解释提交一个 Deployment 之后，哪些组件参与让 Pod 真正运行。前置是 Docker 镜像、网络、健康检查和多副本概念。Kubernetes 适合管理多个节点上的工作负载，但不会替应用自动设计事务、权限与备份；初学 WorkspaceHub 无需先搭建生产集群。

![Kubernetes：声明、控制循环与运行实例](/fullstack/k8s-control.svg)

[打开完整流程图](/fullstack/k8s-control.svg)

## 先理解声明与协调

命令式操作强调“现在创建两个进程”，声明式配置强调“我希望长期保持两个可用副本”。控制器反复比较期望状态与观察状态，发现差异后采取动作，再继续观察。这个协调循环允许系统在部分故障后逐步收敛，而不是一次命令成功就保证永远正常。

对象的 `spec` 通常描述期望，`status` 反映系统观察。API 请求成功意味着对象被接受，不意味着镜像已经拉取、Pod 已经就绪或业务能够访问。`kubectl apply` 的成功输出只是验收的开始。

## 各组件的责任

`kube-apiserver` 是集群 API 入口，处理认证、授权、准入与对象读写等流程；客户端和多数控制组件通过它交互。`etcd` 保存集群状态，是一致性键值存储，包含敏感对象，应严格限制访问并独立备份。它不是 WorkspaceHub 的业务数据库，应用数据仍由 PostgreSQL 等系统负责。

`kube-scheduler` 观察未绑定节点的 Pod，根据资源请求、约束与策略选择节点。它负责选位置，不亲自拉镜像或启动容器。`kube-controller-manager` 运行多类控制器，例如副本与节点相关协调。云环境还可能有 `cloud-controller-manager` 与云 API 集成，具体部署由平台决定。

```text
kubectl / 自动交付系统
           │
           ▼
    kube-apiserver ───── etcd（集群状态）
       ▲        ▲
       │        │
   scheduler  controllers
       │ 选择节点 / 创建与协调对象
       ▼
    节点 kubelet ── CRI ── containerd 等运行时
           │
           ▼
     Pod 内的容器进程（共享所在节点的内核）
```

图中箭头简化了经 API 观察和写回状态的过程，不表示调度器直接命令运行时。节点上的 `kubelet` 使分配给该节点的 Pod 按约定运行，并报告状态。网络代理与插件承担 Service 转发和 Pod 联通，具体实现会因集群网络方案不同而变化。

## 运行时与附加组件别混在一起

现代 Kubernetes 通过 CRI 与兼容的容器运行时通信，常见选择是 containerd 或 CRI-O。Docker Engine 并非 Kubernetes 内置直接支持的 CRI 实现；过去的 dockershim 已移除，若使用 Docker Engine，需要额外兼容适配等明确方案。使用 Docker 构建的兼容镜像仍可由这些运行时运行，构建工具与节点运行时不是同一概念。

CoreDNS 常作为集群 DNS 附加组件部署，负责服务发现中的名称解析，它不属于 API Server、etcd、scheduler 等控制平面核心组件。Ingress controller、监控和日志系统也通常是需要另外部署与维护的组件，不能因为看见 Kubernetes 标志就假定已经具备。

## 故障的影响取决于位置

控制平面短时不可用时，节点上已运行的工作负载可能继续服务，但新建、调度、扩缩容与状态协调会受影响。这不是所有场景下的可用性保证，服务还依赖 DNS、网络、存储和节点健康。节点失联后，控制器的替换需要检测、调度与存储条件，不能承诺瞬间无损迁移。

多控制平面和 etcd 高可用降低部分单点风险，但需要法定多数、网络稳定、证书轮换和恢复演练。托管集群可以转移部分控制平面责任，不会自动替应用完成权限、容量或数据恢复设计。

## API 也是需要保护的系统

认证确认客户端身份，授权决定该身份能操作哪些资源，准入规则进一步检查或约束提交对象。命名空间便于隔离名称和配额，却不是自动完成网络与安全隔离；业务发布身份只应具有必要范围的权限，不把集群管理员凭据交给每条 CI 流程。

对象更新还涉及并发与所有权。多个自动化系统同时改同一字段，可能互相覆盖或产生冲突；应明确谁管理镜像、谁管理副本与策略，并保留声明源。手工修改暂时生效后，控制器或下次发布可能把它改回，因此应把长期修复写回受版本管理的配置。删除对象也可能等待 finalizer 完成清理，不能看到 Terminating 就随意强制移除保护逻辑。

## 沙盒观察与验收

在自己新建的本地测试集群中，先用 `kubectl config current-context` 核对目标，再执行只读的 `kubectl get nodes`、`kubectl get pods -n kube-system` 和 `kubectl get events -A --sort-by=.metadata.creationTimestamp`。观察哪些是控制组件、哪些是 DNS 与网络附加组件；托管平台可能隐藏部分控制平面资源，应以平台说明为准。

验收画出提交 Deployment 到容器运行的责任链，解释 API 成功但 Pod Pending 的至少两个原因，并指出 etcd 备份与 PostgreSQL 备份的区别。还需说明某个控制器反复重建资源时，应从声明与事件追查，而不是持续手工删除实例。本文没有创建、删除或修改你的任何集群资源，所有实验都需要独立沙盒和已核对的 context。

官方参考：[集群组件](https://kubernetes.io/docs/concepts/overview/components/)、[控制器](https://kubernetes.io/docs/concepts/architecture/controller/)、[CRI](https://kubernetes.io/docs/concepts/containers/cri/)、[对象模型](https://kubernetes.io/docs/concepts/overview/working-with-objects/)。
