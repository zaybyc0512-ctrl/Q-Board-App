"use client";

import { useRef, useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Upload, Trash2, Image as ImageIcon } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";

export interface GuestBgData {
    bgImage?: string | null;
    bgColor?: string;
    bgAlpha?: number;
    bgScale?: number;
    bgOffsetX?: number;
    bgOffsetY?: number;
}

interface GuestBackgroundSettingsProps {
    isOpen: boolean;
    onClose: () => void;
    targetName: string;
    initialData?: GuestBgData;
    onApply: (data: GuestBgData) => void;
}

export function GuestBackgroundSettings({
    isOpen,
    onClose,
    targetName,
    initialData,
    onApply,
}: GuestBackgroundSettingsProps) {
    const { t } = useLanguage();
    const bgInputRef = useRef<HTMLInputElement>(null);

    const [bgImage, setBgImage] = useState<string | null>(null);
    const [bgColor, setBgColor] = useState('#ffffff');
    const [bgAlpha, setBgAlpha] = useState(100);
    const [bgScale, setBgScale] = useState(100);
    const [bgOffsetX, setBgOffsetX] = useState(50);
    const [bgOffsetY, setBgOffsetY] = useState(50);

    // Drag state for image placement
    const previewRef = useRef<HTMLDivElement>(null);
    const [isDragging, setIsDragging] = useState(false);

    // Reset when opened for a new target
    useEffect(() => {
        if (isOpen) {
            setBgImage(initialData?.bgImage || null);
            setBgColor(initialData?.bgColor || '#ffffff');
            setBgAlpha(initialData?.bgAlpha ?? 100);
            setBgScale(initialData?.bgScale ?? 100);
            setBgOffsetX(initialData?.bgOffsetX ?? 50);
            setBgOffsetY(initialData?.bgOffsetY ?? 50);
        }
    }, [isOpen, initialData]);

    const [imageRatio, setImageRatio] = useState<number>(1);
    const containerRatio = 16 / 9;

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
                    setBgImage(result);
                    setBgScale(Math.max(100, (containerRatio / ratio) * 100));
                };
                img.src = result;
            }
        };
        reader.readAsDataURL(file);
        e.target.value = '';
    };

    const dragStartRef = useRef<{ startX: number; startY: number; origOffsetX: number; origOffsetY: number } | null>(null);

    const handlePointerDown = useCallback((e: React.PointerEvent) => {
        e.preventDefault();
        if (!previewRef.current) return;
        dragStartRef.current = {
            startX: e.clientX,
            startY: e.clientY,
            origOffsetX: bgOffsetX,
            origOffsetY: bgOffsetY,
        };
        setIsDragging(true);
    }, [bgOffsetX, bgOffsetY]);

    useEffect(() => {
        if (!isDragging) return;
        const onMove = (e: PointerEvent) => {
            if (!previewRef.current || !dragStartRef.current) return;
            const previewWidth = previewRef.current.clientWidth;
            const previewHeight = previewRef.current.clientHeight;

            const deltaX = e.clientX - dragStartRef.current.startX;
            const deltaY = e.clientY - dragStartRef.current.startY;

            const sx = bgScale / 100;
            const sy = sx * (containerRatio / imageRatio);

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

            setBgOffsetX(Math.round(newOffsetX));
            setBgOffsetY(Math.round(newOffsetY));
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
    }, [isDragging, bgScale, containerRatio, imageRatio]);

    const handleApply = () => {
        onApply({ bgImage, bgColor, bgAlpha, bgScale, bgOffsetX, bgOffsetY });
        onClose();
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden max-h-[90vh] overflow-y-auto">
                <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
                    <h3 className="font-bold text-slate-900 text-lg flex items-center gap-2">
                        <ImageIcon size={20} className="text-pink-500" />
                        {t('host.guestBg')}: {targetName}
                    </h3>
                    <Button variant="ghost" size="sm" onClick={onClose} className="text-slate-900 font-bold">
                        {t('common.close')}
                    </Button>
                </div>

                <div className="p-6 space-y-6">
                    <div className="space-y-3">
                        <label className="text-sm font-bold text-slate-800">{t('host.bgColor')}</label>
                        <div className="flex items-center gap-3">
                            <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="w-10 h-10 rounded-lg border-2 border-slate-200 cursor-pointer" />
                            <div className="flex-1 h-10 rounded-lg border-2 border-slate-200" style={{ backgroundColor: bgColor, opacity: bgAlpha / 100 }} />
                            <span className="text-xs font-bold text-slate-500 w-10 text-right">{bgColor}</span>
                        </div>
                        <div className="space-y-1">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-slate-600">{t('host.bgAlpha')}</span>
                                <span className="text-xs font-bold text-slate-500">{bgAlpha}%</span>
                            </div>
                            <input type="range" min={0} max={100} value={bgAlpha} onChange={(e) => setBgAlpha(Number(e.target.value))} className="w-full accent-pink-500" />
                        </div>
                    </div>

                    <div className="space-y-3">
                        <label className="text-sm font-bold text-slate-800">{t('host.uploadBg')}</label>
                        <input ref={bgInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileUpload} />
                        {bgImage ? (
                            <>
                                <div
                                    ref={previewRef}
                                    className={`relative w-full rounded-xl border-2 border-slate-200 shadow-inner bg-slate-50 overflow-hidden ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
                                    onPointerDown={handlePointerDown}
                                    style={{
                                        touchAction: 'none',
                                        aspectRatio: containerRatio,
                                        backgroundImage: `url(${bgImage})`,
                                        backgroundSize: `${bgScale}%`,
                                        backgroundPosition: `${bgOffsetX}% ${bgOffsetY}%`,
                                        backgroundRepeat: 'no-repeat',
                                        backgroundColor: bgColor,
                                    }}
                                >
                                    <div className="absolute inset-0 bg-white" style={{ opacity: 1 - bgAlpha / 100 }} />
                                </div>
                                <p className="text-xs text-slate-500 italic text-center leading-tight">
                                    {t('host.dragToPan')}
                                </p>
                                <div className="space-y-1">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-slate-600">{t('host.bgScale')}</span>
                                        <span className="text-xs font-bold text-slate-500">{bgScale}%</span>
                                    </div>
                                    <input type="range" min={10} max={300} value={bgScale} onChange={(e) => setBgScale(Number(e.target.value))} className="w-full accent-pink-500" />
                                </div>
                                <button onClick={() => { setBgImage(null); setBgOffsetX(50); setBgOffsetY(50); setBgScale(100); }} className="text-xs font-bold text-red-500 hover:text-red-700 flex items-center gap-1">
                                    <Trash2 size={12} /> {t('host.resetBg')}
                                </button>
                            </>
                        ) : (
                            <Button variant="outline" className="w-full text-slate-700 font-bold border-dashed border-2 hover:bg-slate-50" onClick={() => bgInputRef.current?.click()}>
                                <Upload size={16} className="mr-2" /> {t('host.uploadBg')}
                            </Button>
                        )}
                    </div>

                    <Button className="w-full bg-pink-500 hover:bg-pink-600 text-white font-bold" onClick={handleApply}>
                        {t('common.save')}
                    </Button>
                </div>
            </div>
        </div>
    );
}
