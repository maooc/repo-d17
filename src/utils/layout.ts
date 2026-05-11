import { Node, Connection, NODE_CONFIG } from '../types';

interface LayoutNode {
  node: Node;
  level: number;
  visited: boolean;
  inDegree: number;
  outDegree: number;
}

export const autoLayout = (
  nodes: Node[],
  connections: Connection[]
): Node[] => {
  if (nodes.length === 0) return [];

  const layoutMap = new Map<string, LayoutNode>();
  
  nodes.forEach(node => {
    layoutMap.set(node.id, {
      node,
      level: -1,
      visited: false,
      inDegree: 0,
      outDegree: 0
    });
  });

  connections.forEach(conn => {
    const sourceLayout = layoutMap.get(conn.sourceNodeId);
    const targetLayout = layoutMap.get(conn.targetNodeId);
    
    if (sourceLayout) sourceLayout.outDegree++;
    if (targetLayout) targetLayout.inDegree++;
  });

  const startNodes = nodes.filter(node => {
    const layout = layoutMap.get(node.id);
    return layout && layout.inDegree === 0;
  });

  const queue: string[] = startNodes.map(n => n.id);
  const levelAssigned = new Map<string, number>();

  queue.forEach(id => {
    levelAssigned.set(id, 0);
  });

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    const currentLevel = levelAssigned.get(currentId)!;

    const outgoingConnections = connections.filter(
      conn => conn.sourceNodeId === currentId
    );

    outgoingConnections.forEach(conn => {
      const targetId = conn.targetNodeId;
      const currentTargetLevel = levelAssigned.get(targetId);
      const newLevel = currentLevel + 1;

      if (currentTargetLevel === undefined || newLevel > currentTargetLevel) {
        levelAssigned.set(targetId, newLevel);
        queue.push(targetId);
      }
    });
  }

  const levelGroups = new Map<number, string[]>();
  
  levelAssigned.forEach((level, nodeId) => {
    if (!levelGroups.has(level)) {
      levelGroups.set(level, []);
    }
    levelGroups.get(level)!.push(nodeId);
  });

  const sortedLevels = Array.from(levelGroups.keys()).sort((a, b) => a - b);

  const horizontalSpacing = 80;
  const verticalSpacing = 60;
  const layoutedNodes: Node[] = [];

  let currentX = 50;

  sortedLevels.forEach(level => {
    const nodeIds = levelGroups.get(level)!;
    const levelNodes = nodeIds.map(id => nodes.find(n => n.id === id)!).filter(Boolean);

    if (levelNodes.length === 0) return;

    let currentY = 100;

    levelNodes.forEach(node => {
      const config = NODE_CONFIG[node.type];
      layoutedNodes.push({
        ...node,
        x: currentX,
        y: currentY
      });
      currentY += config.height + verticalSpacing;
    });

    const maxWidth = Math.max(...levelNodes.map(node => NODE_CONFIG[node.type].width));
    currentX += maxWidth + horizontalSpacing;
  });

  return layoutedNodes;
};
