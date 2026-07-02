"use client";
import React, { useState } from 'react';
import { PenTool, Sparkles, Wand2, Send, Loader2, Copy, Check, Image as ImageIcon } from 'lucide-react';

const PLATFORMS = [
    { value: 'xiaohongshu', label: '小红书', emoji: '📕' },
    { value: 'zhihu', label: '知乎', emoji: '💡' },
    { value: 'wechat', label: '微信公众号', emoji: '💬' },
    { value: 'weibo', label: '微博', emoji: '🔥' },
    { value: 'douyin', label: '抖音', emoji: '🎵' },
    { value: 'linkedin', label: 'LinkedIn', emoji: '💼' },
];

const TONES = [
    { value: 'professional', label: '专业严谨' },
    { value: 'casual', label: '轻松活泼' },
    { value: 'humorous', label: '幽默风趣' },
    { value: 'storytelling', label: '故事叙述' },
    { value: 'data-driven', label: '数据驱动' },
];

export default function TextGenPage() {
    const [topic, setTopic] = useState('');
    const [platform, setPlatform] = useState('xiaohongshu');
    const [tone, setTone] = useState('casual');
    const [keyPoints, setKeyPoints] = useState('');
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState<{ title: string; body: string; tags: string[]; image_url?: string | null } | null>(null);
    const [error, setError] = useState('');
    const [copied, setCopied] = useState(false);

    const handleGenerate = async () => {
        if (!topic.trim()) {
            setError('请输入创作主题');
            return;
        }
        setLoading(true);
        setError('');
        setResult(null);

        try {
            const res = await fetch('/content/generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ topic, platform, tone, key_points: keyPoints }),
            });

            if (!res.ok) {
                const err = await res.json().catch(() => ({ detail: 'Unknown error' }));
                throw new Error(err.detail || `HTTP ${res.status}`);
            }

            const data = await res.json();
            setResult(data);
        } catch (e: any) {
            setError(e.message || '生成失败，请重试');
        } finally {
            setLoading(false);
        }
    };

    const handleCopy = () => {
        if (!result) return;
        const text = `# ${result.title}\n\n${result.body}\n\n${result.tags.map(t => `#${t}`).join(' ')}`;
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <div className="h-full w-full p-6 text-slate-100 flex flex-col gap-6 overflow-y-auto">
            {/* Header */}
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-orange-400 to-rose-400">
                        AI 文生文
                    </h1>
                    <p className="text-sm text-slate-400 mt-1">基于智谱 GLM-4 / 通义千问的 AIGC 内容创作引擎</p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 flex-1 min-h-0">
                {/* Left: Input Form */}
                <div className="lg:col-span-2 glass-panel p-6 flex flex-col gap-5">
                    <h3 className="font-semibold flex items-center gap-2 text-sm">
                        <Wand2 size={16} className="text-orange-400" />
                        创作参数
                    </h3>

                    {/* Topic */}
                    <div>
                        <label className="block text-xs font-medium text-slate-400 mb-1.5">创作主题 *</label>
                        <input
                            type="text"
                            value={topic}
                            onChange={(e) => setTopic(e.target.value)}
                            placeholder="例如：2026年最值得入手的AI编程工具"
                            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-orange-500/50 focus:outline-none transition-colors"
                        />
                    </div>

                    {/* Platform */}
                    <div>
                        <label className="block text-xs font-medium text-slate-400 mb-1.5">目标平台</label>
                        <div className="grid grid-cols-3 gap-2">
                            {PLATFORMS.map((p) => (
                                <button
                                    key={p.value}
                                    onClick={() => setPlatform(p.value)}
                                    className={`px-3 py-2 rounded-lg text-xs font-medium border transition-all ${
                                        platform === p.value
                                            ? 'bg-orange-500/20 border-orange-500/50 text-orange-300'
                                            : 'bg-white/5 border-white/5 text-slate-400 hover:bg-white/10'
                                    }`}
                                >
                                    {p.emoji} {p.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Tone */}
                    <div>
                        <label className="block text-xs font-medium text-slate-400 mb-1.5">写作风格</label>
                        <div className="flex flex-wrap gap-2">
                            {TONES.map((t) => (
                                <button
                                    key={t.value}
                                    onClick={() => setTone(t.value)}
                                    className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                                        tone === t.value
                                            ? 'bg-indigo-500/20 border-indigo-500/50 text-indigo-300'
                                            : 'bg-white/5 border-white/5 text-slate-400 hover:bg-white/10'
                                    }`}
                                >
                                    {t.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Key Points */}
                    <div>
                        <label className="block text-xs font-medium text-slate-400 mb-1.5">核心卖点（可选）</label>
                        <textarea
                            value={keyPoints}
                            onChange={(e) => setKeyPoints(e.target.value)}
                            placeholder="例如：支持50+编程语言、AI自动补全、团队协作..."
                            rows={3}
                            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-orange-500/50 focus:outline-none transition-colors resize-none"
                        />
                    </div>

                    {/* Generate Button */}
                    <button
                        onClick={handleGenerate}
                        disabled={loading || !topic.trim()}
                        className="w-full py-3 bg-gradient-to-r from-orange-600 to-rose-600 hover:from-orange-500 hover:to-rose-500 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg font-bold text-sm transition-all flex items-center justify-center gap-2 shadow-lg shadow-orange-500/20"
                    >
                        {loading ? (
                            <>
                                <Loader2 size={16} className="animate-spin" />
                                AI 正在创作中...
                            </>
                        ) : (
                            <>
                                <Sparkles size={16} />
                                开始创作
                            </>
                        )}
                    </button>

                    {error && (
                        <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-xs text-red-400">
                            {error}
                        </div>
                    )}
                </div>

                {/* Right: Result */}
                <div className="lg:col-span-3 glass-panel p-6 flex flex-col min-h-[500px]">
                    <div className="flex justify-between items-center mb-4">
                        <h3 className="font-semibold flex items-center gap-2 text-sm">
                            <PenTool size={16} className="text-rose-400" />
                            创作结果
                        </h3>
                        {result && (
                            <button
                                onClick={handleCopy}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-xs text-slate-300 transition-colors"
                            >
                                {copied ? <Check size={12} className="text-green-400" /> : <Copy size={12} />}
                                {copied ? '已复制' : '复制全文'}
                            </button>
                        )}
                    </div>

                    {!result && !loading && (
                        <div className="flex-1 flex items-center justify-center border border-dashed border-white/10 rounded-xl bg-white/[0.02]">
                            <div className="text-center text-slate-500">
                                <PenTool size={48} className="mx-auto mb-4 opacity-30" />
                                <p className="text-sm">在左侧填写参数，点击「开始创作」</p>
                                <p className="text-xs mt-2 text-slate-600">支持小红书、知乎、微信公众号等主流平台</p>
                            </div>
                        </div>
                    )}

                    {loading && (
                        <div className="flex-1 flex items-center justify-center">
                            <div className="text-center">
                                <div className="w-12 h-12 border-2 border-orange-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                                <p className="text-sm text-orange-300 font-medium">AI 正在构思爆款文案...</p>
                                <p className="text-xs text-slate-500 mt-1">通常需要 10-20 秒</p>
                            </div>
                        </div>
                    )}

                    {result && !loading && (
                        <div className="flex-1 overflow-y-auto space-y-4">
                            {/* Title */}
                            <div className="p-4 bg-gradient-to-r from-orange-500/10 to-rose-500/10 border border-orange-500/20 rounded-xl">
                                <h2 className="text-lg font-bold text-white leading-relaxed">{result.title}</h2>
                            </div>

                            {/* Image */}
                            {result.image_url && (
                                <div className="rounded-xl overflow-hidden border border-white/10">
                                    <img src={result.image_url} alt="Generated" className="w-full h-auto object-cover" />
                                </div>
                            )}

                            {/* Body */}
                            <div className="p-4 bg-white/[0.03] border border-white/5 rounded-xl">
                                <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">{result.body}</p>
                            </div>

                            {/* Tags */}
                            {result.tags && result.tags.length > 0 && (
                                <div className="flex flex-wrap gap-2">
                                    {result.tags.map((tag, i) => (
                                        <span key={i} className="px-2.5 py-1 bg-indigo-500/10 border border-indigo-500/20 rounded-full text-xs text-indigo-300 font-medium">
                                            #{tag}
                                        </span>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
