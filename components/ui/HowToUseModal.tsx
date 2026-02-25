"use client";

import { X } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";

interface HowToUseModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export function HowToUseModal({ isOpen, onClose }: HowToUseModalProps) {
    const { t } = useLanguage();

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden max-h-[80vh] flex flex-col relative animate-fade-in-up">

                {/* Header Container */}
                <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10 shrink-0">
                    <h2 className="font-extrabold text-slate-900 text-xl tracking-tight">
                        {t('home.howToUseTitle')}
                    </h2>
                    <button
                        onClick={onClose}
                        className="p-2 -mr-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors flex items-center justify-center"
                        title={t('common.close')}
                    >
                        <X size={20} strokeWidth={2.5} />
                    </button>
                </div>

                {/* Scrollable Content Container */}
                <div className="p-6 md:p-8 overflow-y-auto w-full">
                    <div className="space-y-8 text-slate-800 leading-relaxed text-[15px]">

                        {/* Section 1: Intro */}
                        <section className="space-y-3">
                            <h3 className="font-bold text-lg text-emerald-600 border-b-2 border-emerald-100 pb-1 inline-block">
                                {t('home.htuIntroTitle')}
                            </h3>
                            <p className="font-medium text-slate-700">
                                {t('home.htuIntroDesc')}
                            </p>
                        </section>

                        {/* Section 2: Basic Usage */}
                        <section className="space-y-4">
                            <h3 className="font-bold text-lg text-blue-600 border-b-2 border-blue-100 pb-1 inline-block">
                                {t('home.htuBasicTitle')}
                            </h3>
                            <ul className="space-y-3">
                                <li className="font-medium text-slate-700">
                                    {t('home.htuBasic1')}
                                </li>
                                <li className="font-medium text-slate-700">
                                    {t('home.htuBasic2')}
                                </li>
                                <li className="font-medium text-slate-700">
                                    {t('home.htuBasic3')}
                                </li>
                                <li className="font-medium text-slate-700">
                                    {t('home.htuBasic4')}
                                </li>
                            </ul>
                        </section>

                        {/* Section 3: Advanced Usage */}
                        <section className="space-y-4">
                            <h3 className="font-bold text-lg text-purple-600 border-b-2 border-purple-100 pb-1 inline-block">
                                {t('home.htuAdvancedTitle')}
                            </h3>
                            <ul className="space-y-3 list-disc pl-5">
                                <li className="font-medium text-slate-700">
                                    {t('home.htuAdvanced1')}
                                </li>
                                <li className="font-medium text-slate-700">
                                    {t('home.htuAdvanced2')}
                                </li>
                                <li className="font-medium text-slate-700">
                                    {t('home.htuAdvanced3')}
                                </li>
                            </ul>
                        </section>

                    </div>
                </div>

            </div>
        </div>
    );
}
