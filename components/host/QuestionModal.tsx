"use client";

import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    X,
    Type,
    List,
    ImageIcon,
    Plus,
    Trash2,
    Upload
} from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { Question } from "@/lib/questions/question";
import { compressImage } from "@/lib/questions/imageUtils";

interface QuestionModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (question: Question) => void;
    editingQuestion?: Question | null;
}

export function QuestionModal({ isOpen, onClose, onSave, editingQuestion }: QuestionModalProps) {
    const { t } = useLanguage();
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [title, setTitle] = useState("");
    const [type, setType] = useState<'text' | 'choices' | 'image'>("text");
    const [textContent, setTextContent] = useState("");
    const [choices, setChoices] = useState<string[]>(["", ""]);
    const [imageContent, setImageContent] = useState("");
    const [imageScale, setImageScale] = useState(100);
    const [timeLimit, setTimeLimit] = useState(30);
    const [points, setPoints] = useState(10);
    const [isCompressing, setIsCompressing] = useState(false);

    // Initialize form when editing
    useEffect(() => {
        if (editingQuestion) {
            setTitle(editingQuestion.title);
            setType(editingQuestion.type);
            setTimeLimit(editingQuestion.timeLimit);
            setPoints(editingQuestion.points);

            if (editingQuestion.type === 'choices') {
                try {
                    setChoices(JSON.parse(editingQuestion.content));
                } catch {
                    setChoices(["", ""]);
                }
            } else if (editingQuestion.type === 'image') {
                setImageContent(editingQuestion.content);
                setImageScale(editingQuestion.imageScale || 100);
                setTextContent("");
            } else {
                setTextContent(editingQuestion.content);
            }
        } else {
            resetForm();
        }
    }, [editingQuestion, isOpen]);

    const resetForm = () => {
        setTitle("");
        setType("text");
        setTextContent("");
        setChoices(["", ""]);
        setImageContent("");
        setImageScale(100);
        setTimeLimit(30);
        setPoints(10);
    };

    const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsCompressing(true);
        try {
            const compressed = await compressImage(file, 800, 0.7);
            setImageContent(compressed);
        } catch (err) {
            console.error("Image compression failed:", err);
        } finally {
            setIsCompressing(false);
        }
    };

    const addChoice = () => {
        setChoices(prev => [...prev, ""]);
    };

    const removeChoice = (index: number) => {
        if (choices.length <= 2) return; // minimum 2 choices
        setChoices(prev => prev.filter((_, i) => i !== index));
    };

    const updateChoice = (index: number, value: string) => {
        setChoices(prev => prev.map((c, i) => i === index ? value : c));
    };

    const getContent = (): string => {
        switch (type) {
            case 'text': return textContent;
            case 'choices': return JSON.stringify(choices.filter(c => c.trim()));
            case 'image': return imageContent;
        }
    };

    const isValid = (): boolean => {
        if (!title.trim()) return false;
        if (type === 'choices') {
            const filled = choices.filter(c => c.trim());
            if (filled.length < 2) return false;
        }
        if (type === 'image' && !imageContent) return false;
        return true;
    };

    const handleSave = () => {
        if (!isValid()) return;

        const question: Question = {
            id: editingQuestion?.id || crypto.randomUUID(),
            title: title.trim(),
            type,
            content: getContent(),
            imageScale: type === 'image' ? imageScale : undefined,
            timeLimit,
            points,
            createdAt: editingQuestion?.createdAt || Date.now(),
        };

        onSave(question);
        onClose();
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/40 backdrop-blur-sm"
                onClick={onClose}
            />

            {/* Modal */}
            <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
                {/* Header */}
                <div className="flex items-center justify-between p-5 border-b border-slate-100">
                    <h2 className="text-lg font-bold text-slate-800">
                        {editingQuestion ? t('host.editQuestion') : t('host.createQuestion')}
                    </h2>
                    <button
                        onClick={onClose}
                        className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Body */}
                <div className="p-5 space-y-5">
                    {/* Question Title */}
                    <div className="space-y-1.5">
                        <label className="text-sm font-semibold text-slate-700">{t('host.questionTitle')}</label>
                        <textarea
                            className="w-full border border-slate-200 rounded-xl p-3 text-sm text-slate-800 resize-none focus:ring-2 focus:ring-blue-200 focus:border-blue-300 outline-none min-h-[80px]"
                            placeholder={t('host.questionTitlePlaceholder')}
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                        />
                    </div>

                    {/* Question Type Selector */}
                    <div className="space-y-1.5">
                        <label className="text-sm font-semibold text-slate-700">{t('host.questionType')}</label>
                        <div className="flex gap-2">
                            {[
                                { key: 'text' as const, icon: Type, label: t('host.typeText') },
                                { key: 'choices' as const, icon: List, label: t('host.typeChoices') },
                                { key: 'image' as const, icon: ImageIcon, label: t('host.typeImage') },
                            ].map(({ key, icon: Icon, label }) => (
                                <button
                                    key={key}
                                    onClick={() => setType(key)}
                                    className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl font-bold text-sm border-2 transition-all ${type === key
                                        ? 'border-blue-400 bg-blue-50 text-blue-700'
                                        : 'border-slate-100 bg-slate-50 text-slate-500 hover:border-slate-200'
                                        }`}
                                >
                                    <Icon size={16} />
                                    {label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Dynamic Content Area */}
                    <div className="space-y-1.5">
                        {type === 'text' && (
                            <>
                                <label className="text-sm font-semibold text-slate-700">{t('host.typeText')}</label>
                                <textarea
                                    className="w-full border border-slate-200 rounded-xl p-3 text-sm text-slate-800 resize-none focus:ring-2 focus:ring-blue-200 focus:border-blue-300 outline-none min-h-[60px]"
                                    placeholder={t('host.typeText')}
                                    value={textContent}
                                    onChange={(e) => setTextContent(e.target.value)}
                                />
                            </>
                        )}

                        {type === 'choices' && (
                            <>
                                <label className="text-sm font-semibold text-slate-700">{t('host.typeChoices')}</label>
                                <div className="space-y-2">
                                    {choices.map((choice, index) => (
                                        <div key={index} className="flex items-center gap-2">
                                            <span className="text-xs font-bold text-slate-400 w-6 text-center shrink-0">
                                                {String.fromCharCode(65 + index)}
                                            </span>
                                            <Input
                                                className="flex-1 text-sm text-slate-800"
                                                placeholder={`${t('host.choicePlaceholder')} ${String.fromCharCode(65 + index)}`}
                                                value={choice}
                                                onChange={(e) => updateChoice(index, e.target.value)}
                                            />
                                            {choices.length > 2 && (
                                                <button
                                                    onClick={() => removeChoice(index)}
                                                    className="p-1 text-slate-300 hover:text-red-500 transition-colors"
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                    <button
                                        onClick={addChoice}
                                        className="w-full flex items-center justify-center gap-1 py-2 rounded-xl border-2 border-dashed border-slate-200 text-slate-400 hover:text-slate-600 hover:border-slate-300 text-sm font-medium transition-colors"
                                    >
                                        <Plus size={14} />
                                        {t('host.addChoice')}
                                    </button>
                                </div>
                            </>
                        )}

                        {type === 'image' && (
                            <>
                                <label className="text-sm font-semibold text-slate-700">{t('host.typeImage')}</label>
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={handleImageSelect}
                                />
                                {imageContent ? (
                                    <div className="relative group">
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img
                                            src={imageContent}
                                            alt="Preview"
                                            className="w-full rounded-xl border border-slate-200 max-h-48 object-contain bg-slate-50"
                                        />
                                        <button
                                            onClick={() => fileInputRef.current?.click()}
                                            className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity rounded-xl text-white font-bold text-sm"
                                        >
                                            <Upload size={16} className="mr-2" />
                                            {t('host.selectImage')}
                                        </button>
                                    </div>
                                ) : (
                                    <button
                                        onClick={() => fileInputRef.current?.click()}
                                        disabled={isCompressing}
                                        className="w-full py-8 rounded-xl border-2 border-dashed border-slate-200 text-slate-400 hover:text-slate-600 hover:border-slate-300 transition-colors flex flex-col items-center gap-2"
                                    >
                                        <Upload size={24} />
                                        <span className="text-sm font-medium">
                                            {isCompressing ? '...' : t('host.selectImage')}
                                        </span>
                                    </button>
                                )}
                                {imageContent && (
                                    <div className="space-y-1.5 pt-3">
                                        <div className="flex items-center justify-between">
                                            <span className="text-sm font-semibold text-slate-700">{t('host.imageScale')}</span>
                                            <span className="text-sm font-bold text-slate-500">{imageScale}%</span>
                                        </div>
                                        <input
                                            type="range"
                                            min={10}
                                            max={200}
                                            value={imageScale}
                                            onChange={(e) => setImageScale(Number(e.target.value))}
                                            onPointerDown={(e) => e.stopPropagation()}
                                            className="w-full accent-blue-500"
                                        />
                                    </div>
                                )}
                            </>
                        )}
                    </div>

                    {/* Time Limit & Points */}
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <label className="text-sm font-semibold text-slate-700">{t('host.timeLimit')} ({t('host.seconds')})</label>
                            <Input
                                type="number"
                                min={5}
                                max={300}
                                value={timeLimit}
                                onChange={(e) => setTimeLimit(Number(e.target.value) || 30)}
                                className="text-sm text-slate-800"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-sm font-semibold text-slate-700">{t('host.points')}</label>
                            <Input
                                type="number"
                                min={1}
                                max={100}
                                value={points}
                                onChange={(e) => setPoints(Number(e.target.value) || 10)}
                                className="text-sm text-slate-800"
                            />
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="flex items-center justify-end gap-3 p-5 border-t border-slate-100">
                    <Button
                        variant="ghost"
                        onClick={onClose}
                        className="text-slate-600 font-bold"
                    >
                        {t('host.cancel')}
                    </Button>
                    <Button
                        onClick={handleSave}
                        disabled={!isValid()}
                        className="bg-blue-500 hover:bg-blue-600 text-white font-bold px-6"
                    >
                        {t('host.save')}
                    </Button>
                </div>
            </div>
        </div>
    );
}
