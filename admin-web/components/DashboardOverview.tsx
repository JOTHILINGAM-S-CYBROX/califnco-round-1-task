'use client';

import React, { useMemo, useState } from 'react';
import { Order, OrderStatus, Product, ProductReview, User } from '@/lib/types';
import { NavTab } from './Sidebar';
import {
  IndianRupee,
  ShoppingBag,
  Users,
  TrendingUp,
  TrendingDown,
  ChevronRight,
  Target,
} from 'lucide-react';

interface DashboardOverviewProps {
  orders: Order[];
  products: Product[];
  users: User[];
  reviews: ProductReview[];
  monthlyRevenueTarget: number;
  onSelectTab: (tab: NavTab) => void;
  onSelectOrdersWithStatus: (status: 'All' | OrderStatus) => void;
}

type CategoryBucketKey = 'RO Systems' | 'UV Purifiers' | 'Commercial Dispensers' | 'Filters & Spares';

const CATEGORY_BUCKETS: CategoryBucketKey[] = [
  'RO Systems',
  'UV Purifiers',
  'Commercial Dispensers',
  'Filters & Spares',
];

const DONUT_PALETTE = ['#668B83', '#C1A66B', '#88A69F', '#D4BE8A'];

function getTimestampMs(createdAt: any): number {
  if (!createdAt) return 0;
  if (typeof createdAt?.seconds === 'number') {
    return createdAt.seconds * 1000;
  }
  if (typeof createdAt?.toDate === 'function') {
    return createdAt.toDate().getTime();
  }
  const ms = new Date(createdAt).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

function classifyProductBucket(
  product: Product | undefined,
  fallbackName = ''
): CategoryBucketKey {
  if (product) {
    if (product.category === 'Dispensers') return 'Commercial Dispensers';
    if (
      product.category === 'Filters' ||
      product.category === 'Spares' ||
      product.category === 'Pumps'
    ) {
      return 'Filters & Spares';
    }
    if (product.category === 'Purifiers') {
      const text = `${product.name} ${product.description || ''}`.toLowerCase();
      if (/\buv\b|\bultraviolet\b|\bgravity\b/.test(text) && !/\bro\b/.test(text)) {
        return 'UV Purifiers';
      }
      if (/\bro\s*\+\s*uv\b|\buv\b/.test(text) && /copper|alkaline|slim/i.test(text)) {
        return 'UV Purifiers';
      }
      return 'RO Systems';
    }
  }

  const nameLower = fallbackName.toLowerCase();
  if (nameLower.includes('dispenser')) return 'Commercial Dispensers';
  if (
    nameLower.includes('filter') ||
    nameLower.includes('membrane') ||
    nameLower.includes('pump') ||
    nameLower.includes('spare') ||
    nameLower.includes('cartridge')
  ) {
    return 'Filters & Spares';
  }
  if (nameLower.includes('uv') && !nameLower.includes('ro')) return 'UV Purifiers';
  return 'RO Systems';
}

function buildSmoothSvgPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

  let path = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? i : i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2 < points.length ? i + 2 : i + 1];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    path += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return path;
}

const formatINR = (val: number) => '₹' + Math.round(val || 0).toLocaleString('en-IN');

const formatCompactINR = (val: number) => {
  const num = Number(val || 0);
  if (num >= 10000000) return `₹${(num / 10000000).toFixed(2)}Cr`;
  if (num >= 100000) return `₹${(num / 100000).toFixed(2)}L`;
  if (num >= 1000) return `₹${(num / 1000).toFixed(1)}K`;
  return formatINR(num);
};

export default function DashboardOverview({
  orders,
  products,
  users,
  monthlyRevenueTarget,
  onSelectTab,
  onSelectOrdersWithStatus,
}: DashboardOverviewProps) {
  const [timeframe, setTimeframe] = useState<'7d' | '30d'>('7d');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const productById = useMemo(() => {
    const map = new Map<string, Product>();
    products.forEach((p) => map.set(p.id, p));
    return map;
  }, [products]);

  // Row 1 KPIs + 30d vs prior 30d real deltas
  const kpi = useMemo(() => {
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const window30Start = now - 30 * dayMs;
    const prior30Start = now - 60 * dayMs;

    let totalRevenue = 0;
    let activeOrderCount = 0;
    let deliveredCount = 0;
    let pendingCount = 0;

    let revCurrent30 = 0;
    let revPrior30 = 0;
    let ordCurrent30 = 0;
    let ordPrior30 = 0;

    const activeCustomerIds30 = new Set<string>();

    for (const o of orders) {
      const ts = getTimestampMs(o.createdAt);
      const amount = Number(o.totalAmount || 0);

      if (o.status !== 'Cancelled') {
        totalRevenue += amount;
        activeOrderCount += 1;
      }
      if (o.status === 'Delivered') deliveredCount += 1;
      if (o.status === 'Pending') pendingCount += 1;

      if (ts >= window30Start) {
        ordCurrent30 += 1;
        if (o.status !== 'Cancelled') revCurrent30 += amount;
        if (o.userId) activeCustomerIds30.add(o.userId);
      } else if (ts >= prior30Start) {
        ordPrior30 += 1;
        if (o.status !== 'Cancelled') revPrior30 += amount;
      }
    }

    const revTrendPct =
      revPrior30 > 0
        ? ((revCurrent30 - revPrior30) / revPrior30) * 100
        : revCurrent30 > 0
          ? 100
          : 0;
    const ordTrendPct =
      ordPrior30 > 0
        ? ((ordCurrent30 - ordPrior30) / ordPrior30) * 100
        : ordCurrent30 > 0
          ? 100
          : 0;

    const avgOrderValue = activeOrderCount > 0 ? totalRevenue / activeOrderCount : 0;

    const nonAdminUsers = users.filter((u) => u.role !== 'admin');
    const verifiedDealers = nonAdminUsers.filter(
      (u) => u.role === 'dealer' && u.isApproved
    ).length;
    const inStockProducts = products.filter((p) => Number(p.stock || 0) > 0).length;

    return {
      totalRevenue,
      avgOrderValue,
      revTrendPct,
      hasPriorRevBaseline: revPrior30 > 0,
      totalOrders: orders.length,
      deliveredCount,
      pendingCount,
      ordTrendPct,
      hasPriorOrdBaseline: ordPrior30 > 0,
      customerCount: nonAdminUsers.length,
      activeBuyers30: activeCustomerIds30.size,
      verifiedDealers,
      totalProducts: products.length,
      inStockProducts,
    };
  }, [orders, products, users]);

  // Row 2 Left: Daily Revenue & Order Analytics series
  const chartData = useMemo(() => {
    const daysCount = timeframe === '7d' ? 7 : 30;
    const now = new Date();
    const buckets: Array<{
      dateKey: string;
      shortLabel: string;
      fullLabel: string;
      revenue: number;
      orderCount: number;
    }> = [];
    const bucketByKey = new Map<string, number>();

    for (let i = daysCount - 1; i >= 0; i--) {
      const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
        dt.getDate()
      ).padStart(2, '0')}`;
      const shortLabel = dt.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
      });
      const fullLabel = dt.toLocaleDateString('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
      bucketByKey.set(key, buckets.length);
      buckets.push({
        dateKey: key,
        shortLabel,
        fullLabel,
        revenue: 0,
        orderCount: 0,
      });
    }

    orders.forEach((o) => {
      const ms = getTimestampMs(o.createdAt);
      if (!ms) return;
      const dt = new Date(ms);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
        dt.getDate()
      ).padStart(2, '0')}`;
      const idx = bucketByKey.get(key);
      if (idx === undefined) return;
      buckets[idx].orderCount += 1;
      if (o.status !== 'Cancelled') {
        buckets[idx].revenue += Number(o.totalAmount || 0);
      }
    });

    const maxRevenue = Math.max(1000, ...buckets.map((b) => b.revenue));
    const maxOrders = Math.max(1, ...buckets.map((b) => b.orderCount));

    return {
      buckets,
      maxRevenue,
      maxOrders,
      periodRevenue: buckets.reduce((s, b) => s + b.revenue, 0),
      periodOrders: buckets.reduce((s, b) => s + b.orderCount, 0),
    };
  }, [orders, timeframe]);

  // Row 2 Right: Monthly Revenue Target (current calendar month actual vs target)
  const monthlyGauge = useMemo(() => {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    let actualMonthRevenue = 0;

    orders.forEach((o) => {
      if (o.status === 'Cancelled') return;
      const ms = getTimestampMs(o.createdAt);
      if (ms >= monthStart) {
        actualMonthRevenue += Number(o.totalAmount || 0);
      }
    });

    const safeTarget = Math.max(1, Number(monthlyRevenueTarget || 500000));
    const rawPct = (actualMonthRevenue / safeTarget) * 100;
    const clampedPct = Math.min(100, Math.max(0, rawPct));
    const monthLabel = now.toLocaleDateString('en-IN', {
      month: 'long',
      year: 'numeric',
    });

    return {
      actualMonthRevenue,
      target: safeTarget,
      rawPct,
      clampedPct,
      monthLabel,
    };
  }, [orders, monthlyRevenueTarget]);

  // Row 3 Left & Right: Live Purifier Categories & Sales Breakdown
  const categoryBreakdown = useMemo(() => {
    const stats: Record<
      CategoryBucketKey,
      { label: CategoryBucketKey; revenue: number; unitsSold: number; skuCount: number }
    > = {
      'RO Systems': { label: 'RO Systems', revenue: 0, unitsSold: 0, skuCount: 0 },
      'UV Purifiers': { label: 'UV Purifiers', revenue: 0, unitsSold: 0, skuCount: 0 },
      'Commercial Dispensers': {
        label: 'Commercial Dispensers',
        revenue: 0,
        unitsSold: 0,
        skuCount: 0,
      },
      'Filters & Spares': { label: 'Filters & Spares', revenue: 0, unitsSold: 0, skuCount: 0 },
    };

    products.forEach((p) => {
      const bucket = classifyProductBucket(p, p.name);
      stats[bucket].skuCount += 1;
    });

    let totalSalesRevenue = 0;
    orders.forEach((o) => {
      if (o.status === 'Cancelled') return;
      (o.items || []).forEach((item) => {
        const prod = productById.get(item.productId);
        const bucket = classifyProductBucket(prod, item.name);
        const lineRev = Number(item.price || 0) * Number(item.quantity || 1);
        stats[bucket].revenue += lineRev;
        stats[bucket].unitsSold += Number(item.quantity || 1);
        totalSalesRevenue += lineRev;
      });
    });

    const list = CATEGORY_BUCKETS.map((key, idx) => {
      const row = stats[key];
      const sharePct =
        totalSalesRevenue > 0
          ? (row.revenue / totalSalesRevenue) * 100
          : products.length > 0
            ? (row.skuCount / products.length) * 100
            : 0;
      return {
        ...row,
        sharePct,
        color: DONUT_PALETTE[idx % DONUT_PALETTE.length],
      };
    });

    const sortedByRevenue = [...list].sort((a, b) => b.revenue - a.revenue);

    return {
      list,
      sortedByRevenue,
      totalSalesRevenue,
      hasLiveSales: totalSalesRevenue > 0,
    };
  }, [orders, products, productById]);

  // Row 3 Center: Stepped Order Fulfillment Funnel
  const funnelSteps = useMemo(() => {
    const placedCount = orders.length;
    const confirmedCount = orders.filter((o) => o.status === 'Processing').length;
    const shippedCount = orders.filter((o) => o.status === 'Shipped').length;
    const deliveredCount = orders.filter((o) => o.status === 'Delivered').length;
    const cancelledCount = orders.filter((o) => o.status === 'Cancelled').length;
    const maxCount = Math.max(1, placedCount);

    return [
      {
        label: 'Placed',
        statusTarget: 'All' as const,
        count: placedCount,
        widthPct: placedCount > 0 ? 100 : 0,
        barColor: '#668B83',
        badgeClass: 'bg-[#E3ECE9] text-[#3F635B]',
      },
      {
        label: 'Confirmed',
        statusTarget: 'Processing' as const,
        count: confirmedCount,
        widthPct: Math.max(confirmedCount > 0 ? 14 : 0, (confirmedCount / maxCount) * 100),
        barColor: '#7B9B93',
        badgeClass: 'bg-[#E6ECEE] text-[#44636C]',
      },
      {
        label: 'Shipped',
        statusTarget: 'Shipped' as const,
        count: shippedCount,
        widthPct: Math.max(shippedCount > 0 ? 14 : 0, (shippedCount / maxCount) * 100),
        barColor: '#91ABA4',
        badgeClass: 'bg-[#E5ECE9] text-[#4E7068]',
      },
      {
        label: 'Delivered',
        statusTarget: 'Delivered' as const,
        count: deliveredCount,
        widthPct: Math.max(deliveredCount > 0 ? 14 : 0, (deliveredCount / maxCount) * 100),
        barColor: '#4E746C',
        badgeClass: 'bg-[#DDEAE5] text-[#33574F]',
      },
      {
        label: 'Cancelled',
        statusTarget: 'Cancelled' as const,
        count: cancelledCount,
        widthPct: Math.max(cancelledCount > 0 ? 12 : 0, (cancelledCount / maxCount) * 100),
        barColor: '#B85C5C',
        badgeClass: 'bg-[#F7E8E8] text-[#9B4242]',
      },
    ];
  }, [orders]);

  // SVG Geometry for Row 2 Dual-Line Chart
  const svgChart = useMemo(() => {
    const W = 680;
    const H = 220;
    const padL = 56;
    const padR = 20;
    const padT = 18;
    const padB = 30;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const count = chartData.buckets.length;

    const revPts = chartData.buckets.map((b, i) => {
      const x = count <= 1 ? padL + plotW / 2 : padL + (i / (count - 1)) * plotW;
      const y = padT + plotH - (b.revenue / chartData.maxRevenue) * plotH;
      return { x, y };
    });

    const ordPts = chartData.buckets.map((b, i) => {
      const x = count <= 1 ? padL + plotW / 2 : padL + (i / (count - 1)) * plotW;
      const y = padT + plotH - (b.orderCount / chartData.maxOrders) * plotH;
      return { x, y };
    });

    const revPath = buildSmoothSvgPath(revPts);
    const ordPath = buildSmoothSvgPath(ordPts);
    const areaPath =
      revPts.length > 0
        ? `${revPath} L ${revPts[revPts.length - 1].x.toFixed(2)} ${(padT + plotH).toFixed(2)} L ${revPts[0].x.toFixed(2)} ${(padT + plotH).toFixed(2)} Z`
        : '';

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
      y: padT + plotH - ratio * plotH,
      value: ratio * chartData.maxRevenue,
    }));

    return { W, H, padL, padR, padT, padB, plotW, plotH, revPts, ordPts, revPath, ordPath, areaPath, yTicks };
  }, [chartData]);

  // Semi-circular Gauge Geometry
  const gaugeRadius = 82;
  const gaugeArcLength = Math.PI * gaugeRadius;
  const gaugeOffset = gaugeArcLength * (1 - monthlyGauge.clampedPct / 100);

  // Donut Ring Geometry
  const donutRadius = 56;
  const donutCircumference = 2 * Math.PI * donutRadius;

  const activeHoverBucket =
    hoveredIdx !== null && chartData.buckets[hoveredIdx]
      ? chartData.buckets[hoveredIdx]
      : null;

  return (
    <div className="space-y-5">
      {/* ROW 1: 3-Column KPI Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* KPI 1: Total Revenue */}
        <div
          onClick={() => onSelectOrdersWithStatus('All')}
          className="bg-[#EAEDE6] hover:border-[#668B83] border border-[#DCDFD6] rounded-2xl p-5 shadow-card transition-all cursor-pointer"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#5E6B65]">
              Total Revenue
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#E3ECE9] text-[#3F635B] border border-[#C5D8D2] tabular-nums">
              <IndianRupee className="w-3 h-3" />
              Avg {formatCompactINR(kpi.avgOrderValue)}
            </span>
          </div>

          <div className="mt-3 text-2xl sm:text-[28px] font-extrabold text-[#1F2724] tracking-tight tabular-nums leading-tight">
            {formatINR(kpi.totalRevenue)}
          </div>

          <div className="mt-3 pt-2.5 border-t border-[#D7DBD1] flex items-center justify-between text-[11px]">
            <span
              className={`inline-flex items-center gap-1 font-semibold tabular-nums ${
                kpi.revTrendPct >= 0 ? 'text-[#3F635B]' : 'text-[#9B4242]'
              }`}
            >
              {kpi.revTrendPct >= 0 ? (
                <TrendingUp className="w-3.5 h-3.5" />
              ) : (
                <TrendingDown className="w-3.5 h-3.5" />
              )}
              {kpi.hasPriorRevBaseline
                ? `${kpi.revTrendPct >= 0 ? '+' : ''}${kpi.revTrendPct.toFixed(1)}% vs prior 30d`
                : 'Live non-cancelled sales'}
            </span>
            <span className="text-[#5E6B65] font-medium">Last 30d</span>
          </div>
        </div>

        {/* KPI 2: Total Orders */}
        <div
          onClick={() => onSelectOrdersWithStatus('All')}
          className="bg-[#EAEDE6] hover:border-[#668B83] border border-[#DCDFD6] rounded-2xl p-5 shadow-card transition-all cursor-pointer"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#5E6B65]">
              Total Orders
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#E3ECE9] text-[#3F635B] border border-[#C5D8D2] tabular-nums">
              <ShoppingBag className="w-3 h-3" />
              {kpi.deliveredCount} delivered
            </span>
          </div>

          <div className="mt-3 text-2xl sm:text-[28px] font-extrabold text-[#1F2724] tracking-tight tabular-nums leading-tight">
            {kpi.totalOrders.toLocaleString('en-IN')}
          </div>

          <div className="mt-3 pt-2.5 border-t border-[#D7DBD1] flex items-center justify-between text-[11px]">
            <span
              className={`inline-flex items-center gap-1 font-semibold tabular-nums ${
                kpi.ordTrendPct >= 0 ? 'text-[#3F635B]' : 'text-[#9B4242]'
              }`}
            >
              {kpi.ordTrendPct >= 0 ? (
                <TrendingUp className="w-3.5 h-3.5" />
              ) : (
                <TrendingDown className="w-3.5 h-3.5" />
              )}
              {kpi.hasPriorOrdBaseline
                ? `${kpi.ordTrendPct >= 0 ? '+' : ''}${kpi.ordTrendPct.toFixed(1)}% vs prior 30d`
                : `${kpi.pendingCount} pending review`}
            </span>
            <span className="text-[#8C7440] font-semibold tabular-nums">
              {kpi.pendingCount} awaiting dispatch
            </span>
          </div>
        </div>

        {/* KPI 3: Active Customers & Products */}
        <div
          onClick={() => onSelectTab('customers')}
          className="bg-[#EAEDE6] hover:border-[#668B83] border border-[#DCDFD6] rounded-2xl p-5 shadow-card transition-all cursor-pointer"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#5E6B65]">
              Active Customers &amp; Products
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#F5EFE0] text-[#8C7440] border border-[#E4D6B6] tabular-nums">
              <Users className="w-3 h-3" />
              {kpi.verifiedDealers} B2B dealers
            </span>
          </div>

          <div className="mt-3 flex items-baseline gap-2.5 leading-tight">
            <span className="text-2xl sm:text-[28px] font-extrabold text-[#1F2724] tracking-tight tabular-nums">
              {kpi.customerCount.toLocaleString('en-IN')}
            </span>
            <span className="text-xs font-bold text-[#5E6B65] tabular-nums">
              Accounts · {kpi.totalProducts} Products
            </span>
          </div>

          <div className="mt-3 pt-2.5 border-t border-[#D7DBD1] flex items-center justify-between text-[11px]">
            <span className="font-semibold text-[#3F635B] tabular-nums">
              {kpi.activeBuyers30} ordered in last 30d
            </span>
            <span className="text-[#5E6B65] font-semibold tabular-nums">
              {kpi.inStockProducts} SKUs in stock
            </span>
          </div>
        </div>
      </div>

      {/* ROW 2: 2-Column Asymmetric Analytics (2:1 Ratio) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left (2/3 width): Revenue & Order Analytics Dual-Line Chart */}
        <div className="lg:col-span-2 bg-[#EAEDE6] border border-[#DCDFD6] rounded-2xl p-5 shadow-card flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-sm font-bold text-[#1F2724] tracking-tight">
                Revenue &amp; Order Analytics
              </h2>
              <p className="text-[11px] text-[#5E6B65] mt-0.5 tabular-nums">
                {formatINR(chartData.periodRevenue)} across {chartData.periodOrders} orders in selected window
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden sm:flex items-center gap-3 text-[11px] font-semibold text-[#55625D]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#668B83]" />
                  Revenue
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#C1A66B]" />
                  Orders
                </span>
              </div>

              <select
                value={timeframe}
                onChange={(e) => {
                  setHoveredIdx(null);
                  setTimeframe(e.target.value as '7d' | '30d');
                }}
                aria-label="Analytics timeframe"
                className="h-8 px-2.5 rounded-lg bg-[#F4F5F0] border border-[#D4D9CE] text-xs font-semibold text-[#1F2724] focus:outline-none focus:border-[#668B83] cursor-pointer"
              >
                <option value="7d">Last 7 Days</option>
                <option value="30d">Last 30 Days</option>
              </select>
            </div>
          </div>

          {/* Interactive SVG Dual-Line Chart */}
          <div className="relative bg-white/75 border border-[#DCDFD6] rounded-xl p-3">
            {activeHoverBucket && hoveredIdx !== null && (
              <div
                className="absolute top-3 z-20 pointer-events-none bg-white border border-[#DCDFD6] rounded-xl px-3 py-2 shadow-dropdown text-[11px] min-w-[155px]"
                style={{
                  left:
                    hoveredIdx > chartData.buckets.length / 2
                      ? '16px'
                      : undefined,
                  right:
                    hoveredIdx <= chartData.buckets.length / 2
                      ? '16px'
                      : undefined,
                }}
              >
                <p className="font-bold text-[#1F2724] mb-1">{activeHoverBucket.fullLabel}</p>
                <div className="flex items-center justify-between gap-3 text-[#55625D]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#668B83]" />
                    Revenue:
                  </span>
                  <span className="font-bold text-[#1F2724] tabular-nums">
                    {formatINR(activeHoverBucket.revenue)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 text-[#55625D] mt-0.5">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#C1A66B]" />
                    Orders:
                  </span>
                  <span className="font-bold text-[#8C7440] tabular-nums">
                    {activeHoverBucket.orderCount}
                  </span>
                </div>
              </div>
            )}

            <svg
              viewBox={`0 0 ${svgChart.W} ${svgChart.H}`}
              className="w-full h-56 overflow-visible select-none"
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <defs>
                <linearGradient id="sageAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#668B83" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#668B83" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Horizontal Grid Lines + Y Labels */}
              {svgChart.yTicks.map((tick, idx) => (
                <g key={idx}>
                  <line
                    x1={svgChart.padL}
                    x2={svgChart.W - svgChart.padR}
                    y1={tick.y}
                    y2={tick.y}
                    stroke="#E3E6DE"
                    strokeDasharray="3 3"
                    strokeWidth="1"
                  />
                  <text
                    x={svgChart.padL - 8}
                    y={tick.y + 3.5}
                    textAnchor="end"
                    fontSize="10"
                    fontWeight="600"
                    fill="#7C8882"
                  >
                    {formatCompactINR(tick.value)}
                  </text>
                </g>
              ))}

              {/* Revenue Area + Smooth Line */}
              {svgChart.areaPath && <path d={svgChart.areaPath} fill="url(#sageAreaGrad)" />}
              {svgChart.revPath && (
                <path
                  d={svgChart.revPath}
                  fill="none"
                  stroke="#668B83"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              )}

              {/* Order Count Secondary Smooth Line */}
              {svgChart.ordPath && (
                <path
                  d={svgChart.ordPath}
                  fill="none"
                  stroke="#C1A66B"
                  strokeWidth="2"
                  strokeDasharray="5 3"
                  strokeLinecap="round"
                />
              )}

              {/* Active Crosshair */}
              {hoveredIdx !== null && svgChart.revPts[hoveredIdx] && (
                <g>
                  <line
                    x1={svgChart.revPts[hoveredIdx].x}
                    x2={svgChart.revPts[hoveredIdx].x}
                    y1={svgChart.padT}
                    y2={svgChart.padT + svgChart.plotH}
                    stroke="#668B83"
                    strokeOpacity="0.4"
                    strokeDasharray="3 3"
                    strokeWidth="1.2"
                  />
                  <circle
                    cx={svgChart.ordPts[hoveredIdx].x}
                    cy={svgChart.ordPts[hoveredIdx].y}
                    r="4.5"
                    fill="#C1A66B"
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                  <circle
                    cx={svgChart.revPts[hoveredIdx].x}
                    cy={svgChart.revPts[hoveredIdx].y}
                    r="5.5"
                    fill="#668B83"
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                </g>
              )}

              {/* X-Axis Dates & Invisible Hover Hit Columns */}
              {chartData.buckets.map((bucket, idx) => {
                const pt = svgChart.revPts[idx];
                const stepW =
                  chartData.buckets.length <= 1
                    ? svgChart.plotW
                    : svgChart.plotW / (chartData.buckets.length - 1);
                const showLabel =
                  timeframe === '7d' ||
                  idx === 0 ||
                  idx === chartData.buckets.length - 1 ||
                  idx % 5 === 0;

                return (
                  <g key={bucket.dateKey}>
                    {showLabel && (
                      <text
                        x={pt.x}
                        y={svgChart.H - 8}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="600"
                        fill={hoveredIdx === idx ? '#1F2724' : '#7C8882'}
                      >
                        {bucket.shortLabel}
                      </text>
                    )}
                    <rect
                      x={pt.x - stepW / 2}
                      y={svgChart.padT}
                      width={Math.max(10, stepW)}
                      height={svgChart.plotH + svgChart.padB}
                      fill="transparent"
                      className="cursor-crosshair"
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onFocus={() => setHoveredIdx(idx)}
                    />
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Right (1/3 width): Monthly Revenue Target Semi-Circular Gauge */}
        <div className="bg-[#EAEDE6] border border-[#DCDFD6] rounded-2xl p-5 shadow-card flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#1F2724] tracking-tight">
                Monthly Revenue Target
              </h2>
              <p className="text-[11px] text-[#5E6B65] mt-0.5">{monthlyGauge.monthLabel}</p>
            </div>
            <button
              type="button"
              onClick={() => onSelectTab('settings')}
              title="Configure Monthly Target"
              className="p-1.5 rounded-lg bg-[#F4F5F0] border border-[#D4D9CE] text-[#5E6B65] hover:text-[#668B83] hover:border-[#668B83] cursor-pointer transition-colors"
            >
              <Target className="w-4 h-4" />
            </button>
          </div>

          {/* Semi-Circular Gauge SVG */}
          <div className="flex flex-col items-center justify-center my-3">
            <div className="relative w-full max-w-[230px]">
              <svg viewBox="0 0 210 120" className="w-full h-auto overflow-visible">
                {/* Background Track Arc */}
                <path
                  d={`M 23 102 A ${gaugeRadius} ${gaugeRadius} 0 0 1 187 102`}
                  fill="none"
                  stroke="#D7DBD1"
                  strokeWidth="15"
                  strokeLinecap="round"
                />
                {/* Active Completion Arc */}
                <path
                  d={`M 23 102 A ${gaugeRadius} ${gaugeRadius} 0 0 1 187 102`}
                  fill="none"
                  stroke="#668B83"
                  strokeWidth="15"
                  strokeLinecap="round"
                  strokeDasharray={gaugeArcLength}
                  strokeDashoffset={gaugeOffset}
                />
                {/* Gold Baseline Marker */}
                <circle cx="187" cy="102" r="4" fill="#C1A66B" />
              </svg>

              <div className="absolute inset-x-0 bottom-1 flex flex-col items-center">
                <span className="text-2xl sm:text-[28px] font-extrabold text-[#1F2724] tabular-nums leading-none">
                  {monthlyGauge.rawPct.toFixed(1)}%
                </span>
                <span className="text-[11px] font-semibold text-[#5E6B65] mt-1">
                  Target Achieved
                </span>
              </div>
            </div>
          </div>

          {/* Two-Column Target vs Actual Summary Footer */}
          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[#D7DBD1]">
            <div className="bg-[#F4F5F0] rounded-xl p-3 border border-[#DCDFD6]">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#7C8882] block">
                Monthly Target
              </span>
              <span className="text-sm font-extrabold text-[#1F2724] tabular-nums mt-0.5 block">
                {formatINR(monthlyGauge.target)}
              </span>
            </div>
            <div className="bg-[#F4F5F0] rounded-xl p-3 border border-[#DCDFD6]">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#7C8882] block">
                Actual Revenue
              </span>
              <span className="text-sm font-extrabold text-[#53746D] tabular-nums mt-0.5 block">
                {formatINR(monthlyGauge.actualMonthRevenue)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ROW 3: 3-Column Operational Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left: Top Purifier Categories Progress Bars */}
        <div className="bg-[#EAEDE6] border border-[#DCDFD6] rounded-2xl p-5 shadow-card flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-[#1F2724] tracking-tight">
                Top Purifier Categories
              </h2>
              <p className="text-[11px] text-[#5E6B65] mt-0.5">
                {categoryBreakdown.hasLiveSales
                  ? 'Live sales share & active SKU count'
                  : 'Catalog SKU distribution across lines'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectTab('products')}
              className="text-[11px] font-semibold text-[#668B83] hover:underline flex items-center gap-0.5 cursor-pointer"
            >
              Catalog <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-3.5">
            {categoryBreakdown.list.map((cat) => (
              <div key={cat.label}>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-semibold text-[#1F2724]">{cat.label}</span>
                  <div className="flex items-center gap-2 tabular-nums">
                    <span className="text-[11px] text-[#5E6B65] font-medium">
                      {cat.skuCount} SKUs
                    </span>
                    <span className="font-bold text-[#1F2724]">
                      {cat.sharePct.toFixed(0)}%
                    </span>
                  </div>
                </div>
                <div className="w-full h-2.5 rounded-full bg-[#D7DBD1] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(cat.sharePct > 0 ? 4 : 0, Math.min(100, cat.sharePct))}%`,
                      backgroundColor: cat.color,
                    }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] text-[#7C8882] mt-1 tabular-nums">
                  <span>{cat.unitsSold} units ordered</span>
                  <span className="font-semibold text-[#55625D]">{formatINR(cat.revenue)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Center: Clickable Order Fulfillment Funnel */}
        <div className="bg-[#EAEDE6] border border-[#DCDFD6] rounded-2xl p-5 shadow-card flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-[#1F2724] tracking-tight">
                Order Fulfillment Funnel
              </h2>
              <p className="text-[11px] text-[#5E6B65] mt-0.5">
                Click any stage to filter live orders
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectOrdersWithStatus('All')}
              className="text-[11px] font-semibold text-[#668B83] hover:underline flex items-center gap-0.5 cursor-pointer"
            >
              All Orders <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-2.5">
            {funnelSteps.map((step) => (
              <button
                key={step.label}
                type="button"
                onClick={() => onSelectOrdersWithStatus(step.statusTarget)}
                className="w-full text-left group bg-[#F4F5F0] hover:bg-white border border-[#DCDFD6] hover:border-[#668B83] rounded-xl px-3.5 py-2.5 transition-all cursor-pointer"
              >
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-bold text-[#1F2724] group-hover:text-[#53746D] flex items-center gap-1.5">
                    <span>{step.label}</span>
                    <ChevronRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity text-[#668B83]" />
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${step.badgeClass}`}
                  >
                    {step.count}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#E1E5DC] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, step.widthPct)}%`,
                      backgroundColor: step.barColor,
                    }}
                  />
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Right: Top Sales Breakdown Donut Ring */}
        <div className="bg-[#EAEDE6] border border-[#DCDFD6] rounded-2xl p-5 shadow-card flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-bold text-[#1F2724] tracking-tight">
              Top Sales Breakdown
            </h2>
            <p className="text-[11px] text-[#5E6B65] mt-0.5">
              Revenue distribution by product category
            </p>
          </div>

          {/* Donut Chart with Total Revenue Centered */}
          <div className="flex items-center justify-center my-3">
            <div className="relative w-40 h-40">
              <svg viewBox="0 0 144 144" className="w-full h-full -rotate-90">
                <circle
                  cx="72"
                  cy="72"
                  r={donutRadius}
                  fill="none"
                  stroke="#D7DBD1"
                  strokeWidth="18"
                />
                {categoryBreakdown.totalSalesRevenue > 0 &&
                  (() => {
                    let runningOffset = 0;
                    return categoryBreakdown.sortedByRevenue.map((seg) => {
                      if (seg.revenue <= 0) return null;
                      const pct = seg.revenue / categoryBreakdown.totalSalesRevenue;
                      const segLen = pct * donutCircumference;
                      const dashArray = `${segLen} ${donutCircumference - segLen}`;
                      const offset = -runningOffset;
                      runningOffset += segLen;
                      return (
                        <circle
                          key={seg.label}
                          cx="72"
                          cy="72"
                          r={donutRadius}
                          fill="none"
                          stroke={seg.color}
                          strokeWidth="18"
                          strokeDasharray={dashArray}
                          strokeDashoffset={offset}
                        />
                      );
                    });
                  })()}
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#7C8882]">
                  Total Sales
                </span>
                <span className="text-sm font-extrabold text-[#1F2724] tabular-nums mt-0.5">
                  {formatCompactINR(categoryBreakdown.totalSalesRevenue)}
                </span>
              </div>
            </div>
          </div>

          {/* Itemized Legend */}
          <div className="space-y-2 pt-3 border-t border-[#D7DBD1]">
            {categoryBreakdown.sortedByRevenue.map((seg) => (
              <div
                key={seg.label}
                className="flex items-center justify-between text-xs gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span className="font-semibold text-[#1F2724] truncate">{seg.label}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0 tabular-nums">
                  <span className="text-[11px] font-semibold text-[#5E6B65]">
                    {categoryBreakdown.totalSalesRevenue > 0
                      ? `${((seg.revenue / categoryBreakdown.totalSalesRevenue) * 100).toFixed(0)}%`
                      : '0%'}
                  </span>
                  <span className="font-bold text-[#1F2724]">{formatINR(seg.revenue)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
