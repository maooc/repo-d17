import { Node, Connection, NODE_CONFIG } from '../types';

export const generateId = (): string => {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
};

export const generatePortId = (nodeId: string, portType: 'input' | 'output'): string => {
  return `${nodeId}-${portType}`;
};

export const getPortPosition = (
  node: Node,
  portType: 'input' | 'output'
): { x: number; y: number } => {
  const config = NODE_CONFIG[node.type];
  if (portType === 'input') {
    return {
      x: node.x,
      y: node.y + config.height / 2
    };
  } else {
    return {
      x: node.x + config.width,
      y: node.y + config.height / 2
    };
  }
};

export const calculateConnectionPath = (
  source: { x: number; y: number },
  target: { x: number; y: number }
): string => {
  const dx = target.x - source.x;
  const controlOffset = Math.max(Math.abs(dx) * 0.5, 50);
  
  return `M ${source.x} ${source.y} 
          C ${source.x + controlOffset} ${source.y},
            ${target.x - controlOffset} ${target.y},
            ${target.x} ${target.y}`;
};

export const isPointInPort = (
  pointX: number,
  pointY: number,
  portX: number,
  portY: number,
  portRadius: number = 8
): boolean => {
  const dx = pointX - portX;
  const dy = pointY - portY;
  return Math.sqrt(dx * dx + dy * dy) <= portRadius + 4;
};

export const isPointOnConnection = (
  pointX: number,
  pointY: number,
  source: { x: number; y: number },
  target: { x: number; y: number },
  tolerance: number = 10
): boolean => {
  const dx = target.x - source.x;
  const dy = target.y - source.y;
  const len = Math.sqrt(dx * dx + dy * dy);
  
  if (len === 0) return false;
  
  const t = Math.max(0, Math.min(1, 
    ((pointX - source.x) * dx + (pointY - source.y) * dy) / (len * len)
  ));
  
  const closestX = source.x + t * dx;
  const closestY = source.y + t * dy;
  
  const distance = Math.sqrt(
    (pointX - closestX) ** 2 + (pointY - closestY) ** 2
  );
  
  return distance <= tolerance;
};

export const localStorageKey = 'flow-editor-data';

export const saveToLocalStorage = (nodes: Node[], connections: Connection[]): void => {
  const data = { nodes, connections };
  localStorage.setItem(localStorageKey, JSON.stringify(data));
};

export const loadFromLocalStorage = (): { nodes: Node[]; connections: Connection[] } | null => {
  const data = localStorage.getItem(localStorageKey);
  if (data) {
    try {
      return JSON.parse(data);
    } catch {
      return null;
    }
  }
  return null;
};
