export type NodeType = 'start' | 'clean' | 'condition' | 'end';

export interface Port {
  id: string;
  type: 'input' | 'output';
  nodeId: string;
}

export interface Node {
  id: string;
  type: NodeType;
  name: string;
  x: number;
  y: number;
  description: string;
  width: number;
  height: number;
}

export interface Connection {
  id: string;
  sourcePortId: string;
  targetPortId: string;
  sourceNodeId: string;
  targetNodeId: string;
}

export interface FlowData {
  nodes: Node[];
  connections: Connection[];
}

export const NODE_CONFIG: Record<NodeType, {
  name: string;
  description: string;
  width: number;
  height: number;
  color: string;
  hasInput: boolean;
  hasOutput: boolean;
}> = {
  start: {
    name: '开始节点',
    description: '流程的起始点，仅包含输出端口',
    width: 160,
    height: 80,
    color: '#4CAF50',
    hasInput: false,
    hasOutput: true
  },
  clean: {
    name: '数据清洗节点',
    description: '用于数据的预处理和清洗操作',
    width: 180,
    height: 100,
    color: '#2196F3',
    hasInput: true,
    hasOutput: true
  },
  condition: {
    name: '条件判断节点',
    description: '根据条件进行分支判断',
    width: 180,
    height: 100,
    color: '#FF9800',
    hasInput: true,
    hasOutput: true
  },
  end: {
    name: '结束节点',
    description: '流程的结束点，仅包含输入端口',
    width: 160,
    height: 80,
    color: '#F44336',
    hasInput: true,
    hasOutput: false
  }
};
