"use client";
import React, { useState } from 'react';
import { Image as ImageIcon, Wand2, Download, Loader2, Sparkles, RefreshCw } from 'lucide-react';

const MODELS = [
    { value: 'Kwai-Kolors/Kolors', label: 'Kolors (快手)', desc: '高质量通用' },
    { value: 'Qwen/Qwen-Image', label: 'Qwen-Image', desc: '通义千问图像' },
    { value: 'Tongyi-MAI/Z-Image-Turbo', label: 'Z-Image Turbo', desc: '极速生成' },
    { value: 'baidu/ERNIE-Image-Turbo', label: 'ERNIE Image', desc: '百度文心' },
];

const RESOLUTIONS = [
    { value: '1024x1024', label: '1:1 正方形', w: 1024, h: 1024 },
    { value: '720x1280', label: '9:16 竖屏', w: 720, h: 1280 },
    { value: '1280x720', label: '16:9 横屏', w: 1280, h: 720 },
    { value: '768x1024', label: '3:4 竖版', w: 768, h: 1024 },
    { value: '1024x768', label: '4:3 横版', w: 1024, h: 768 },
];

const STYLE_PRESETS = [
    { label: '写实摄影', prompt: 'professional photography, realistic, 4k, high detail, natural lighting' },
    { label: '动漫插画', prompt: 'anime style, vibrant colors, detailed illustration, clean lines' },
    { label: '3D渲染', prompt: '3D render, octane render, volumetric lighting, ultra detailed' },
    { label: '水彩画', prompt: 'watercolor painting, soft colors, artistic, elegant brush strokes' },
    { label: '赛博朋克', prompt: 'cyberpunk style, neon lights, futuristic, dark atmosphere, glowing' },
    { label: '国风古典', prompt: 'chinese traditional art, ink painting, elegant, classical beauty' },
];

export default function ImageGenPage() {
    const [prompt, setPrompt] = useState('');
    const [negativePrompt, setNegativePrompt] = useState('');
    const [model, setModel] = useState('Kwai-Kolors/Kolors');
    const [resolution, setResolution] = useState('1024x1024');
    const [steps, setSteps] = useState(20);
    const [loading, setLoading] = useState(false);
    const [images, setImages] = useState<{ url: string; prompt: string; model: string }[]>([]);
    const [error, setError] = useState('');
    const [selectedStyle, setSelectedStyle] = useState('');

    const handleGenerate = async () => {
        if (!prompt.trim()) {
            setError('请输入图片描述');
            return;
        }
        setLoading(true);
        setError('');

        // Build final prompt with style
        const styleSuffix = selectedStyle ? `, ${STYLE_PRESETS.find(s => s.label === selectedStyle)?.prompt || ''}` : '';
        const finalPrompt = prompt.trim() + styleSuffix;

        try {
            const res = await fetch('/content/generate-image', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    prompt: finalPrompt,
                    model,
                    resolution,
                    negative_prompt: negativePrompt || 'blurry, low quality, distorted, ugly, bad anatomy',
                    num_inference_steps: steps,
                }),
            });

            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.detail || `HTTP ${res.status}`);
            }

            if (data.success && data.url) {
                setImages(prev => [{ url: data.url, prompt: finalPrompt, model: data.model || model }, ...prev]);
            } else {
                throw new Error(data.error || '生成失败');
            }
        } catch (e: any) {
            setError(e.message || '生成失败，请重试');
        } finally {
            setLoading(false);
        }
    };

    const handleDownload = (url: string) => {
        window.open(url, '_blank');
    };

    return (
        <div className="h-full w-full p-6 text-slate-100 flex flex-col gap-6 overflow-y-auto">
            {/* Header */}
            <div>
                <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-pink-400 to-purple-400">
                    AI 文生图
                </h1>
                <p className="text-sm text-slate-400 mt-1">基于 Kolors / Qwen-Image 等模型的 Stable Diffusion 文生图引擎</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 flex-1 min-h-0">
                {/* Left: Controls */}
                <div className="lg:col-span-2 glass-panel p-6 flex flex-col gap-5">
                    <h3 className="font-semibold flex items-center gap-2 text-sm">
                        <Wand2 size={16} className="text-pink-400" />
                        生成参数
                    </h3>

                    {/* Prompt */}
                    <div>
                        <label className="block text-xs font-medium text-slate-400 mb-1.5">图片描述 (Prompt) *</label>
                        <textarea
                            value={prompt}
                            onChange={(e) => setPrompt(e.target.value)}
                            placeholder="例如：一只可爱的橘猫坐在笔记本电脑上，温暖的阳光透过窗户照进来"
                            rows={4}
                            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-pink-500/50 focus:outline-none transition-colors resize-none"
                        />
                    </div>

                    {/* Style Presets */}
                    <div>
                        <label className="block text-xs font-medium text-slate-400 mb-1.5">风格预设</label>
                        <div className="grid grid-cols-3 gap-2">
                            {STYLE_PRESETS.map((s) => (
                                <button
                                    key={s.label}
                                    onClick={() => setSelectedStyle(selectedStyle === s.label ? '' : s.label)}
                                    className={`px-2 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                                        selectedStyle === s.label
                                            ? 'bg-pink-500/20 border-pink-500/50 text-pink-300'
                                            : 'bg-white/5 border-white/5 text-slate-400 hover:bg-white/10'
                                    }`}
                                >
                                    {s.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Model */}
                    <div>
                        <label className="block text-xs font-medium text-slate-400 mb-1.5">生成模型</label>
                        <div className="grid grid-cols-2 gap-2">
                            {MODELS.map((m) => (
                                <button
                                    key={m.value}
                                    onClick={() => setModel(m.value)}
                                    className={`px-3 py-2 rounded-lg text-xs border transition-all text-left ${
                                        model === m.value
                                            ? 'bg-purple-500/20 border-purple-500/50 text-purple-300'
                                            : 'bg-white/5 border-white/5 text-slate-400 hover:bg-white/10'
                                    }`}
                                >
                                    <div className="font-medium">{m.label}</div>
                                    <div className="text-[10px] opacity-60 mt-0.5">{m.desc}</div>
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Resolution */}
                    <div>
                        <label className="block text-xs font-medium text-slate-400 mb-1.5">分辨率</label>
                        <div className="flex flex-wrap gap-2">
                            {RESOLUTIONS.map((r) => (
                                <button
                                    key={r.value}
                                    onClick={() => setResolution(r.value)}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                                        resolution === r.value
                                            ? 'bg-indigo-500/20 border-indigo-500/50 text-indigo-300'
                                            : 'bg-white/5 border-white/5 text-slate-400 hover:bg-white/10'
                                    }`}
                                >
                                    {r.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Steps */}
                    <div>
                        <label className="block text-xs font-medium text-slate-400 mb-1.5">推理步数: {steps}</label>
                        <input
                            type="range"
                            min={10}
                            max={50}
                            value={steps}
                            onChange={(e) => setSteps(Number(e.target.value))}
                            className="w-full accent-pink-500"
                        />
                        <div className="flex justify-between text-[10px] text-slate-600">
                            <span>快速 (10)</span>
                            <span>高质量 (50)</span>
                        </div>
                    </div>

                    {/* Negative Prompt (Advanced) */}
                    <details className="group">
                        <summary className="text-xs text-slate-500 cursor-pointer hover:text-slate-300 transition-colors">
                            高级设置 - 负向提示词
                        </summary>
                        <textarea
                            value={negativePrompt}
                            onChange={(e) => setNegativePrompt(e.target.value)}
                            placeholder="不希望出现的元素，如：blurry, low quality..."
                            rows={2}
                            className="mt-2 w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder:text-slate-600 focus:border-pink-500/50 focus:outline-none resize-none"
                        />
                    </details>

                    {/* Generate Button */}
                    <button
                        onClick={handleGenerate}
                        disabled={loading || !prompt.trim()}
                        className="w-full py-3 bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg font-bold text-sm transition-all flex items-center justify-center gap-2 shadow-lg shadow-pink-500/20"
                    >
                        {loading ? (
                            <>
                                <Loader2 size={16} className="animate-spin" />
                                正在生成图片...
                            </>
                        ) : (
                            <>
                                <Sparkles size={16} />
                                生成图片
                            </>
                        )}
                    </button>

                    {error && (
                        <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-xs text-red-400">
                            {error}
                        </div>
                    )}
                </div>

                {/* Right: Generated Images */}
                <div className="lg:col-span-3 glass-panel p-6 flex flex-col min-h-[500px]">
                    <div className="flex justify-between items-center mb-4">
                        <h3 className="font-semibold flex items-center gap-2 text-sm">
                            <ImageIcon size={16} className="text-purple-400" />
                            生成结果 ({images.length})
                        </h3>
                        {images.length > 0 && (
                            <button
                                onClick={() => setImages([])}
                                className="flex items-center gap-1 px-2 py-1 text-xs text-slate-500 hover:text-slate-300 transition-colors"
                            >
                                <RefreshCw size={12} /> 清空
                            </button>
                        )}
                    </div>

                    {images.length === 0 && !loading && (
                        <div className="flex-1 flex items-center justify-center border border-dashed border-white/10 rounded-xl bg-white/[0.02]">
                            <div className="text-center text-slate-500">
                                <ImageIcon size={48} className="mx-auto mb-4 opacity-30" />
                                <p className="text-sm">在左侧输入描述，点击「生成图片」</p>
                                <p className="text-xs mt-2 text-slate-600">支持 Kolors、Qwen-Image 等多种模型</p>
                            </div>
                        </div>
                    )}

                    {loading && images.length === 0 && (
                        <div className="flex-1 flex items-center justify-center">
                            <div className="text-center">
                                <div className="w-12 h-12 border-2 border-pink-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                                <p className="text-sm text-pink-300 font-medium">AI 正在绘制图片...</p>
                                <p className="text-xs text-slate-500 mt-1">通常需要 10-30 秒</p>
                            </div>
                        </div>
                    )}

                    {images.length > 0 && (
                        <div className="flex-1 overflow-y-auto space-y-4">
                            {loading && (
                                <div className="flex items-center gap-2 p-3 bg-pink-500/10 border border-pink-500/20 rounded-lg">
                                    <Loader2 size={14} className="animate-spin text-pink-400" />
                                    <span className="text-xs text-pink-300">正在生成下一张...</span>
                                </div>
                            )}
                            {images.map((img, i) => (
                                <div key={i} className="group relative rounded-xl overflow-hidden border border-white/10 bg-white/[0.02]">
                                    <img
                                        src={img.url}
                                        alt={img.prompt}
                                        className="w-full h-auto object-contain max-h-[512px]"
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
                                        <div className="absolute bottom-0 left-0 right-0 p-4">
                                            <p className="text-xs text-slate-300 mb-2 line-clamp-2">{img.prompt}</p>
                                            <div className="flex items-center justify-between">
                                                <span className="text-[10px] text-slate-500">{img.model}</span>
                                                <button
                                                    onClick={() => handleDownload(img.url)}
                                                    className="flex items-center gap-1 px-3 py-1.5 bg-white/10 hover:bg-white/20 rounded-lg text-xs text-white transition-colors"
                                                >
                                                    <Download size={12} /> 下载
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
