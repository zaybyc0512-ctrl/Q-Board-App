"use client";

import { useState, useEffect, useCallback } from 'react';
import { Question } from './question';

const STORAGE_KEY = 'qboard-questions';

function loadFromStorage(): Question[] {
    if (typeof window === 'undefined') return [];
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (!stored) return [];
        const parsed = JSON.parse(stored);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        console.error('[useQuestions] Failed to parse localStorage');
        return [];
    }
}

function saveToStorage(questions: Question[]) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(questions));
    } catch (e) {
        console.error('[useQuestions] Failed to save to localStorage', e);
    }
}

export function useQuestions() {
    // Always start empty (matches SSR) — load from localStorage after mount
    const [questions, setQuestions] = useState<Question[]>([]);
    const [mounted, setMounted] = useState(false);

    // Load from localStorage after mount (hydration-safe)
    useEffect(() => {
        const stored = loadFromStorage();
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setQuestions(stored);
        setMounted(true);
    }, []);

    // Save to localStorage whenever questions change (only after mount)
    useEffect(() => {
        if (!mounted) return;
        saveToStorage(questions);
    }, [questions, mounted]);

    const addQuestion = useCallback((question: Question) => {
        setQuestions(prev => [...prev, question]);
    }, []);

    const updateQuestion = useCallback((id: string, updates: Partial<Omit<Question, 'id' | 'createdAt'>>) => {
        setQuestions(prev =>
            prev.map(q => q.id === id ? { ...q, ...updates } : q)
        );
    }, []);

    const deleteQuestion = useCallback((id: string) => {
        setQuestions(prev => prev.filter(q => q.id !== id));
    }, []);

    const importQuestions = useCallback((data: Question[], mode: 'replace' | 'append' = 'replace') => {
        if (mode === 'replace') {
            setQuestions(data);
        } else {
            setQuestions(prev => [...prev, ...data]);
        }
    }, []);

    const exportQuestions = useCallback(() => {
        const json = JSON.stringify(questions, null, 2);
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `qboard-questions-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }, [questions]);

    return {
        questions,
        mounted,
        addQuestion,
        updateQuestion,
        deleteQuestion,
        importQuestions,
        exportQuestions,
    };
}
