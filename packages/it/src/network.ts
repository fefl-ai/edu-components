export interface NetworkStep {
  step: number;
  nodeId: string;
  edgeId: string | null;
  ttlLeft: number;
  status: "dns" | "forwarding" | "delivered" | "dropped";
  label: string;
}

export interface NetworkResult {
  domain: string;
  srcIp: string;
  dstIp: string;
  sameSubnet: boolean;
  packetCount: number;
  mtu: number;
  dataBytes: number;
  ttl: number;
  linkBroken: boolean;
  delivered: boolean;
  steps: NetworkStep[];
}

export const NET_NODES = [
  { id: "PC", label: "本机 192.168.1.10", x: 75, y: 150 },
  { id: "GW", label: "网关 R1", x: 225, y: 150 },
  { id: "R2", label: "核心 R2", x: 365, y: 150 },
  { id: "SRV", label: "目标服务器", x: 490, y: 150 },
];

export const NET_EDGES = [
  { id: "NE1", from: "PC", to: "GW", label: "局域网" },
  { id: "NE2", from: "GW", to: "R2", label: "骨干 1" },
  { id: "NE3", from: "R2", to: "SRV", label: "骨干 2" },
];

function ipToInt(ip: string): number {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((p) => !Number.isInteger(p) || p < 0 || p > 255)) {
    throw RangeError(`IPv4 格式非法: ${ip}`);
  }
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
}

export function isSameSubnet(ipA: string, ipB: string, mask: string): boolean {
  const m = ipToInt(mask);
  return (ipToInt(ipA) & m) === (ipToInt(ipB) & m);
}

export function simulateNetwork(opts: {
  domain?: string;
  srcIp?: string;
  dstIp?: string;
  mask?: string;
  dataBytes: number;
  mtu: number;
  ttl: number;
  linkBroken: boolean;
}): NetworkResult {
  const domain = opts.domain ?? "edu.example.cn";
  const srcIp = opts.srcIp ?? "192.168.1.10";
  const dstIp = opts.dstIp ?? "203.0.113.10";
  const mask = opts.mask ?? "255.255.255.0";
  if (!Number.isInteger(opts.dataBytes) || opts.dataBytes < 100 || opts.dataBytes > 6000) {
    throw RangeError("数据大小须为 100–6000 字节");
  }
  if (!Number.isInteger(opts.mtu) || opts.mtu < 200 || opts.mtu > 1500) {
    throw RangeError("MTU 须为 200–1500 字节");
  }
  if (!Number.isInteger(opts.ttl) || opts.ttl < 1 || opts.ttl > 8) {
    throw RangeError("TTL 须为 1–8 的整数");
  }

  const sameSubnet = isSameSubnet(srcIp, dstIp, mask);
  const packetCount = Math.ceil(opts.dataBytes / opts.mtu);
  const steps: NetworkStep[] = [
    {
      step: 0,
      nodeId: "PC",
      edgeId: null,
      ttlLeft: opts.ttl,
      status: "dns",
      label: `DNS 分级解析：${domain} → 根域 → 权威域 → ${dstIp}`,
    },
    {
      step: 1,
      nodeId: "PC",
      edgeId: null,
      ttlLeft: opts.ttl,
      status: "dns",
      label: `子网掩码判断：${sameSubnet ? "同网段直连" : "跨网段，发往默认网关 GW"} · 分成 ${packetCount} 个分片 (1/${packetCount}..${packetCount}/${packetCount})`,
    },
  ];

  const hops: { node: string; edge: string }[] = [
    { node: "GW", edge: "NE1" },
    { node: "R2", edge: "NE2" },
    { node: "SRV", edge: "NE3" },
  ];

  let ttlLeft = opts.ttl;
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (opts.linkBroken && h.edge === "NE2") {
      steps.push({
        step: steps.length,
        nodeId: "GW",
        edgeId: "NE2",
        ttlLeft,
        status: "dropped",
        label: "链路 NE2 断开：分片转发失败，触发超时重传提示",
      });
      return {
        domain,
        srcIp,
        dstIp,
        sameSubnet,
        packetCount,
        mtu: opts.mtu,
        dataBytes: opts.dataBytes,
        ttl: opts.ttl,
        linkBroken: opts.linkBroken,
        delivered: false,
        steps,
      };
    }
    // Only routers forward the packet. Local delivery consumes no further hop.
    if (h.node !== "SRV") ttlLeft--;
    if (ttlLeft <= 0 && h.node !== "SRV") {
      steps.push({
        step: steps.length,
        nodeId: h.node,
        edgeId: h.edge,
        ttlLeft: 0,
        status: "dropped",
        label: `TTL 归零于 ${h.node}：数据包被丢弃（ICMP 超时）`,
      });
      return {
        domain,
        srcIp,
        dstIp,
        sameSubnet,
        packetCount,
        mtu: opts.mtu,
        dataBytes: opts.dataBytes,
        ttl: opts.ttl,
        linkBroken: opts.linkBroken,
        delivered: false,
        steps,
      };
    }
    steps.push({
      step: steps.length,
      nodeId: h.node,
      edgeId: h.edge,
      ttlLeft,
      status: h.node === "SRV" ? "delivered" : "forwarding",
      label:
        h.node === "SRV"
          ? `到达目标服务器 ${dstIp}：${packetCount} 个分片重组完成`
          : `查路由表经 ${h.node} 转发（剩余 TTL=${ttlLeft}）`,
    });
  }

  return {
    domain,
    srcIp,
    dstIp,
    sameSubnet,
    packetCount,
    mtu: opts.mtu,
    dataBytes: opts.dataBytes,
    ttl: opts.ttl,
    linkBroken: opts.linkBroken,
    delivered: true,
    steps,
  };
}
