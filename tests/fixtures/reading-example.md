---
title: "订单服务的边界与接口设计"
description: "一个可重复运行的中文阅读、目录、表格和代码示例。"
date: 2020-03-01
updated: 2020-03-02
categories: [Engineering]
tags: [Java, Spring Boot]
---

## 定义订单

订单号标识一笔业务。下面的示例使用不可变的值对象传递订单号。

```java
public record OrderId(String value) {}
```

## 状态变化

| 事件 | 原状态 | 目标状态 |
|---|---|---|
| 提交订单 | 草稿 | 待付款 |
| 支付成功 | 待付款 | 已支付 |
| 用户取消 | 待付款 | 已取消 |
| 关闭订单 | 已取消 | 已关闭 |

> [!TIP]
> 只在业务状态变化时发送通知。

## 接口契约

```java
public interface OrderRepository {
    Optional<Order> findById(OrderId id);
    void save(Order order);
}
```

## 边界条件

在请求重试之前，先核对订单号和当前状态。重复提交相同的订单应得到一致的结果。

| 输入 | 结果 |
|---|---|
| 已关闭的订单 | 拒绝付款 |
| 已付款的订单 | 返回当前状态 |

## 验证结果

重新加载订单，检查状态与最后一次有效操作一致。记录所有状态变化，以便核对历史操作。
