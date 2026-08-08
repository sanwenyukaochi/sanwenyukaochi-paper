---
title: "Redis Stack Cluster Docker Compose 部署教程"
description: "使用 Docker Compose 在多台主机上部署 Redis Stack Cluster，涵盖节点配置、认证、集群创建、健康检查与常见问题排查。"
slug: "redis-stack-cluster-docker-compose"
author: "sanwenyukaochi"
date: 2026-08-08T10:00:00+08:00
draft: false
toc: true
tags: ["Redis", "Docker", "Docker Compose"]
categories: ["Tutorials"]
---

本文介绍如何使用 `redis/redis-stack-server` 镜像部署 Redis Stack Cluster 节点。配置仅通过环境变量传入，不覆盖镜像的默认 `command`，也不挂载 `redis.conf`。

## 1. 部署说明

`redis/redis-stack-server` 没有单独的 Cluster 镜像。普通 Redis Stack Server 在启用 `cluster-enabled yes` 后就是一个集群节点。

镜像默认执行 `/entrypoint.sh`，并自动完成以下工作：

- 使用 `/data` 作为数据目录；
- 关闭 protected mode；
- 以前台模式启动 Redis；
- 加载 Redis Compatibility、Search、TimeSeries、JSON、Bloom 和 Gears 模块；
- 将 `REDIS_ARGS` 追加到 `redis-server` 启动参数。

因此不要在 Compose 中设置 `command`，也不要重复添加 `--loadmodule`。

一个可用的 Redis Cluster 至少需要 3 个主节点。生产环境通常使用 3 主 3 从，共 6 个节点。本文的 Compose 文件描述单个节点，需要在各台主机上分别部署。

## 2. 网络要求

每个节点需要允许其他集群节点访问以下端口：

| 端口 | 用途 |
| --- | --- |
| `6379/tcp` | 客户端连接和节点数据访问 |
| `16379/tcp` | Cluster Bus，默认是 Redis 端口加 `10000` |

本文使用 `network_mode: host`，Redis 会直接使用宿主机网络。部署前应满足：

- 每个节点拥有固定且互相可达的 IP；
- 防火墙允许集群节点之间访问 6379 和 16379；
- 不要将这两个端口直接暴露到公网；
- 所有节点使用相同的 Redis 认证密码；
- 所有主机时间保持同步。

如果主机存在多张网卡、NAT 或内外网地址，应在 `REDIS_ARGS` 中额外设置：

```text
--cluster-announce-ip 实际可达IP
```

单网卡、无 NAT 且 Redis 能正确检测地址时可以省略。

## 3. 目录结构

每个节点使用以下目录结构：

```text
Redis-Cluster/
├── docker-compose.yaml
└── env/
    └── .env
```

## 4. 环境变量

创建 `env/.env`：

```dotenv
REDIS_PASSWORD=请替换为实际密码
REDIS_PORT=6379
```

注意事项：

- 所有节点必须使用相同密码；
- 不要将真实密码提交到 Git；
- `REDIS_ARGS` 会被镜像入口脚本进行 shell 参数展开，密码应避免空格及 `*`、`?`、`[` 等 shell 通配符；
- `.env` 位于 `env/` 子目录，不会被 Compose 自动发现，启动时必须通过 `--env-file env/.env` 显式指定。

建议将 `env/.env` 加入 `.gitignore`，并提供不含真实密码的 `env/.env.example`。

## 5. Docker Compose 配置

创建 `docker-compose.yaml`：

```yaml
name: Redis-Cluster

services:
  redis:
    container_name: Redis-Cluster
    image: redis/redis-stack-server:latest
    mem_limit: 700m
    environment:
      TZ: Asia/Shanghai
      REDIS_PASSWORD: ${REDIS_PASSWORD}
      REDIS_ARGS: >-
        --cluster-enabled yes
        --requirepass ${REDIS_PASSWORD}
        --masterauth ${REDIS_PASSWORD}
        --ignore-warnings ARM64-COW-BUG
    volumes:
      - redis-cluster-data:/data
    network_mode: host
    restart: unless-stopped
    healthcheck:
      test: ["CMD-SHELL", "REDISCLI_AUTH=\"$$REDIS_PASSWORD\" redis-cli -p \"${REDIS_PORT}\" ping | grep -q '^PONG$'"]
      interval: 10s
      timeout: 10s
      retries: 3
      start_period: 10s
    logging:
      driver: json-file
      options:
        max-size: 2m
        max-file: "2"

volumes:
  redis-cluster-data:
```

参数说明：

| 参数 | 作用 |
| --- | --- |
| `--cluster-enabled yes` | 启用 Redis Cluster，不能省略 |
| `--requirepass` | 设置客户端访问密码 |
| `--masterauth` | 副本节点连接主节点时使用的密码；计划使用副本时必须保留 |
| `--ignore-warnings ARM64-COW-BUG` | ARM64 环境下忽略相关内核警告；x86_64 或确认没有该问题时可以删除 |

以下参数使用 Redis 默认值，因此不需要显式配置：

| 配置 | 默认值 |
| --- | --- |
| Redis 端口 | `6379` |
| Cluster Bus 端口 | Redis 端口加 `10000`，即 `16379` |
| Cluster 配置文件 | `nodes.conf`，数据目录为 `/data` |
| 节点超时 | `15000` 毫秒 |
| announce 端口 | 自动使用 Redis 服务端口 |
| announce bus 端口 | 自动使用 Cluster Bus 端口 |

`REDIS_PASSWORD` 会注入容器供健康检查读取。健康检查中的 `$$REDIS_PASSWORD` 会被 Compose 转义为 `$REDIS_PASSWORD`，然后由容器内部 shell 展开。

`REDISCLI_AUTH` 比 `redis-cli -a` 更适合健康检查：密码不会作为 `redis-cli` 命令参数传递，也不会产生命令行密码警告。不过环境变量仍可被拥有 Docker 管理权限的用户查看，因此它不是 Docker Secret。

## 6. 校验并启动节点

进入 `Redis-Cluster` 目录后，先检查 Compose 配置：

```sh
docker compose --env-file env/.env -f docker-compose.yaml config --quiet
```

没有输出且退出码为 0 表示配置有效。然后启动节点：

```sh
docker compose --env-file env/.env -f docker-compose.yaml up -d
```

查看状态：

```sh
docker compose --env-file env/.env -f docker-compose.yaml ps
```

查看日志：

```sh
docker compose --env-file env/.env -f docker-compose.yaml logs -f redis
```

健康状态应最终变为 `healthy`。

如果修改了环境变量或健康检查，需要重新创建容器：

```sh
docker compose --env-file env/.env -f docker-compose.yaml up -d --force-recreate
```

## 7. 检查节点配置

进入容器：

```sh
docker exec -it Redis-Cluster sh
```

导出认证变量：

```sh
export REDISCLI_AUTH="$REDIS_PASSWORD"
```

检查连通性和模块：

```sh
redis-cli -p 6379 PING
redis-cli -p 6379 MODULE LIST
```

预期 `PING` 返回：

```text
PONG
```

检查最终生效配置：

```sh
redis-cli -p 6379 CONFIG GET \
  cluster-enabled \
  cluster-config-file \
  cluster-node-timeout \
  cluster-announce-ip \
  cluster-announce-port \
  cluster-announce-bus-port \
  port \
  dir
```

检查最终进程参数：

```sh
pid="$(pgrep -o redis-server)"
tr '\0' ' ' < "/proc/$pid/cmdline"
echo
```

退出容器：

```sh
unset REDISCLI_AUTH
exit
```

## 8. 创建 Redis Cluster

确保所有节点都已经启动，并且节点之间可以访问 6379 和 16379。

### 8.1 三主节点

以下示例创建 3 个主节点、没有副本的集群：

```sh
export REDISCLI_AUTH='实际密码'

redis-cli --cluster create \
  192.168.1.11:6379 \
  192.168.1.12:6379 \
  192.168.1.13:6379 \
  --cluster-replicas 0 \
  --cluster-yes
```

### 8.2 三主三从

生产环境通常部署 6 个节点：

```sh
export REDISCLI_AUTH='实际密码'

redis-cli --cluster create \
  192.168.1.11:6379 \
  192.168.1.12:6379 \
  192.168.1.13:6379 \
  192.168.1.14:6379 \
  192.168.1.15:6379 \
  192.168.1.16:6379 \
  --cluster-replicas 1 \
  --cluster-yes
```

请将示例 IP 替换为真实节点地址。创建完成后清除当前 shell 中的认证变量：

```sh
unset REDISCLI_AUTH
```

## 9. 验证集群

查看集群状态：

```sh
REDISCLI_AUTH='实际密码' redis-cli -h 192.168.1.11 -p 6379 CLUSTER INFO
```

正常情况下应包含：

```text
cluster_state:ok
```

查看节点和槽位：

```sh
REDISCLI_AUTH='实际密码' redis-cli -h 192.168.1.11 -p 6379 CLUSTER NODES
REDISCLI_AUTH='实际密码' redis-cli -h 192.168.1.11 -p 6379 CLUSTER SLOTS
```

使用 `-c` 开启集群重定向并测试读写：

```sh
export REDISCLI_AUTH='实际密码'

redis-cli -c -h 192.168.1.11 -p 6379 SET tutorial:key 'redis-stack-cluster'
redis-cli -c -h 192.168.1.12 -p 6379 GET tutorial:key

unset REDISCLI_AUTH
```

## 10. 常见问题

### 10.1 容器运行但显示 unhealthy

检查健康日志：

```sh
docker inspect Redis-Cluster --format '{{json .State.Health.Log}}'
```

如果出现：

```text
Could not connect to Redis at 127.0.0.1:0
```

说明健康检查在容器内读取了未注入的 `REDIS_PORT`。应使用 Compose 插值：

```yaml
redis-cli -p "${REDIS_PORT}"
```

而不是未注入容器的：

```yaml
redis-cli -p "$$REDIS_PORT"
```

### 10.2 `REDISCLI_AUTH` 设置后仍然提示 NOAUTH

以下写法只创建 shell 变量，子进程无法读取：

```sh
REDISCLI_AUTH='实际密码'
redis-cli
```

应当导出变量：

```sh
export REDISCLI_AUTH='实际密码'
redis-cli
```

或者只对单条命令设置：

```sh
REDISCLI_AUTH='实际密码' redis-cli PING
```

### 10.3 `ERR unknown command 'model'`

查看已加载模块的正确命令是：

```text
MODULE LIST
```

`MODEL LIST` 不是 Redis Stack 的模块列表命令。

### 10.4 集群状态为 fail

依次检查：

1. 是否至少启动了 3 个主节点；
2. 所有节点的 6379 和 16379 是否互通；
3. 所有槽位是否完成分配；
4. announce IP 是否是其他节点能够访问的地址；
5. 所有节点密码是否一致；
6. 使用副本时是否配置了 `masterauth`；
7. 每个节点是否使用独立的 `/data` 持久化卷。

### 10.5 修改节点地址后无法重新组建集群

Redis 会把集群拓扑写入 `/data/nodes.conf`。如果这是全新的测试集群，并且确认不需要保留任何数据，可以停止容器并删除对应数据卷后重新创建。

删除数据卷会永久删除 Redis 数据，生产环境禁止直接执行。操作前先使用以下命令确认卷名：

```sh
docker volume ls
docker compose --env-file env/.env -f docker-compose.yaml down
```

## 11. 停止和更新

停止但保留数据卷：

```sh
docker compose --env-file env/.env -f docker-compose.yaml down
```

拉取镜像并重新创建容器：

```sh
docker compose --env-file env/.env -f docker-compose.yaml pull
docker compose --env-file env/.env -f docker-compose.yaml up -d --force-recreate
```

生产环境不建议长期使用可变的 `latest` 标签。完成验证后，可以将镜像固定到明确版本或 digest，并在升级前备份数据、阅读发行说明和验证模块兼容性。

## 12. 部署检查清单

- [ ] 至少准备 3 个主节点；
- [ ] 所有节点使用固定且互相可达的 IP；
- [ ] 节点之间开放 6379 和 16379；
- [ ] 未向公网直接开放 Redis 端口；
- [ ] 所有节点使用相同密码；
- [ ] 使用副本时配置 `masterauth`；
- [ ] 每个节点挂载独立的数据卷；
- [ ] Compose 校验通过；
- [ ] 所有容器状态为 `healthy`；
- [ ] `CLUSTER INFO` 返回 `cluster_state:ok`；
- [ ] 使用 `redis-cli -c` 完成跨节点读写验证。
