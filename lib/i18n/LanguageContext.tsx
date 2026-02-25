"use client";

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { translations, Language } from './translations';

// Helper to access nested keys safely
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function getNestedValue(obj: any, path: string): string {
    return path.split('.').reduce((prev, curr) => {
        return prev ? prev[curr] : null;
    }, obj) || path;
}

interface LanguageContextType {
    language: Language;
    setLanguage: (lang: Language) => void;
    t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: ReactNode }) {
    // Initialize with 'ja' to avoid hydration mismatch, then update in useEffect
    const [language, setLanguageState] = useState<Language>('ja');
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        // This effect runs only on the client side after initial render.
        // It reads the language preference from localStorage and updates the state.
        // This pattern is necessary to avoid hydration mismatches when using client-side storage.
        const savedLang = localStorage.getItem('qboard-lang') as Language;
        if (savedLang && (savedLang === 'ja' || savedLang === 'en')) {
            setTimeout(() => {
                setLanguageState(savedLang);
            }, 0);
        }
        setTimeout(() => setMounted(true), 0);
    }, []);

    const setLanguage = (lang: Language) => {
        setLanguageState(lang);
        localStorage.setItem('qboard-lang', lang);
    };

    const t = (key: string): string => {
        const langData = translations[language];
        return getNestedValue(langData, key);
    };

    // Prevent hydration mismatch by rendering children only after mount or ensuring initial state matches server
    // For simple i18n, we can just return children, but text might flash. 
    // To avoid complex SSR issues with localStorage, we accept a flash or use a loading state if strict.
    // Here we return children but the context value will be 'ja' initially on server, and execute effect on client.

    return (
        <LanguageContext.Provider value={{ language, setLanguage, t }}>
            {mounted ? children : <div className="invisible">{children}</div>}
        </LanguageContext.Provider>
    );
}

export function useLanguage() {
    const context = useContext(LanguageContext);
    if (context === undefined) {
        throw new Error('useLanguage must be used within a LanguageProvider');
    }
    return context;
}
