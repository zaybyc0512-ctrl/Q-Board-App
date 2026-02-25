"use client";

import { useLanguage } from "@/lib/i18n/LanguageContext";
import { Button } from "@/components/ui/button";
import { Globe } from "lucide-react";

export function LanguageSwitcher({ className }: { className?: string }) {
    const { language, setLanguage } = useLanguage();

    return (
        <Button
            variant="ghost"
            size="sm"
            className={className}
            onClick={() => setLanguage(language === 'ja' ? 'en' : 'ja')}
            title="Switch Language / 言語切り替え"
        >
            <Globe size={16} className="mr-2" />
            {language === 'ja' ? 'English' : '日本語'}
        </Button>
    );
}
