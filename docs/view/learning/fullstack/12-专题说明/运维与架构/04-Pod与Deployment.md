---
title: Pod 与 Deployment
description: 区分容器、Pod、副本和控制器，使用最小 Deployment 理解身份、替换与故障状态。
track: fullstack
stage: 12-专题说明
order: 4
date: 2026-12-07
sources:
  - https://kubernetes.io/docs/concepts/workloads/pods/
  - https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/
  - https://kubernetes.io/docs/concepts/workloads/controllers/deployment/
  - https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/
---

# Pod 与 Deployment

<MechanismDiagram id="fullstack-k8s-rollout" title="Deployment：副本协调、就绪与退出" />

**读图：** 更新 Deployment 的 Pod 模板后，控制器通过 ReplicaSet 协调新旧副本。新 Pod 调度与容器启动后仍需满足就绪条件，才具备接流量资格；startup probe 和 liveness probe 解决的则是启动与存活问题。旧实例退出期间要处理端点传播与在途请求，应用保持兼容并在期限内清理。滚动成功不验证数据库迁移或业务正确性，仍需发布后验收。

目标是认识 Kubernetes 管理应用的最小调度单位与长期控制方式，前置是容器、控制平面和 Node.js 优雅退出。示例只描述独立沙盒中的无状态 WorkspaceHub API；PostgreSQL 不应随手复制成相同的 Deployment 后就被当作已完成持久化数据库方案。

## Pod 把共同生命周期放在一起

Pod 可以包含一个或多个紧密协作的容器，它们共享 Pod 网络环境，能够通过 `localhost` 通信，也可以共享显式挂载的卷。一个 Pod 通常承载一个应用实例；多个容器更适合确有共同生命周期的主进程与辅助进程，而不是把整个前后端和数据库都塞进一个 Pod。

Pod 被调度到一个节点，不能迁移为同一个 Pod 在另一个节点继续运行。节点故障后，控制器通常创建新的 Pod，名字、UID 和 IP 都可能变化。容器在同一个 Pod 内重启则不一定改变 Pod 身份。`emptyDir` 能跨该 Pod 内的容器重启保留内容，但 Pod 被移除后通常随之消失，不能当作持久数据库。

## Deployment 维护可替换副本

直接创建 Pod 适合实验，长期无状态服务通常交给 Deployment。Deployment 管理 ReplicaSet，ReplicaSet 再维护匹配标签的 Pod 数量。更新 Pod 模板会产生新的修订并逐步替换副本；只修改副本数则是伸缩，不等于发布新模板。

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: workspacehub-api
  namespace: wh-sandbox
spec:
  replicas: 2
  selector:
    matchLabels:
      app: workspacehub-api
  template:
    metadata:
      labels:
        app: workspacehub-api
    spec:
      containers:
        - name: api
          image: registry.example/workspacehub-api:lesson
          ports:
            - name: http
              containerPort: 3100
          env:
            - name: PORT
              value: "3100"
```

这里的镜像地址是示意，必须换成自己的测试集群可访问的已构建镜像；命名空间也需在独立沙盒中预先准备。示例尚未配置数据库秘密、探针与资源，因此不是完整可部署清单。`containerPort` 声明端口信息，不会让程序开始监听，也不会自动提供公网入口。

Deployment 的 selector 必须匹配模板标签，创建后不应随意改变；不同控制器也不能使用相互重叠的选择范围。否则可能争抢或误认 Pod。标签是控制关联的关键，不只是展示用的备注。

## 观察状态才能知道卡在哪里

在核对沙盒 context 后，可用 `kubectl -n wh-sandbox get deploy,rs,pods` 查看层级，再用 `describe pod` 查看调度与拉取事件，使用 `logs` 查看应用输出。`Pending` 可能与资源、调度约束或卷有关；`ImagePullBackOff` 指向镜像获取；`CrashLoopBackOff` 表示容器反复失败并退避，根因还要查看退出码与日志。

`Running` 只是一种生命周期阶段，不表示应用 Ready。`Completed` 适合正常结束的任务，但长期 API 进程结束通常不符合预期。Deployment 也不保证每时每刻都严格只有期望数量的 Pod，滚动策略会允许临时超额或一定不可用副本。

## 选择控制器要看状态语义

一次性数据处理更适合 Job，定时处理可用 CronJob；需要稳定网络身份和持久卷关系的工作负载可能考虑 StatefulSet。StatefulSet 只提供相应编排语义，不能自动完成 PostgreSQL 主从、备份、故障切换或数据一致性管理。服务能在容器启动，不等于已经具备集群化能力。

多副本 API 还要将会话、文件和任务状态放到正确位置，并保证数据库连接总量可控。若使用本地内存存储任务，两个 Pod 只会得到两份互不相同的数据。

## 模板是版本，实例是结果

修改 Pod 模板的镜像、环境或卷通常触发新的 ReplicaSet，但修改外部 ConfigMap 或 Secret 是否生效，取决于注入方式和应用读取方式。环境变量在进程创建时读取，不会因为配置对象更新就自动改变；卷内容更新也不表示应用已重新加载。发布流程应把配置版本与镜像版本一起记录，并选择明确的重启或热加载策略。

容器默认可能获得服务账户凭据，若应用不需要调用 Kubernetes API，应按平台策略禁用自动挂载，并设置普通用户、必要的文件权限和最小能力。它们减少误用范围，却不代替应用授权。镜像来源、拉取凭据和扫描也需要明确责任，不能把可运行当作可信来源的证明。

## 练习与验收

在独立集群使用自己的临时镜像，观察一个 Deployment 对应的 ReplicaSet 与两个 Pod。记录一个 Pod 的 UID，再只删除自己创建的这个沙盒 Pod，观察控制器创建新 UID 的替代者；整个操作前后都核对命名空间与资源名。再使用故意不存在的教学镜像，练习从事件定位拉取失败。

验收说明容器重启、Pod 替换与 Deployment 更新的区别，交付标签关系、状态解释及恢复观察。将发布模板与当前实际镜像逐一对照，确认没有因为浮动标签或节点缓存运行到另一份内容。不能只截一张 Running 列表宣布服务可用，最后还要通过正确入口核对版本与业务请求。

官方参考：[Pod](https://kubernetes.io/docs/concepts/workloads/pods/)、[Pod 生命周期](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/)、[Deployment](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)、[ReplicaSet](https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/)。
