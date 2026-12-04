# 项目规则（project_rules.md）

## 技术栈约束

- 本项目使用**纯原生 HTML / CSS / JS**，严禁使用任何第三方库或框架（包括 jQuery、Vue、React、Tailwind 等）。

## 常量管理

- 所有常量（如理智上限、下限、结局阈值等）必须定义在 `config.js` 中，禁止在逻辑代码中硬编码。

## 状态与持久化

- 核心状态（`currentNode`、`sanity`、`clues`）必须保存为全局对象。
- 每次状态改变后，必须立即持久化到 `localStorage`。

## localStorage 安全

- 读取 `localStorage` 时，必须使用 `try-catch` 防止 JSON 解析报错；解析失败时按无存档处理并回退到初始状态。

## 代码修改纪律

- 修改代码时，必须先阅读已有的上下文，严禁破坏已有功能。
