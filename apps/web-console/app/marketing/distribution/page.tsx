"use client";
import React, { useState, useEffect, useCallback } from 'react';
import { Share2, Globe, Plus, Send, Loader2, Trash2, RefreshCw, CheckCircle, Clock, XCircle, AlertCircle } from 'lucide-react';

const PLATFORMS = [
    { value: 'xiaohongshu', label: '小红书', emoji: '📕', color: 'red' },
    { value: 'zhihu', label: '知乎', emoji: '💡', color: 'blue' },
    { value: 'wechat', label: '微信公众号', emoji: '💬', color: 'green' },
    { value: 'douyin', label: '抖音', emoji: '🎵', color: 'pink' },
    { value: 'linkedin', label: 'LinkedIn', emoji: '💼', color: 'sky' },
    { value: 'media', label: '媒体发稿', emoji: '📰', color: 'amber' },
    { value: 'baike', label: '百科', emoji: '📚', color: 'slate' },
];

const STATUS_MAP: Record<string, { label: string; icon: any; color: string }> = {
    queued: { label: '等待中', icon: Clock, color: 'text-yellow-400' },
    running: { label: '执行中', icon: Loader2, color: 'text-blue-400' },
    success: { label: '成功', icon: CheckCircle, color: 'text-green-400' },
    failed: { label: '失败', icon: XCircle, color: 'text-red-400' },
    cancelled: { label: '已取消', icon: AlertCircle, color: 'text-slate-400' },
};

export default function DistributionPage() {
    const [showForm, setShowForm] = useState(false);
    const [title, setTitle] = useState('');
    const [content, setContent] = useState('');
    const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>([]);
    const [publishing, setPublishing] = useState(false);
    const [jobs, setJobs] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [publishResults, setPublishResults] = useState<{ platform: string; status: string; msg: string }[]>([]);
    const [extInstalled, setExtInstalled] = useState(false);

    // Check for browser extension
    useEffect(() => {
        const check = () => {
            const installed = !!(window as any).__DIGITAL_EMPLOYEE_INSTALLED__;
            setExtInstalled(installed);
        };
        check();
        const timer = setInterval(check, 2000);
        return () => clearInterval(timer);
    }, []);

    const fetchJobs = useCallback(async () => {
        try {
            const res = await fetch('/content/jobs');
            if (res.ok) {
                const data = await res.json();
                setJobs(data);
            }
        } catch (e) {
            console.error('Failed to fetch jobs:', e);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { fetchJobs(); }, [fetchJobs]);

    const togglePlatform = (p: string) => {
        setSelectedPlatforms(prev =>
            prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p]
        );
    };

    const EXTENSION_PLATFORMS = ['xiaohongshu', 'douyin'];

    const handlePublish = async () => {
        if (!title.trim() || !content.trim() || selectedPlatforms.length === 0) return;
        setPublishing(true);
        setPublishResults([]);

        const results: { platform: string; status: string; msg: string }[] = [];
        const token = localStorage.getItem('token') || '';

        for (const platform of selectedPlatforms) {
            try {
                // Use browser extension if installed and platform is supported
                if (extInstalled && EXTENSION_PLATFORMS.includes(platform)) {
                    // Send to browser extension
                    window.postMessage({
                        type: 'RPA_TRIGGER',
                        payload: {
                            platform,
                            title,
                            content,
                        }
                    }, '*');
                    results.push({ platform, status: 'success', msg: '已发送到浏览器扩展，请在弹出的页面中确认并发布' });
                } else {
                    // Fall back to backend RPA
                    const res = await fetch('/content/publish', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${token}`,
                        },
                        body: JSON.stringify({ platform, title, content }),
                    });
                    const data = await res.json();
                    results.push({ platform, status: data.status || 'success', msg: data.msg || '已提交到RPA队列' });
                }
            } catch (e: any) {
                results.push({ platform, status: 'error', msg: e.message });
            }
        }

        setPublishResults(results);
        setPublishing(false);

        // Refresh jobs after publishing
        setTimeout(fetchJobs, 1000);
    };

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
        return `${d.getMonth()+1}/${d.getDate()} ${d.getHours().toString().padStart(2,'0')}:${d.getMinutes().toString().padStart(2,'0')}`;
    };

    return (
        <div className="h-full w-full p-6 text-slate-100 flex flex-col gap-6 overflow-y-auto">
            {/* Header */}
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-cyan-400">
                        全域投放
                    </h1>
                    <p className="text-sm text-slate-400 mt-1">多平台内容分发引擎 — 一键发布到小红书、知乎、抖音等</p>
                    <div className={`inline-flex items-center gap-1.5 mt-2 px-2 py-1 rounded-full text-xs font-medium ${
                        extInstalled 
                            ? 'bg-green-500/10 text-green-400 border border-green-500/30' 
                            : 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/30'
                    }`}>
                        <span className={`w-2 h-2 rounded-full ${extInstalled ? 'bg-green-400' : 'bg-yellow-400'}`}></span>
                        {extInstalled ? '浏览器扩展已连接 — 将在您本地浏览器自动执行' : '未检测到浏览器扩展 — 使用服务器RPA队列'}
                    </div>
                </div>
                <button
                    onClick={() => { setShowForm(!showForm); setPublishResults([]); }}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
                >
                    {showForm ? <XCircle size={16} /> : <Plus size={16} />}
                    {showForm ? '取消' : '新建计划'}
                </button>
            </div>

            {/* New Plan Form */}
            {showForm && (
                <div className="glass-panel p-6 space-y-5">
                    <h3 className="font-semibold text-sm flex items-center gap-2">
                        <Send size={16} className="text-blue-400" />
                        新建投放计划
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-medium text-slate-400 mb-1.5">内容标题 *</label>
                            <input
                                type="text"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                placeholder="输入文章/帖子标题"
                                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-blue-500/50 focus:outline-none"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-slate-400 mb-1.5">选择平台 *</label>
                            <div className="flex flex-wrap gap-2">
                                {PLATFORMS.map((p) => (
                                    <button
                                        key={p.value}
                                        onClick={() => togglePlatform(p.value)}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                                            selectedPlatforms.includes(p.value)
                                                ? 'bg-blue-500/20 border-blue-500/50 text-blue-300'
                                                : 'bg-white/5 border-white/5 text-slate-400 hover:bg-white/10'
                                        }`}
                                    >
                                        {p.emoji} {p.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-medium text-slate-400 mb-1.5">内容正文 *</label>
                        <textarea
                            value={content}
                            onChange={(e) => setContent(e.target.value)}
                            placeholder="输入要发布的内容..."
                            rows={6}
                            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-blue-500/50 focus:outline-none resize-none"
                        />
                    </div>

                    <div className="flex items-center justify-between">
                        <p className="text-xs text-slate-500">
                            已选 {selectedPlatforms.length} 个平台，任务将由 RPA Worker 自动执行
                        </p>
                        <button
                            onClick={handlePublish}
                            disabled={publishing || !title.trim() || !content.trim() || selectedPlatforms.length === 0}
                            className="px-6 py-2.5 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 disabled:opacity-50 text-white rounded-lg font-bold text-sm transition-all flex items-center gap-2"
                        >
                            {publishing ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                            {publishing ? '发布中...' : `发布到 ${selectedPlatforms.length} 个平台`}
                        </button>
                    </div>

                    {/* Publish Results */}
                    {publishResults.length > 0 && (
                        <div className="space-y-2 pt-2 border-t border-white/5">
                            <p className="text-xs font-medium text-slate-400">发布结果：</p>
                            {publishResults.map((r, i) => (
                                <div key={i} className={`flex items-center gap-2 text-xs p-2 rounded-lg ${
                                    r.status === 'success' ? 'bg-green-500/10 text-green-300' : 'bg-red-500/10 text-red-300'
                                }`}>
                                    {r.status === 'success' ? <CheckCircle size={14} /> : <XCircle size={14} />}
                                    <span className="font-medium">{PLATFORMS.find(p => p.value === r.platform)?.label || r.platform}</span>
                                    <span className="text-slate-400">—</span>
                                    <span>{r.msg}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* Jobs List */}
            <div className="glass-panel p-6 flex-1 flex flex-col min-h-0">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="font-semibold text-sm flex items-center gap-2">
                        <Globe size={16} className="text-cyan-400" />
                        投放任务 ({jobs.length})
                    </h3>
                    <button onClick={fetchJobs} className="p-1.5 hover:bg-white/10 rounded-lg transition-colors">
                        <RefreshCw size={14} className="text-slate-400" />
                    </button>
                </div>

                {loading ? (
                    <div className="flex-1 flex items-center justify-center">
                        <Loader2 size={24} className="animate-spin text-slate-500" />
                    </div>
                ) : jobs.length === 0 ? (
                    <div className="flex-1 flex items-center justify-center border border-dashed border-white/10 rounded-xl">
                        <div className="text-center text-slate-500">
                            <Share2 size={40} className="mx-auto mb-3 opacity-30" />
                            <p className="text-sm">暂无投放任务</p>
                            <p className="text-xs mt-1">点击「新建计划」开始分发</p>
                        </div>
                    </div>
                ) : (
                    <div className="flex-1 overflow-y-auto space-y-2">
                        {jobs.map((job) => {
                            const status = STATUS_MAP[job.status] || STATUS_MAP.queued;
                            const StatusIcon = status.icon;
                            const platformInfo = PLATFORMS.find(p => p.value === job.platform);
                            return (
                                <div key={job.id} className="flex items-center gap-4 p-3 bg-white/[0.02] border border-white/5 rounded-lg hover:bg-white/[0.04] transition-colors">
                                    <div className="text-lg">{platformInfo?.emoji || '📄'}</div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2">
                                            <span className="text-sm font-medium text-white truncate">
                                                {job.payload?.title || job.platform}
                                            </span>
                                            <span className={`flex items-center gap-1 text-xs ${status.color}`}>
                                                <StatusIcon size={12} className={job.status === 'running' ? 'animate-spin' : ''} />
                                                {status.label}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-3 mt-1 text-xs text-slate-500">
                                            <span>{platformInfo?.label || job.platform}</span>
                                            <span>ID: {job.id}</span>
                                            <span>{formatDate(job.created_at)}</span>
                                            {job.result_log && (
                                                <span className="text-slate-600 truncate max-w-[200px]">{job.result_log}</span>
                                            )}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-1">
                                        {job.status === 'failed' && (
                                            <button onClick={() => handleRetry(job.id)} className="p-1.5 hover:bg-white/10 rounded text-xs text-slate-400 hover:text-blue-400 transition-colors" title="重试">
                                                <RefreshCw size={14} />
                                            </button>
                                        )}
                                        {(job.status === 'queued' || job.status === 'running') && (
                                            <button onClick={() => handleCancel(job.id)} className="p-1.5 hover:bg-white/10 rounded text-xs text-slate-400 hover:text-red-400 transition-colors" title="取消">
                                                <XCircle size={14} />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}
