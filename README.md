# SVG 节点流程编排器

基于 React 19 + TypeScript + Vite 开发的纯前端 SVG 节点流程编排器，用于搭建简单的数据处理流程。

---

## 🚀 运行命令

### 开发模式
```bash
npm run dev
```
启动本地开发服务器，默认端口 3000（如被占用会自动递增）。

### 类型检查
```bash
npm run typecheck
```
运行 TypeScript 类型检查，确保代码无类型错误。

### 构建生产版本
```bash
npm run build
```
编译 TypeScript 并构建优化后的生产版本到 `dist` 目录。

### 预览生产构建
```bash
npm run preview
```
本地预览生产构建的应用。

---

## 📊 流程数据结构说明

### 核心类型定义

所有类型定义位于 `src/types/index.ts`。

#### 1. NodeType（节点类型枚举）

```typescript
type NodeType = 'start' | 'clean' | 'condition' | 'end';
```

| 类型值 | 说明 |
|--------|------|
| `'start'` | 开始节点，仅有输出端口 |
| `'clean'` | 数据清洗节点，有输入和输出端口 |
| `'condition'` | 条件判断节点，有输入和输出端口 |
| `'end'` | 结束节点，仅有输入端口 |

#### 2. Node（节点数据结构）

```typescript
interface Node {
  id: string;           // 唯一标识符，格式：时间戳-随机串
  type: NodeType;       // 节点类型
  name: string;         // 节点显示名称（可编辑）
  x: number;            // 画布 X 坐标（左上角）
  y: number;            // 画布 Y 坐标（左上角）
  description: string;  // 节点说明文本（可编辑）
  width: number;        // 节点宽度（根据类型固定）
  height: number;       // 节点高度（根据类型固定）
}
```

#### 3. Connection（连线数据结构）

```typescript
interface Connection {
  id: string;           // 唯一标识符
  sourcePortId: string; // 源端口 ID（格式：{nodeId}-output）
  targetPortId: string; // 目标端口 ID（格式：{nodeId}-input）
  sourceNodeId: string; // 源节点 ID
  targetNodeId: string; // 目标节点 ID
}
```

#### 4. FlowData（完整流程数据）

```typescript
interface FlowData {
  nodes: Node[];        // 节点数组
  connections: Connection[];  // 连线数组
}
```

### 节点配置常量

```typescript
const NODE_CONFIG: Record<NodeType, NodeConfig> = {
  start: {
    name: '开始节点',
    description: '流程的起始点，仅包含输出端口',
    width: 160,
    height: 80,
    color: '#4CAF50',    // 绿色
    hasInput: false,
    hasOutput: true
  },
  clean: {
    name: '数据清洗节点',
    description: '用于数据的预处理和清洗操作',
    width: 180,
    height: 100,
    color: '#2196F3',    // 蓝色
    hasInput: true,
    hasOutput: true
  },
  condition: {
    name: '条件判断节点',
    description: '根据条件进行分支判断',
    width: 180,
    height: 100,
    color: '#FF9800',    // 橙色
    hasInput: true,
    hasOutput: true
  },
  end: {
    name: '结束节点',
    description: '流程的结束点，仅包含输入端口',
    width: 160,
    height: 80,
    color: '#F44336',    // 红色
    hasInput: true,
    hasOutput: false
  }
};
```

### 端口位置计算

每个节点的端口位置由以下函数计算：

```typescript
// 获取输入端口位置（节点左侧中点）
getPortPosition(node, 'input') → { x: node.x, y: node.y + height/2 }

// 获取输出端口位置（节点右侧中点）
getPortPosition(node, 'output') → { x: node.x + width, y: node.y + height/2 }
```

**端口半径**：8px，点击检测范围扩展到 12px（半径+4px）以提升易用性。

---

## 🔧 自动布局算法说明

### 算法概述

**算法名称**：拓扑排序层级布局算法（Topological Sort Level Layout）

**文件位置**：`src/utils/layout.ts`

**核心思想**：将流程图视为有向无环图（DAG），通过拓扑排序确定节点层级，然后按层级从左到右、从上到下排列。

### 算法步骤

#### 步骤 1：构建数据结构

```typescript
interface LayoutNode {
  node: Node;       // 原始节点数据
  level: number;    // 层级（从 0 开始）
  visited: boolean; // 是否已访问
  inDegree: number; // 入度（前置节点数量）
  outDegree: number; // 出度（后续节点数量）
}
```

#### 步骤 2：计算入度和出度

```typescript
// 遍历所有连线
connections.forEach(conn => {
  // 源节点出度 +1
  layoutMap.get(conn.sourceNodeId)!.outDegree++;
  // 目标节点入度 +1
  layoutMap.get(conn.targetNodeId)!.inDegree++;
});
```

#### 步骤 3：拓扑排序确定层级

使用 **BFS（广度优先搜索）** 进行拓扑排序：

```
初始化队列：所有入度为 0 的节点（通常是开始节点）
设置层级为 0

while 队列不为空：
    取出队首节点 current
    获取 current 的层级 currentLevel
    
    遍历 current 的所有后续节点 target：
        // 确保 target 在最长路径上
        newLevel = currentLevel + 1
        如果 newLevel > target 当前层级：
            更新 target 层级为 newLevel
            将 target 加入队列
```

**关键点**：使用最长路径确定层级，确保所有前置节点都在左边。

#### 步骤 4：按层级分组

```typescript
// Map<层级, 节点ID数组>
const levelGroups = new Map<number, string[]>();

// 示例结果：
// level 0: [startNodeId]
// level 1: [cleanNodeId]
// level 2: [conditionNodeId]
// level 3: [endNodeId]
```

#### 步骤 5：计算坐标

**布局参数**：
| 参数 | 值 | 说明 |
|------|-----|------|
| `horizontalSpacing` | 80px | 层与层之间的水平间距 |
| `verticalSpacing` | 60px | 同层节点之间的垂直间距 |
| `startX` | 50px | 第一层起始 X 坐标 |
| `startY` | 100px | 每层起始 Y 坐标 |

**坐标计算逻辑**：

```
currentX = 50  // 第一层起始位置

for each level in sortedLevels:
    currentY = 100  // 每层顶部对齐
    
    for each node in levelNodes:
        node.x = currentX
        node.y = currentY
        currentY += node.height + verticalSpacing
    
    // 下一层的 X 位置 = 当前层最宽节点宽度 + 水平间距
    maxWidth = max(levelNodes.width)
    currentX += maxWidth + horizontalSpacing
```

### 算法示例

假设流程：开始 → 数据清洗 → 条件判断 → 结束

**拓扑排序层级**：
- Level 0: [开始节点]
- Level 1: [数据清洗节点]  
- Level 2: [条件判断节点]
- Level 3: [结束节点]

**计算坐标**：
```
Level 0 (startX=50):
  开始节点: x=50, y=100 (width=160, height=80)
  currentX = 50 + 160 + 80 = 290

Level 1 (startX=290):
  数据清洗: x=290, y=100 (width=180, height=100)
  currentX = 290 + 180 + 80 = 550

Level 2 (startX=550):
  条件判断: x=550, y=100 (width=180, height=100)
  currentX = 550 + 180 + 80 = 810

Level 3 (startX=810):
  结束节点: x=810, y=100 (width=160, height=80)
```

### 多分支场景示例

流程：开始 → 条件判断 → [数据清洗1 | 数据清洗2] → 结束

**拓扑排序层级**：
- Level 0: [开始节点]
- Level 1: [条件判断节点]
- Level 2: [数据清洗1, 数据清洗2]  ← 同层两个节点
- Level 3: [结束节点]

**坐标计算**：
```
Level 0:
  开始节点: x=50, y=100

Level 1:
  条件判断: x=290, y=100

Level 2 (两个节点垂直排列):
  数据清洗1: x=550, y=100
  数据清洗2: x=550, y=100+100+60=260  ← 前一个节点高度+间距

Level 3:
  结束节点: x=810, y=100
```

### 算法特点

| 特点 | 说明 |
|------|------|
| 左到右流向 | 确保数据流从左向右的视觉一致性 |
| 层级清晰 | 同一处理阶段的节点在同一列 |
| 自动处理分支 | 多输入/多输出场景自动计算最长路径层级 |
| 无循环假设 | 假设用户不会创建循环连线（实际代码中也不允许自连接） |

---

## 📐 连线路径计算

### 贝塞尔曲线路径

连线使用 **三次贝塞尔曲线（Cubic Bezier Curve）** 绘制，SVG path 命令为 `C`。

**函数位置**：`src/utils/index.ts` → `calculateConnectionPath()`

### 路径公式

```typescript
calculateConnectionPath(source: {x, y}, target: {x, y}): string
```

**控制点计算**：
```
dx = target.x - source.x
controlOffset = max(|dx| * 0.5, 50)  // 最小 50px，确保曲线美观

// 第一控制点：源点右侧
control1.x = source.x + controlOffset
control1.y = source.y

// 第二控制点：目标点左侧
control2.x = target.x - controlOffset
control2.y = target.y
```

**SVG Path 输出**：
```
M source.x source.y 
C control1.x control1.y,
  control2.x control2.y,
  target.x target.y
```

### 路径示例

假设：
- 源点：(160, 190) → 开始节点右侧
- 目标点：(350, 180) → 数据清洗节点左侧

计算：
```
dx = 350 - 160 = 190
controlOffset = max(190 * 0.5, 50) = 95

control1 = (160 + 95, 190) = (255, 190)
control2 = (350 - 95, 180) = (255, 180)
```

生成的 Path：
```svg
<path d="M 160 190 C 255 190, 255 180, 350 180" />
```

### 箭头标记

连线末端使用 SVG `<marker>` 定义箭头：

```svg
<defs>
  <marker id="arrow" viewBox="0 0 10 10" 
          refX="9" refY="5" 
          markerWidth="6" markerHeight="6" 
          orient="auto-start-reverse">
    <path d="M 0 0 L 10 5 L 0 10 z" fill="#9e9e9e" />
  </marker>
</defs>
```

**参数说明**：
| 参数 | 值 | 说明 |
|------|-----|------|
| `refX` | 9 | 箭头连接点 X 坐标（靠近箭头尖端） |
| `refY` | 5 | 箭头连接点 Y 坐标（垂直居中） |
| `orient` | `auto-start-reverse` | 自动跟随路径方向旋转 |

---

## 💾 数据持久化

### localStorage 存储

**Key**：`flow-editor-data`

**存储时机**：
- 节点位置变化时
- 连线创建/删除时
- 节点属性修改时
- 自动布局后

**存储格式**：
```json
{
  "nodes": [
    {
      "id": "1714358400000-abc123def",
      "type": "start",
      "name": "开始",
      "x": 100,
      "y": 150,
      "description": "流程的起始点",
      "width": 160,
      "height": 80
    }
  ],
  "connections": [
    {
      "id": "1714358401000-xyz789",
      "sourceNodeId": "1714358400000-abc123def",
      "targetNodeId": "1714358400500-clean001",
      "sourcePortId": "1714358400000-abc123def-output",
      "targetPortId": "1714358400500-clean001-input"
    }
  ]
}
```

### 初始化逻辑

```typescript
// 应用启动时
const savedData = loadFromLocalStorage();
if (savedData && savedData.nodes.length > 0) {
  // 有保存的数据，恢复
  setNodes(savedData.nodes);
  setConnections(savedData.connections);
} else {
  // 无保存数据，使用默认预置节点
  initializeDefaultNodes();
}
```

---

## 🎮 使用指南

### 基本操作

| 操作 | 方法 |
|------|------|
| 添加节点 | 点击「+ 添加节点」→ 选择类型 |
| 移动节点 | 鼠标按住节点主体拖动 |
| 创建连线 | 从输出端口（橙色）拖到输入端口（绿色） |
| 选择元素 | 点击节点或连线 |
| 删除元素 | 选中后按 **Delete** 或 **Backspace** 键 |
| 编辑属性 | 选中节点后在右侧面板修改 |
| 自动布局 | 点击「自动整理布局」按钮 |
| 取消选择 | 点击画布空白区域 |

### 视觉识别

| 元素 | 视觉特征 |
|------|----------|
| 开始节点 | 绿色矩形，右侧有橙色输出端口 |
| 数据清洗 | 蓝色矩形，左右都有端口 |
| 条件判断 | 橙色矩形，左右都有端口 |
| 结束节点 | 红色矩形，左侧有绿色输入端口 |
| 输入端口 | 绿色圆形（节点左侧） |
| 输出端口 | 橙色圆形（节点右侧） |
| 选中状态 | 蓝色高亮边框 |
| 连线悬停 | 蓝色加粗线条 |

---

## 📁 项目结构

```
vite-react-app/
├── index.html              # HTML 入口
├── package.json            # 项目依赖配置
├── tsconfig.json           # TypeScript 主配置
├── tsconfig.node.json      # Vite 环境 TypeScript 配置
├── vite.config.ts          # Vite 构建配置
├── README.md               # 本文档
└── src/
    ├── App.tsx             # 主应用组件（核心业务逻辑）
    ├── main.tsx            # React 应用入口
    ├── index.css           # 全局样式
    ├── types/
    │   └── index.ts        # 类型定义 + NODE_CONFIG
    └── utils/
        ├── index.ts        # 工具函数：
        │                   #   - generateId() ID生成
        │                   #   - getPortPosition() 端口位置
        │                   #   - calculateConnectionPath() 贝塞尔路径
        │                   #   - isPointInPort() 端口点击检测
        │                   #   - saveToLocalStorage() 数据保存
        │                   #   - loadFromLocalStorage() 数据加载
        └── layout.ts       # autoLayout() 自动布局算法
```

---

## 🔍 核心代码位置速查

| 功能 | 文件 | 关键函数/组件 |
|------|------|--------------|
| 节点拖拽 | `src/App.tsx` | `handleNodeMouseDown`, `handleCanvasMouseMove` |
| 连线创建 | `src/App.tsx` | `handlePortMouseDown`, `handleCanvasMouseUp` |
| 端口检测 | `src/utils/index.ts` | `isPointInPort()` |
| 路径计算 | `src/utils/index.ts` | `calculateConnectionPath()` |
| 自动布局 | `src/utils/layout.ts` | `autoLayout()` |
| 数据保存 | `src/utils/index.ts` | `saveToLocalStorage()` |
| 节点渲染 | `src/App.tsx` | `renderNode()` |
| 连线渲染 | `src/App.tsx` | `renderConnection()` |
| 属性面板 | `src/App.tsx` | JSX 中 `property-panel` div |

---

## ⚡ 技术栈

| 技术 | 版本 | 用途 |
|------|------|------|
| React | ^19.0.0 | UI 框架 |
| React DOM | ^19.0.0 | DOM 渲染 |
| TypeScript | ^5.0.0 | 类型安全 |
| Vite | ^6.2.0 | 构建工具 |
| SVG | - | 矢量图形渲染（无外部库） |

**注意**：本项目**不使用**任何第三方流程图库（如 React Flow、antv/x6 等），所有拖拽、连线、布局逻辑均为原生实现。
