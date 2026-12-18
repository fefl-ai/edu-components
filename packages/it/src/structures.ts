export type StructureKind = "stack" | "queue" | "linked-list" | "binary-tree";
export type TreeOrder = "preorder" | "inorder" | "postorder" | "levelorder";

export interface ListNodeState {
  id: string;
  next: string | null;
}

export function stackOp(
  items: string[],
  op: "push" | "pop",
  value = "",
  capacity = 5,
): { items: string[]; popped?: string; error?: string } {
  if (op === "push") {
    if (items.length >= capacity) {
      return { items: items.slice(), error: "栈满：无法入栈，状态保持不变" };
    }
    return { items: [...items, value || `S${items.length + 1}`] };
  }
  if (!items.length) {
    return { items: [], error: "栈空：无法出栈，状态保持不变" };
  }
  const next = items.slice();
  const popped = next.pop()!;
  return { items: next, popped };
}

export function queueOp(
  items: string[],
  op: "enqueue" | "dequeue",
  value = "",
  capacity = 5,
): { items: string[]; dequeued?: string; error?: string } {
  if (op === "enqueue") {
    if (items.length >= capacity) {
      return { items: items.slice(), error: "队满：无法入队，状态保持不变" };
    }
    return { items: [...items, value || `Q${items.length + 1}`] };
  }
  if (!items.length) {
    return { items: [], error: "队空：无法出队，状态保持不变" };
  }
  const [dequeued, ...rest] = items;
  return { items: rest, dequeued };
}

export function linkedListInsert(wrongOrder: boolean): {
  reachable: string[];
  lost: string[];
  message: string;
} {
  if (!wrongOrder) {
    return {
      reachable: ["A", "X", "B", "C"],
      lost: [],
      message: "正确顺序：先 X.next = B，再 A.next = X，全部节点可达",
    };
  }
  return {
    reachable: ["A", "X"],
    lost: ["B", "C"],
    message: "断链反例：先改 A.next = X 导致节点 B、C 断链丢失！",
  };
}

const TREE_NODES: Record<string, { left?: string; right?: string }> = {
  A: { left: "B", right: "C" },
  B: { left: "D", right: "E" },
  C: { left: "F", right: "G" },
  D: {},
  E: {},
  F: {},
  G: {},
};

export function treeTraversal(order: TreeOrder): string[] {
  const out: string[] = [];
  const visit = (id?: string) => {
    if (!id) return;
    const n = TREE_NODES[id];
    if (order === "preorder") out.push(id);
    visit(n.left);
    if (order === "inorder") out.push(id);
    visit(n.right);
    if (order === "postorder") out.push(id);
  };
  if (order === "levelorder") {
    const q = ["A"];
    while (q.length) {
      const id = q.shift()!;
      out.push(id);
      const n = TREE_NODES[id];
      if (n.left) q.push(n.left);
      if (n.right) q.push(n.right);
    }
    return out;
  }
  visit("A");
  return out;
}
