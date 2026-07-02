"use client";
import React, { useState, useEffect, useCallback } from 'react';
import {
  BarChart4, RefreshCw, TrendingUp, CheckCircle, XCircle, Clock, Loader2,
  Globe, Zap, Target, Calendar, ArrowUpRight, ArrowDownRight
} from 'lucide-react';

const PLATFORM_LABELS: Record<string, string> = {
  xiaohongshu: '小红书', redbook: '小红书', zhihu: '知乎', douyin: '抖音',
  tiktok: 'TikTok', wechat: '微信', linkedin: 'LinkedIn',
  media: '媒体发稿', baike: '百科', wiki: 'Wiki',
};

const PLATFORM_COLORS: Record<string, string> = {
  xiaohongshu: 'bg-red-500', redbook: 'bg-red-500', zhihu: 'bg-blue-500',
  douyin: 'bg-pink-500', tiktok: 'bg-slate-400', wechat: 'bg-green-500',
  linkedin: 'bg-sky-600', media: 'bg-purple-500', baike: 'bg-amber-500',
  wiki: 'bg-amber-500', unknown: 'bg-slate-500',
};

const STATUS_COLORS: Record<string, string> = {
  queued: 'text-yellow-400 bg-yellow-500/10',
  claimed: 'text-blue-400 bg-blue-500/10',
  running: 'text-blue-400 bg-blue-500/10',
  success: 'text-green-400 bg-green-500/10',
  failed: 'text-red-400 bg-red-500/10',
};

export default function AnalyticsPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [days, setDays] = useState(30);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token') || '';
      const res = await fetch(`/api/v1/marketing/analytics?days=${days}`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (res.ok) {
        setData(await res.json());
      }
    } catch (e) {
      console.error('Analytics fetch error:', e);
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const s = data?.summary;
  const platforms = data?.by_platform || [];
  const types = data?.by_type || [];
  const trend = data?.daily_trend || [];
  const recent = data?.recent_jobs || [];

  // Max value for trend chart scaling
  const maxTrend = Math.max(...trend.map((d: any) => d.total || 0), 1);

  return (
    <div className="h-full w-full p-6 text-slate-100 flex flex-col gap-6 overflow-y-auto">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-violet-400 to-indigo-400">
            营销分析 (Marketing Analytics)
          </h1>
          <p className="text-sm text-slate-400 mt-1">RPA 任务执行数据分析 — 平台投放效果总览</p>
        </div>
        <div className="flex items-center gap-3">
          {/* Date Range Selector */}
          <div className="flex bg-white/5 rounded-lg border border-white/10 overflow-hidden text-xs">
            {[7, 14, 30].map(d => (
              <button
                key={d}
                onClick={() => setDays(d)}
                className={`px-3 py-1.5 transition-all ${days === d
                  ? 'bg-indigo-500/30 text-indigo-300 font-medium'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
                  }`}
              >
                {d}天
              </button>
            ))}
          </div>
          <button onClick={fetchData} className="p-2 hover:bg-white/10 rounded-lg transition-colors">
            <RefreshCw size={16} className={`text-slate-400 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex-1 flex items-center justify-center">
          <Loader2 size={32} className="animate-spin text-indigo-400" />
        </div>
      ) : !s || s.total === 0 ? (
        <div className="flex-1 flex items-center justify-center border border-dashed border-white/10 rounded-xl bg-white/[0.02]">
          <div className="text-center text-slate-500">
            <BarChart4 size={48} className="mx-auto mb-4 opacity-50" />
            <p className="text-base">近 {days} 天暂无营销数据</p>
            <p className="text-xs mt-2">前往「全域投放」创建分发任务以生成分析数据</p>
          </div>
        </div>
      ) : (
        <>
          {/* KPI Summary Cards */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <StatCard icon={Zap} label="总任务" value={s.total} color="text-indigo-400" />
            <StatCard icon={CheckCircle} label="成功" value={s.success} color="text-green-400" />
            <StatCard icon={XCircle} label="失败" value={s.failed} color="text-red-400" />
            <StatCard icon={TrendingUp} label="成功率" value={`${s.success_rate}%`} color="text-emerald-400" highlight />
            <StatCard icon={Clock} label="执行中" value={s.running || 0} color="text-blue-400" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Daily Trend Chart */}
            <div className="lg:col-span-2 glass-panel p-6 flex flex-col">
              <h3 className="font-semibold text-sm flex items-center gap-2 mb-4">
                <Calendar size={16} className="text-indigo-400" />
                每日执行趋势
              </h3>
              <div className="flex-1 flex items-end gap-1 min-h-[180px]">
                {trend.length === 0 ? (
                  <div className="flex-1 flex items-center justify-center text-slate-600 text-sm">暂无趋势数据</div>
                ) : (
                  trend.map((d: any, i: number) => {
                    const h = Math.max(((d.total || 0) / maxTrend) * 100, 4);
                    const sh = Math.max(((d.success || 0) / maxTrend) * 100, 0);
                    const fh = Math.max(((d.failed || 0) / maxTrend) * 100, 0);
                    return (
                      <div key={i} className="flex-1 flex flex-col items-center gap-1 group relative min-w-[14px]">
                        {/* Tooltip */}
                        <div className="absolute bottom-full mb-2 hidden group-hover:block z-20 pointer-events-none">
                          <div className="bg-slate-800 border border-white/10 rounded-lg px-3 py-2 text-[10px] whitespace-nowrap shadow-xl">
                            <p className="font-medium text-white">{d.date}</p>
                            <p className="text-slate-400">总计: {d.total}</p>
                            <p className="text-green-400">成功: {d.success}</p>
                            {d.failed > 0 && <p className="text-red-400">失败: {d.failed}</p>}
                          </div>
                        </div>
                        {/* Bar */}
                        <div className="w-full flex flex-col rounded-t-sm overflow-hidden" style={{ height: `${h}%` }}>
                          <div className="flex-1 bg-indigo-500/60 rounded-t-sm" style={{ height: `${100 - ((sh + fh) / Math.max(h, 1)) * 100}%` }} />
                          <div className="bg-green-500/70" style={{ height: `${(sh / Math.max(h, 1)) * 100}%` }} />
                          {d.failed > 0 && <div className="bg-red-500/70" style={{ height: `${(fh / Math.max(h, 1)) * 100}%` }} />}
                        </div>
                        {/* Label */}
                        <span className="text-[9px] text-slate-600 -rotate-45 origin-top-left mt-1 whitespace-nowrap">{d.date}</span>
                      </div>
                    );
                  })
                )}
              </div>
              <div className="flex items-center gap-4 mt-4 text-[10px] text-slate-500">
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-indigo-500/60" /> 总计</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-green-500/70" /> 成功</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-red-500/70" /> 失败</span>
              </div>
            </div>

            {/* Platform Breakdown */}
            <div className="glass-panel p-6 flex flex-col">
              <h3 className="font-semibold text-sm flex items-center gap-2 mb-4">
                <Globe size={16} className="text-violet-400" />
                平台分布
              </h3>
              <div className="flex-1 space-y-3 overflow-y-auto">
                {platforms.map((p: any) => {
                  const rate = p.total > 0 ? Math.round((p.success / p.total) * 100) : 0;
                  const color = PLATFORM_COLORS[p.platform] || 'bg-slate-500';
                  const label = PLATFORM_LABELS[p.platform] || p.platform;
                  return (
                    <div key={p.platform} className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className={`w-2.5 h-2.5 rounded-full ${color}`} />
                          <span className="text-sm text-slate-200">{label}</span>
                        </div>
                        <div className="flex items-center gap-3 text-xs">
                          <span className="text-slate-400">{p.total}次</span>
                          <span className={`font-medium ${rate >= 80 ? 'text-green-400' : rate >= 50 ? 'text-yellow-400' : 'text-red-400'}`}>
                            {rate}%
                          </span>
                        </div>
                      </div>
                      {/* Progress bar */}
                      <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                        <div className={`h-full ${color} rounded-full transition-all`} style={{ width: `${rate}%` }} />
                      </div>
                    </div>
                  );
                })}
                {platforms.length === 0 && (
                  <div className="text-center text-slate-600 text-sm py-8">暂无数据</div>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Task Type Breakdown */}
            <div className="glass-panel p-6">
              <h3 className="font-semibold text-sm flex items-center gap-2 mb-4">
                <Target size={16} className="text-amber-400" />
                任务类型分布
              </h3>
              <div className="space-y-3">
                {types.map((t: any) => {
                  const pct = s.total > 0 ? Math.round((t.total / s.total) * 100) : 0;
                  return (
                    <div key={t.type} className="flex items-center gap-3">
                      <div className="w-16 text-xs text-slate-400 truncate">{t.type}</div>
                      <div className="flex-1 h-6 bg-white/5 rounded overflow-hidden relative">
                        <div className="h-full bg-amber-500/40 rounded" style={{ width: `${pct}%` }} />
                        <span className="absolute inset-0 flex items-center justify-center text-[10px] font-medium text-slate-300">
                          {t.total}次 ({pct}%)
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-500 w-14 text-right">
                        {t.success}✓ {t.failed > 0 && <span className="text-red-400">{t.failed}✗</span>}
                      </div>
                    </div>
                  );
                })}
                {types.length === 0 && (
                  <div className="text-center text-slate-600 text-sm py-4">暂无数据</div>
                )}
              </div>
            </div>

            {/* Recent Jobs */}
            <div className="lg:col-span-2 glass-panel p-6 flex flex-col">
              <h3 className="font-semibold text-sm flex items-center gap-2 mb-4">
                <Clock size={16} className="text-cyan-400" />
                最近任务
              </h3>
              <div className="flex-1 overflow-y-auto space-y-1.5">
                {recent.map((j: any) => {
                  const statusClass = STATUS_COLORS[j.status] || STATUS_COLORS.queued;
                  const label = PLATFORM_LABELS[j.platform] || j.platform || '-';
                  return (
                    <div key={j.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-white/[0.03] transition-colors">
                      <span className={`text-[10px] px-2 py-0.5 rounded-full ${statusClass} font-medium`}>
                        {j.status}
                      </span>
                      <span className="text-xs text-slate-400 w-16 truncate">{label}</span>
                      <span className="text-xs text-slate-300 flex-1 truncate">
                        {j.title || j.job_type || '-'}
                      </span>
                      <span className="text-[10px] text-slate-600 whitespace-nowrap">
                        {j.created_at ? new Date(j.created_at).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-'}
                      </span>
                    </div>
                  );
                })}
                {recent.length === 0 && (
                  <div className="text-center text-slate-600 text-sm py-8">暂无任务</div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function StatCard({ icon: Icon, label, value, color, highlight }: any) {
  return (
    <div className={`glass-panel p-4 flex items-center gap-3 ${highlight ? 'ring-1 ring-emerald-500/30' : ''}`}>
      <div className={`w-10 h-10 rounded-lg ${color} bg-white/5 flex items-center justify-center`}>
        <Icon size={20} className={color} />
      </div>
      <div>
        <p className={`text-2xl font-bold ${color}`}>{value}</p>
        <p className="text-[10px] text-slate-500 uppercase tracking-wider">{label}</p>
      </div>
    </div>
  );
}
