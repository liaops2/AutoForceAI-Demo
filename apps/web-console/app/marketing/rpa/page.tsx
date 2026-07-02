"use client";
import React, { useState, useEffect, useCallback } from 'react';
import { Cpu, Play, RefreshCw, Loader2, CheckCircle, Clock, XCircle, AlertCircle, Activity, Terminal, ChevronDown, ChevronRight, Trash2 } from 'lucide-react';

const STATUS_MAP: Record<string, { label: string; icon: any; color: string; bg: string }> = {
    queued: { label: '队列中', icon: Clock, color: 'text-yellow-400', bg: 'bg-yellow-500/10' },
    running: { label: '执行中', icon: Loader2, color: 'text-blue-400', bg: 'bg-blue-500/10' },
    success: { label: '成功', icon: CheckCircle, color: 'text-green-400', bg: 'bg-green-500/10' },
    failed: { label: '失败', icon: XCircle, color: 'text-red-400', bg: 'bg-red-500/10' },
    cancelled: { label: '已取消', icon: AlertCircle, color: 'text-slate-400', bg: 'bg-slate-500/10' },
};

const TYPE_LABELS: Record<string, string> = {
    publish: '发布内容',
    publish_content: '发布内容',
    view_browser: '预览页面',
    social_qa: '知乎问答',
    media: '媒体发稿',
    branding_monitor: '品牌监控',
};

export default function RPAPage() {
    const [jobs, setJobs] = useState<any[]>([]);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(true);
    const [expandedJob, setExpandedJob] = useState<number | null>(null);
    const [filterStatus, setFilterStatus] = useState<string>('');
    const [autoRefresh, setAutoRefresh] = useState(true);

    const fetchJobs = useCallback(async () => {
        try {
            const token = localStorage.getItem('token') || '';
            const params = new URLSearchParams({ limit: '50' });
            if (filterStatus) params.set('job_type', filterStatus);

            const res = await fetch(`/api/v1/rpa/jobs?${params}`, {
                headers: { 'Authorization': `Bearer ${token}` },
            });
            if (res.ok) {
                const data = await res.json();
                setJobs(data.items || []);
                setTotal(data.total || 0);
            }
        } catch (e) {
            console.error('Failed to fetch RPA jobs:', e);
        } finally {
            setLoading(false);
        }
    }, [filterStatus]);

    useEffect(() => {
        fetchJobs();
        const interval = autoRefresh ? setInterval(fetchJobs, 5000) : null;
        return () => { if (interval) clearInterval(interval); };
    }, [fetchJobs, autoRefresh]);

    const handleRetry = async (jobId: number) => {
        const token = localStorage.getItem('token') || '';
        await fetch(`/api/v1/rpa/tasks/${jobId}/retry`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}` },
        });
        fetchJobs();
    };

    const handleCancel = async (jobId: number) => {
        const token = localStorage.getItem('token') || '';
        await fetch(`/api/v1/rpa/tasks/${jobId}/cancel`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}` },
        });
        fetchJobs();
    };

    const formatDate = (dateStr: string) => {
        if (!dateStr) return '-';
        const d = new Date(dateStr);
        return `${d.getMonth()+1}/${d.getDate()} ${d.getHours().toString().padStart(2,'0')}:${d.getMinutes().toString().padStart(2,'0')}:${d.getSeconds().toString().padStart(2,'0')}`;
    };

    // Stats
    const stats = {
        queued: jobs.filter(j => j.status === 'queued').length,
        running: jobs.filter(j => j.status === 'running').length,
        success: jobs.filter(j => j.status === 'success').length,
        failed: jobs.filter(j => j.status === 'failed').length,
    };

    return (
        <div className="h-full w-full p-6 text-slate-100 flex flex-col gap-6 overflow-y-auto">
            {/* Header */}
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-teal-400">
                        RPA 任务中心
                    </h1>
                    <p className="text-sm text-slate-400 mt-1">RPA Worker 自动化执行引擎 — 浏览器自动化任务监控</p>
                </div>
                <div className="flex items-center gap-3">
                    <button
                        onClick={() => setAutoRefresh(!autoRefresh)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                            autoRefresh ? 'bg-green-500/20 border-green-500/50 text-green-300' : 'bg-white/5 border-white/5 text-slate-400'
                        }`}
                    >
                        <Activity size={12} className="inline mr-1" />
                        {autoRefresh ? '自动刷新 ON' : '自动刷新 OFF'}
                    </button>
                    <button onClick={fetchJobs} className="p-2 hover:bg-white/10 rounded-lg transition-colors">
                        <RefreshCw size={16} className="text-slate-400" />
                    </button>
                </div>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-4 gap-4">
                {[
                    { label: '队列中', value: stats.queued, color: 'text-yellow-400', icon: Clock },
                    { label: '执行中', value: stats.running, color: 'text-blue-400', icon: Loader2 },
                    { label: '已完成', value: stats.success, color: 'text-green-400', icon: CheckCircle },
                    { label: '失败', value: stats.failed, color: 'text-red-400', icon: XCircle },
                ].map((s) => (
                    <div key={s.label} className="glass-panel p-4 flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-lg ${s.color} bg-white/5 flex items-center justify-center`}>
                            <s.icon size={20} className={s.color} />
                        </div>
                        <div>
                            <p className="text-2xl font-bold text-white">{s.value}</p>
                            <p className="text-xs text-slate-500">{s.label}</p>
                        </div>
                    </div>
                ))}
            </div>

            {/* Worker Status */}
            <div className="glass-panel p-4 flex items-center gap-4">
                <div className="w-3 h-3 rounded-full bg-green-500 animate-pulse" />
                <div className="flex-1">
                    <p className="text-sm font-medium text-white">RPA Worker 在线</p>
                    <p className="text-xs text-slate-500">Worker ID: worker_01 | 轮询间隔: 5s | 引擎: Playwright + Chromium</p>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-400">
                    <Cpu size={14} />
                    <span>总任务: {total}</span>
                </div>
            </div>

            {/* Task List */}
            <div className="glass-panel p-6 flex-1 flex flex-col min-h-0">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="font-semibold text-sm flex items-center gap-2">
                        <Terminal size={16} className="text-teal-400" />
                        任务列表 ({total})
                    </h3>
                </div>

                {loading ? (
                    <div className="flex-1 flex items-center justify-center">
                        <Loader2 size={24} className="animate-spin text-slate-500" />
                    </div>
                ) : jobs.length === 0 ? (
                    <div className="flex-1 flex items-center justify-center border border-dashed border-white/10 rounded-xl">
                        <div className="text-center text-slate-500">
                            <Cpu size={40} className="mx-auto mb-3 opacity-30" />
                            <p className="text-sm">暂无 RPA 任务</p>
                            <p className="text-xs mt-1">前往「全域投放」创建分发任务</p>
                        </div>
                    </div>
                ) : (
                    <div className="flex-1 overflow-y-auto space-y-2">
                        {jobs.map((job) => {
                            const status = STATUS_MAP[job.status] || STATUS_MAP.queued;
                            const StatusIcon = status.icon;
                            const isExpanded = expandedJob === job.id;
                            const logs = job.execution_logs || [];

                            return (
                                <div key={job.id} className="border border-white/5 rounded-lg overflow-hidden">
                                    <div
                                        className={`flex items-center gap-4 p-3 cursor-pointer hover:bg-white/[0.04] transition-colors ${isExpanded ? 'bg-white/[0.03]' : 'bg-white/[0.01]'}`}
                                        onClick={() => setExpandedJob(isExpanded ? null : job.id)}
                                    >
                                        <div className={`w-8 h-8 rounded-lg ${status.bg} flex items-center justify-center`}>
                                            <StatusIcon size={16} className={`${status.color} ${job.status === 'running' ? 'animate-spin' : ''}`} />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2">
                                                <span className="text-sm font-medium text-white">
                                                    {job.payload?.title || TYPE_LABELS[job.job_type] || job.job_type}
                                                </span>
                                                <span className={`text-xs px-2 py-0.5 rounded-full ${status.bg} ${status.color}`}>
                                                    {status.label}
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-3 mt-1 text-xs text-slate-500">
                                                <span className="capitalize">{job.platform}</span>
                                                <span>ID: {job.id}</span>
                                                <span>{formatDate(job.created_at)}</span>
                                                {job.worker_id && <span className="text-slate-600">Worker: {job.worker_id}</span>}
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            {job.status === 'failed' && (
                                                <button onClick={(e) => { e.stopPropagation(); handleRetry(job.id); }} className="p-1.5 hover:bg-white/10 rounded text-slate-400 hover:text-blue-400 transition-colors" title="重试">
                                                    <RefreshCw size={14} />
                                                </button>
                                            )}
                                            {(job.status === 'queued' || job.status === 'running') && (
                                                <button onClick={(e) => { e.stopPropagation(); handleCancel(job.id); }} className="p-1.5 hover:bg-white/10 rounded text-slate-400 hover:text-red-400 transition-colors" title="取消">
                                                    <XCircle size={14} />
                                                </button>
                                            )}
                                            {isExpanded ? <ChevronDown size={14} className="text-slate-500" /> : <ChevronRight size={14} className="text-slate-500" />}
                                        </div>
                                    </div>

                                    {/* Expanded Details */}
                                    {isExpanded && (
                                        <div className="border-t border-white/5 p-4 bg-white/[0.02] space-y-3">
                                            {job.result_log && (
                                                <div className="text-xs">
                                                    <span className="text-slate-500">结果: </span>
                                                    <span className="text-slate-300">{job.result_log}</span>
                                                </div>
                                            )}
                                            {job.payload && Object.keys(job.payload).length > 0 && (
                                                <div className="text-xs">
                                                    <span className="text-slate-500">载荷: </span>
                                                    <code className="text-cyan-300 bg-cyan-500/10 px-1.5 py-0.5 rounded text-[10px]">
                                                        {JSON.stringify(job.payload).slice(0, 200)}
                                                    </code>
                                                </div>
                                            )}
                                            {logs.length > 0 && (
                                                <div>
                                                    <p className="text-xs text-slate-500 mb-2">执行日志:</p>
                                                    <div className="space-y-1 max-h-40 overflow-y-auto">
                                                        {logs.map((log: any, i: number) => (
                                                            <div key={i} className="flex items-center gap-2 text-[11px] font-mono">
                                                                <span className={`w-1.5 h-1.5 rounded-full ${
                                                                    log.status === 'success' ? 'bg-green-400' :
                                                                    log.status === 'error' ? 'bg-red-400' :
                                                                    log.status === 'warning' ? 'bg-yellow-400' : 'bg-slate-500'
                                                                }`} />
                                                                <span className="text-slate-600">{log.step}</span>
                                                                <span className="text-slate-400">{log.message}</span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}
                                            {job.completed_at && (
                                                <div className="text-xs text-slate-500">
                                                    完成时间: {formatDate(job.completed_at)}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}
