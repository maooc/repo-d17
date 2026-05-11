import { useState, useEffect, useCallback, useRef } from 'react';
import { Node, Connection, NodeType, NODE_CONFIG } from './types';
import {
  generateId,
  generatePortId,
  getPortPosition,
  calculateConnectionPath,
  isPointInPort,
  saveToLocalStorage,
  loadFromLocalStorage
} from './utils';
import { autoLayout } from './utils/layout';

interface DraggingState {
  nodeId: string;
  offsetX: number;
  offsetY: number;
}

interface ConnectingState {
  sourceNodeId: string;
  sourcePortType: 'output';
  currentX: number;
  currentY: number;
}

type SelectedItem =
  | { type: 'node'; id: string }
  | { type: 'connection'; id: string }
  | null;

const App = () => {
  const [nodes, setNodes] = useState<Node[]>([]);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [selectedItem, setSelectedItem] = useState<SelectedItem>(null);
  const [dragging, setDragging] = useState<DraggingState | null>(null);
  const [connecting, setConnecting] = useState<ConnectingState | null>(null);
  const [showTemplates, setShowTemplates] = useState(false);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);
  
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (selectedItem) {
      setMobilePanelOpen(true);
    }
  }, [selectedItem]);

  const initializeDefaultNodes = useCallback(() => {
    const defaultNodes: Node[] = [
      {
        id: generateId(),
        type: 'start',
        name: '开始',
        x: 100,
        y: 150,
        description: NODE_CONFIG.start.description,
        width: NODE_CONFIG.start.width,
        height: NODE_CONFIG.start.height
      },
      {
        id: generateId(),
        type: 'clean',
        name: '数据清洗',
        x: 350,
        y: 130,
        description: NODE_CONFIG.clean.description,
        width: NODE_CONFIG.clean.width,
        height: NODE_CONFIG.clean.height
      },
      {
        id: generateId(),
        type: 'condition',
        name: '条件判断',
        x: 620,
        y: 130,
        description: NODE_CONFIG.condition.description,
        width: NODE_CONFIG.condition.width,
        height: NODE_CONFIG.condition.height
      },
      {
        id: generateId(),
        type: 'end',
        name: '结束',
        x: 900,
        y: 150,
        description: NODE_CONFIG.end.description,
        width: NODE_CONFIG.end.width,
        height: NODE_CONFIG.end.height
      }
    ];
    setNodes(defaultNodes);
    setConnections([]);
  }, []);

  useEffect(() => {
    const savedData = loadFromLocalStorage();
    if (savedData && savedData.nodes.length > 0) {
      setNodes(savedData.nodes);
      setConnections(savedData.connections);
    } else {
      initializeDefaultNodes();
    }
  }, [initializeDefaultNodes]);

  useEffect(() => {
    if (nodes.length > 0) {
      saveToLocalStorage(nodes, connections);
    }
  }, [nodes, connections]);

  const getMousePosition = useCallback((e: React.MouseEvent | MouseEvent) => {
    if (!svgRef.current) return { x: 0, y: 0 };
    const svg = svgRef.current;
    const rect = svg.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  }, []);

  const handleNodeMouseDown = useCallback((nodeId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const pos = getMousePosition(e);
    const node = nodes.find(n => n.id === nodeId);
    if (!node) return;

    setSelectedItem({ type: 'node', id: nodeId });
    setDragging({
      nodeId,
      offsetX: pos.x - node.x,
      offsetY: pos.y - node.y
    });
  }, [nodes, getMousePosition]);

  const handlePortMouseDown = useCallback((
    nodeId: string,
    portType: 'input' | 'output',
    e: React.MouseEvent
  ) => {
    e.stopPropagation();
    if (portType !== 'output') return;

    const node = nodes.find(n => n.id === nodeId);
    if (!node) return;

    const portPos = getPortPosition(node, 'output');
    setConnecting({
      sourceNodeId: nodeId,
      sourcePortType: 'output',
      currentX: portPos.x,
      currentY: portPos.y
    });
  }, [nodes]);

  const handleCanvasMouseMove = useCallback((e: React.MouseEvent) => {
    const pos = getMousePosition(e);

    if (dragging) {
      const newX = pos.x - dragging.offsetX;
      const newY = pos.y - dragging.offsetY;
      
      setNodes(prev => prev.map(node =>
        node.id === dragging.nodeId
          ? { ...node, x: Math.max(0, newX), y: Math.max(0, newY) }
          : node
      ));
    }

    if (connecting) {
      setConnecting(prev => prev ? {
        ...prev,
        currentX: pos.x,
        currentY: pos.y
      } : null);
    }
  }, [dragging, connecting, getMousePosition]);

  const handleCanvasMouseUp = useCallback((e: React.MouseEvent) => {
    const pos = getMousePosition(e);

    if (connecting) {
      for (const targetNode of nodes) {
        const config = NODE_CONFIG[targetNode.type];
        if (!config.hasInput) continue;

        const targetPortPos = getPortPosition(targetNode, 'input');
        
        if (isPointInPort(pos.x, pos.y, targetPortPos.x, targetPortPos.y)) {
          if (targetNode.id === connecting.sourceNodeId) {
            setConnecting(null);
            return;
          }

          const existingConnection = connections.find(
            conn => conn.sourceNodeId === connecting.sourceNodeId && 
                   conn.targetNodeId === targetNode.id
          );

          if (!existingConnection) {
            const newConnection: Connection = {
              id: generateId(),
              sourcePortId: generatePortId(connecting.sourceNodeId, 'output'),
              targetPortId: generatePortId(targetNode.id, 'input'),
              sourceNodeId: connecting.sourceNodeId,
              targetNodeId: targetNode.id
            };
            setConnections(prev => [...prev, newConnection]);
          }
          break;
        }
      }
      setConnecting(null);
    }

    if (dragging) {
      setDragging(null);
    }
  }, [connecting, dragging, nodes, connections, getMousePosition]);

  const handleConnectionClick = useCallback((connectionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedItem({ type: 'connection', id: connectionId });
  }, []);

  const handleCanvasClick = useCallback(() => {
    setSelectedItem(null);
    setShowTemplates(false);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedItem) {
          if (selectedItem.type === 'node') {
            setNodes(prev => prev.filter(n => n.id !== selectedItem.id));
            setConnections(prev => prev.filter(
              c => c.sourceNodeId !== selectedItem.id && c.targetNodeId !== selectedItem.id
            ));
          } else if (selectedItem.type === 'connection') {
            setConnections(prev => prev.filter(c => c.id !== selectedItem.id));
          }
          setSelectedItem(null);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedItem]);

  const handleAutoLayout = useCallback(() => {
    const layoutedNodes = autoLayout(nodes, connections);
    setNodes(layoutedNodes);
  }, [nodes, connections]);

  const addNode = useCallback((type: NodeType) => {
    const config = NODE_CONFIG[type];
    const newNode: Node = {
      id: generateId(),
      type,
      name: config.name,
      x: 100 + Math.random() * 200,
      y: 100 + Math.random() * 200,
      description: config.description,
      width: config.width,
      height: config.height
    };
    setNodes(prev => [...prev, newNode]);
    setShowTemplates(false);
  }, []);

  const updateNodeName = useCallback((nodeId: string, name: string) => {
    setNodes(prev => prev.map(node =>
      node.id === nodeId ? { ...node, name } : node
    ));
  }, []);

  const updateNodeDescription = useCallback((nodeId: string, description: string) => {
    setNodes(prev => prev.map(node =>
      node.id === nodeId ? { ...node, description } : node
    ));
  }, []);

  const selectedNode = selectedItem?.type === 'node'
    ? nodes.find(n => n.id === selectedItem.id)
    : null;

  const renderNode = (node: Node) => {
    const config = NODE_CONFIG[node.type];
    const isSelected = selectedItem?.type === 'node' && selectedItem.id === node.id;

    return (
      <g
        key={node.id}
        className={`node-group ${isSelected ? 'selected' : ''}`}
        onMouseDown={(e) => handleNodeMouseDown(node.id, e)}
      >
        <rect
          className="node-rect"
          x={node.x}
          y={node.y}
          width={config.width}
          height={config.height}
          fill={config.color}
        />
        <text
          className="node-text"
          x={node.x + config.width / 2}
          y={node.y + config.height / 2 - 6}
        >
          {node.name}
        </text>
        <text
          className="node-subtitle"
          x={node.x + config.width / 2}
          y={node.y + config.height / 2 + 14}
        >
          {config.name}
        </text>

        {config.hasInput && (
          <g
            className="port input"
            onMouseDown={(e) => handlePortMouseDown(node.id, 'input', e)}
          >
            <circle
              cx={node.x}
              cy={node.y + config.height / 2}
              r={8}
            />
          </g>
        )}

        {config.hasOutput && (
          <g
            className="port output"
            onMouseDown={(e) => handlePortMouseDown(node.id, 'output', e)}
          >
            <circle
              cx={node.x + config.width}
              cy={node.y + config.height / 2}
              r={8}
            />
          </g>
        )}
      </g>
    );
  };

  const renderConnection = (connection: Connection) => {
    const sourceNode = nodes.find(n => n.id === connection.sourceNodeId);
    const targetNode = nodes.find(n => n.id === connection.targetNodeId);

    if (!sourceNode || !targetNode) return null;

    const sourcePos = getPortPosition(sourceNode, 'output');
    const targetPos = getPortPosition(targetNode, 'input');
    const path = calculateConnectionPath(sourcePos, targetPos);
    const isSelected = selectedItem?.type === 'connection' && selectedItem.id === connection.id;

    return (
      <g key={connection.id}>
        <path
          className={`connection-path ${isSelected ? 'selected' : ''}`}
          d={path}
          onClick={(e) => handleConnectionClick(connection.id, e)}
          markerEnd={`url(#arrow${isSelected ? '-selected' : ''})`}
        />
      </g>
    );
  };

  const renderTempConnection = () => {
    if (!connecting) return null;

    const sourceNode = nodes.find(n => n.id === connecting.sourceNodeId);
    if (!sourceNode) return null;

    const sourcePos = getPortPosition(sourceNode, 'output');
    const path = calculateConnectionPath(sourcePos, { x: connecting.currentX, y: connecting.currentY });

    return (
      <path
        className="temp-connection"
        d={path}
        markerEnd="url(#arrow-temp)"
      />
    );
  };

  const getTypeLabel = (type: NodeType) => {
    const labels: Record<NodeType, string> = {
      start: '开始节点',
      clean: '数据清洗节点',
      condition: '条件判断节点',
      end: '结束节点'
    };
    return labels[type];
  };

  return (
    <div className="app-container">
      <div className="canvas-wrapper">
        <div className="toolbar">
          <button
            className="secondary"
            onClick={() => setShowTemplates(!showTemplates)}
          >
            + 添加节点
          </button>
          <button
            className="primary"
            onClick={handleAutoLayout}
          >
            自动整理布局
          </button>
        </div>

        {showTemplates && (
          <div className="node-template-panel">
            <h3>选择节点类型</h3>
            {(['start', 'clean', 'condition', 'end'] as NodeType[]).map(type => (
              <div
                key={type}
                className="node-template"
                onClick={() => addNode(type)}
              >
                <div
                  className="node-template-color"
                  style={{ backgroundColor: NODE_CONFIG[type].color }}
                />
                <span className="node-template-name">
                  {NODE_CONFIG[type].name}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="canvas-container">
          <svg
            ref={svgRef}
            className="canvas-svg"
            onClick={handleCanvasClick}
            onMouseMove={handleCanvasMouseMove}
            onMouseUp={handleCanvasMouseUp}
            onMouseLeave={handleCanvasMouseUp}
          >
            <defs>
              <marker
                id="arrow"
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 0 L 10 5 L 0 10 z" className="arrow-marker" />
              </marker>
              <marker
                id="arrow-selected"
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 0 L 10 5 L 0 10 z" className="arrow-marker selected" />
              </marker>
              <marker
                id="arrow-temp"
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 0 L 10 5 L 0 10 z" fill="#1976d2" opacity="0.7" />
              </marker>
            </defs>

            {connections.map(renderConnection)}
            {renderTempConnection()}
            {nodes.map(renderNode)}
          </svg>
        </div>

        <div className="hint-text">
          提示：拖动节点调整位置 | 从输出端口拖到输入端口创建连线 | 选中后按 Delete 删除
        </div>

        <div
          className={`mobile-panel-toggle ${selectedItem ? 'has-selection' : ''}`}
          onClick={() => setMobilePanelOpen(!mobilePanelOpen)}
        >
          <div className="toggle-indicator" />
          <span className="toggle-label">
            {selectedItem ? '查看属性' : '属性面板'}
          </span>
        </div>
      </div>

      <div className={`property-panel ${mobilePanelOpen ? 'mobile-open' : ''}`}>
        <h2>
          属性面板
          <button
            className="mobile-close-btn"
            onClick={(e) => {
              e.stopPropagation();
              setMobilePanelOpen(false);
            }}
          >
            ×
          </button>
        </h2>
        
        {selectedNode ? (
          <>
            <div className="property-group">
              <label>节点名称</label>
              <input
                type="text"
                value={selectedNode.name}
                onChange={(e) => updateNodeName(selectedNode.id, e.target.value)}
              />
            </div>
            
            <div className="property-group">
              <label>节点类型</label>
              <span className={`readonly-value type-tag type-${selectedNode.type}`}>
                {getTypeLabel(selectedNode.type)}
              </span>
            </div>
            
            <div className="property-group">
              <label>节点说明</label>
              <textarea
                value={selectedNode.description}
                onChange={(e) => updateNodeDescription(selectedNode.id, e.target.value)}
              />
            </div>

            <div className="property-group">
              <label>位置信息</label>
              <div className="readonly-value">
                X: {Math.round(selectedNode.x)}, Y: {Math.round(selectedNode.y)}
              </div>
            </div>
          </>
        ) : selectedItem?.type === 'connection' ? (
          <>
            <div className="property-group">
              <label>连线类型</label>
              <div className="readonly-value">节点连接</div>
            </div>
            <div className="property-group">
              <label>操作提示</label>
              <div className="readonly-value">按 Delete 键可删除此连线</div>
            </div>
          </>
        ) : (
          <div className="empty-state">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
              <line x1="9" y1="9" x2="15" y2="9" />
              <line x1="9" y1="15" x2="15" y2="15" />
            </svg>
            <p>请选择一个节点或连线<br />以查看和编辑属性</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default App;
