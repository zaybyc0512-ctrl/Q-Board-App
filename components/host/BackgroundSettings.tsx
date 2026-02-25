"use client";

import { useRef, useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Upload, Trash2, Image as ImageIcon } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";

export interface AreaBgData {
    bgImage?: string | null;
    bgColor: string;
    bgAlpha: number;
    bgScale: number;
    bgOffsetX: number;
    bgOffsetY: number;
}

interface BackgroundSettingsProps {
    isOpen: boolean;
    onClose: () => void;
    settings: Record<'main' | 'sidebar' | 'monitoring', AreaBgData>;
    onUpdate: (area: 'main' | 'sidebar' | 'monitoring', data: AreaBgData) => void;
}

type TabType = 'main' | 'sidebar' | 'monitoring';

export function BackgroundSettings({
    isOpen,
    onClose,
    settings,
    onUpdate,
}: BackgroundSettingsProps) {
    const { t } = useLanguage();
    const bgInputRef = useRef<HTMLInputElement>(null);

    const [activeTab, setActiveTab] = useState<TabType>('main');
    const current = settings[activeTab];

    const [areaRatios, setAreaRatios] = useState<Record<TabType, number>>({
        main: 16 / 9,
        sidebar: 320 / 900,
        monitoring: 16 / 3.5,
    });

    useEffect(() => {
        if (isOpen) {
            setAreaRatios({
                main: window.innerWidth / window.innerHeight,
                sidebar: 320 / window.innerHeight, // Approximate sidebar width
                monitoring: window.innerWidth / (window.innerHeight * 0.35), // Approximate monitoring height
            });
        }
    }, [isOpen]);

    // Drag state for Pan operation
    const previewRef = useRef<HTMLDivElement>(null);
    const [isDragging, setIsDragging] = useState(false);
    const [imageRatio, setImageRatio] = useState<number>(1);

    const updateCurrent = (partial: Partial<AreaBgData>) => {
        onUpdate(activeTab, { ...current, ...partial });
    };

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            const result = ev.target?.result;
            if (typeof result === 'string') {
                const img = new Image();
                img.onload = () => {
                    const ratio = img.width / img.height;
                    setImageRatio(ratio);
                    updateCurrent({ bgImage: result, bgScale: Math.max(100, (areaRatios[activeTab] / ratio) * 100) });
                };
                img.src = result;
            }
        };
        reader.readAsDataURL(file);
        e.target.value = '';
    };

    // Pointer drag for panning background
    const dragStartRef = useRef<{ startX: number; startY: number; origOffsetX: number; origOffsetY: number } | null>(null);

    const handlePointerDown = useCallback((e: React.PointerEvent) => {
        e.preventDefault();
        if (!previewRef.current) return;
        dragStartRef.current = {
            startX: e.clientX,
            startY: e.clientY,
            origOffsetX: current.bgOffsetX,
            origOffsetY: current.bgOffsetY,
        };
        setIsDragging(true);
    }, [current.bgOffsetX, current.bgOffsetY]);

    useEffect(() => {
        if (!isDragging) return;
        const onMove = (e: PointerEvent) => {
            if (!previewRef.current || !dragStartRef.current) return;
            const previewWidth = previewRef.current.clientWidth;
            const previewHeight = previewRef.current.clientHeight;

            const deltaX = e.clientX - dragStartRef.current.startX;
            const deltaY = e.clientY - dragStartRef.current.startY;

            const sx = current.bgScale / 100;
            const containerRatio = areaRatios[activeTab];
            const sy = sx * (containerRatio / imageRatio);

            // Avoid division by zero if scale perfectly matches exactly container
            let newOffsetX = dragStartRef.current.origOffsetX;
            if (Math.abs(sx - 1) > 0.001) {
                newOffsetX = dragStartRef.current.origOffsetX - (deltaX / previewWidth) * 100 / (sx - 1);
            }

            let newOffsetY = dragStartRef.current.origOffsetY;
            if (Math.abs(sy - 1) > 0.001) {
                newOffsetY = dragStartRef.current.origOffsetY - (deltaY / previewHeight) * 100 / (sy - 1);
            }

            newOffsetX = Math.max(0, Math.min(100, newOffsetX));
            newOffsetY = Math.max(0, Math.min(100, newOffsetY));

            updateCurrent({ bgOffsetX: Math.round(newOffsetX), bgOffsetY: Math.round(newOffsetY) });
        };
        const onUp = () => {
            setIsDragging(false);
            dragStartRef.current = null;
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        return () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
        };
    }, [isDragging, current.bgScale, areaRatios, activeTab, imageRatio]);

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden max-h-[90vh] overflow-y-auto">
                {/* Header */}
                <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
                    <h3 className="font-bold text-slate-900 text-lg flex items-center gap-2">
                        <ImageIcon size={20} className="text-blue-500" />
                        {t('host.bgSettings')}
                    </h3>
                    <Button variant="ghost" size="sm" onClick={onClose} className="text-slate-900 font-bold">
                        {t('common.close')}
                    </Button>
                </div>

                <div className="p-6 space-y-6">
                    {/* Tabs */}
                    <div className="flex border-b border-slate-200">
                        {(['main', 'sidebar', 'monitoring'] as TabType[]).map(tab => (
                            <button
                                key={tab}
                                onClick={() => setActiveTab(tab)}
                                className={`flex-1 py-2 text-sm font-bold border-b-2 transition-colors ${activeTab === tab ? 'border-blue-500 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'
                                    }`}
                            >
                                {tab === 'main' ? t('host.tabMain') : tab === 'sidebar' ? t('host.tabSidebar') : t('host.tabMonitoring')}
                            </button>
                        ))}
                    </div>

                    {/* ---- Color & Alpha ---- */}
                    <div className="space-y-3">
                        <label className="text-sm font-bold text-slate-800">{t('host.bgColor')}</label>
                        <div className="flex items-center gap-3">
                            <input
                                type="color"
                                value={current.bgColor}
                                onChange={(e) => updateCurrent({ bgColor: e.target.value })}
                                className="w-10 h-10 rounded-lg border-2 border-slate-200 cursor-pointer"
                            />
                            <div
                                className="flex-1 h-10 rounded-lg border-2 border-slate-200"
                                style={{ backgroundColor: current.bgColor, opacity: current.bgAlpha / 100 }}
                            />
                            <span className="text-xs font-bold text-slate-500 w-16 text-right">{current.bgColor}</span>
                        </div>
                        <div className="space-y-1">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-slate-600">{t('host.bgAlpha')}</span>
                                <span className="text-xs font-bold text-slate-500">{current.bgAlpha}%</span>
                            </div>
                            <input
                                type="range"
                                min={0}
                                max={100}
                                value={current.bgAlpha}
                                onChange={(e) => updateCurrent({ bgAlpha: Number(e.target.value) })}
                                className="w-full accent-blue-500"
                            />
                        </div>
                    </div>

                    {/* ---- Background Upload + Placement ---- */}
                    <div className="space-y-3">
                        <label className="text-sm font-bold text-slate-800">{t('host.uploadBg')}</label>
                        <input
                            ref={bgInputRef}
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={handleFileUpload}
                        />
                        {current.bgImage ? (
                            <>
                                {/* Exact Aspect Ratio Interactive Preview Box */}
                                <div
                                    ref={previewRef}
                                    className={`relative w-full rounded-xl overflow-hidden border-2 border-slate-200 shadow-inner bg-slate-50 ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
                                    onPointerDown={handlePointerDown}
                                    style={{
                                        touchAction: 'none',
                                        aspectRatio: areaRatios[activeTab],
                                        backgroundImage: `url(${current.bgImage})`,
                                        backgroundSize: `${current.bgScale}%`,
                                        backgroundPosition: `${current.bgOffsetX}% ${current.bgOffsetY}%`,
                                        backgroundRepeat: 'no-repeat',
                                        backgroundColor: current.bgColor,
                                    }}
                                >
                                    <div className="absolute inset-0 bg-white" style={{ opacity: 1 - current.bgAlpha / 100 }} />
                                </div>
                                <p className="text-xs text-slate-500 italic text-center leading-tight">
                                    {t('host.dragToPan')}
                                </p>
                                {/* Scale slider */}
                                <div className="space-y-1">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-slate-600">{t('host.bgScale')}</span>
                                        <span className="text-xs font-bold text-slate-500">{current.bgScale}%</span>
                                    </div>
                                    <input
                                        type="range"
                                        min={10}
                                        max={300}
                                        value={current.bgScale}
                                        onChange={(e) => updateCurrent({ bgScale: Number(e.target.value) })}
                                        className="w-full accent-blue-500"
                                    />
                                </div>
                                {/* Delete button */}
                                <button
                                    onClick={() => updateCurrent({ bgImage: null, bgScale: 100, bgOffsetX: 50, bgOffsetY: 50 })}
                                    className="text-xs font-bold text-red-500 hover:text-red-700 flex items-center gap-1"
                                >
                                    <Trash2 size={12} /> {t('host.resetBg')}
                                </button>
                            </>
                        ) : (
                            <Button
                                variant="outline"
                                className="w-full text-slate-700 font-bold border-dashed border-2"
                                onClick={() => bgInputRef.current?.click()}
                            >
                                <Upload size={16} className="mr-2" /> {t('host.uploadBg')}
                            </Button>
                        )}
                    </div>

                    {/* ---- Reset All ---- */}
                    <Button
                        variant="outline"
                        className="w-full text-red-600 border-red-200 hover:bg-red-50 font-bold"
                        onClick={() => {
                            updateCurrent({
                                bgImage: null,
                                bgColor: '#ffffff',
                                bgAlpha: 100,
                                bgScale: 100,
                                bgOffsetX: 50,
                                bgOffsetY: 50,
                            });
                        }}
                    >
                        <Trash2 size={14} className="mr-2" /> {t('host.resetBg')}
                    </Button>
                </div>
            </div>
        </div>
    );
}
