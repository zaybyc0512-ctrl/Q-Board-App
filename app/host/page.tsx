"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
    Maximize,
    Monitor,
    Settings,
    Users,
    Clock,
    Play,
    StopCircle,
    Eye,
    EyeOff,
    Image as ImageIcon,
    Plus,
    LogOut,
    Copy,
    Check,
    Pencil,
    Trash2,
    Download,
    Upload,
    Zap,
    List,
    Type,
    Send,
    Trophy,
    CircleCheck,
    CircleX,
    ChevronLeft,
    ChevronRight,
    ChevronUp,
    ChevronDown,
    Share2,
    Award,
    ToggleLeft,
    ToggleRight
} from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { usePeer } from "@/lib/peer/PeerContext";
import { useQuestions } from "@/lib/questions/useQuestions";
import { Question } from "@/lib/questions/question";
import { QuestionModal } from "@/components/host/QuestionModal";
import { BackgroundSettings, AreaBgData } from "@/components/host/BackgroundSettings";
import { GuestBackgroundSettings, GuestBgData } from "@/components/host/GuestBackgroundSettings";
import { useSoundEffects } from "@/lib/sounds/useSoundEffects";
import { toPng } from "html-to-image";

type QuizPhase = 'idle' | 'presenting' | 'answering' | 'closed' | 'revealed' | 'ranking' | 'finalResult';

const TEAMS = [
    { key: 'none', label: '-', color: 'bg-slate-200', dot: 'bg-slate-400' },
    { key: 'red', label: 'Red', color: 'bg-red-100 text-red-700 border-red-200', dot: 'bg-red-500' },
    { key: 'blue', label: 'Blue', color: 'bg-blue-100 text-blue-700 border-blue-200', dot: 'bg-blue-500' },
    { key: 'green', label: 'Green', color: 'bg-emerald-100 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' },
    { key: 'yellow', label: 'Yellow', color: 'bg-amber-100 text-amber-700 border-amber-200', dot: 'bg-amber-500' },
];

export default function HostPage() {
    const router = useRouter();
    const { t } = useLanguage();
    const { myId, participants, disconnectPeer, broadcast, sendToGuest, onAnswerReceivedRef, onUpdateGuestBgRef } = usePeer();
    const { questions, mounted, addQuestion, updateQuestion, deleteQuestion, importQuestions, exportQuestions } = useQuestions();
    const { play } = useSoundEffects();

    const [chromaKey, setChromaKey] = useState(false);
    const [monitoring, setMonitoring] = useState(true);
    const [copied, setCopied] = useState(false);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [monitoringCollapsed, setMonitoringCollapsed] = useState(false);
    const [sidebarWidth, setSidebarWidth] = useState(320);
    const [monitoringHeight, setMonitoringHeight] = useState(192);
    const sidebarRef = useRef<HTMLDivElement>(null);
    const monitoringRef = useRef<HTMLDivElement>(null);
    const finalResultRef = useRef<HTMLDivElement>(null);

    // Read host/room name from sessionStorage
    const hostDisplayName = typeof window !== 'undefined' ? sessionStorage.getItem('qb_hostName') || '' : '';
    const roomDisplayName = typeof window !== 'undefined' ? sessionStorage.getItem('qb_roomName') || '' : '';

    // Question management state
    const [selectedQuestionId, setSelectedQuestionId] = useState<string | null>(null);
    const [modalOpen, setModalOpen] = useState(false);
    const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);

    // Ad-lib state
    const [adlibText, setAdlibText] = useState("");
    const [adlibQuestion, setAdlibQuestion] = useState<Question | null>(null);

    // Quiz phase state
    const [quizPhase, setQuizPhase] = useState<QuizPhase>('idle');
    const [timeRemaining, setTimeRemaining] = useState(0);
    const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

    // Answer tracking
    const [answers, setAnswers] = useState<Map<string, { answerType: string; data: string }>>(new Map());

    // Scoring
    const [judgements, setJudgements] = useState<Map<string, boolean>>(new Map());
    const [scores, setScores] = useState<Map<string, number>>(new Map());

    // Team management
    const [teamMap, setTeamMap] = useState<Map<string, string>>(new Map());

    // Background settings (Independent areas)
    const [hostBackgrounds, setHostBackgrounds] = useState<Record<'main' | 'sidebar' | 'monitoring', AreaBgData>>({
        main: { bgColor: '#ffffff', bgAlpha: 100, bgScale: 100, bgOffsetX: 50, bgOffsetY: 50 },
        sidebar: { bgColor: '#ffffff', bgAlpha: 100, bgScale: 100, bgOffsetX: 50, bgOffsetY: 50 },
        monitoring: { bgColor: '#ffffff', bgAlpha: 100, bgScale: 100, bgOffsetX: 50, bgOffsetY: 50 }
    });

    const [bgSettingsOpen, setBgSettingsOpen] = useState(false);
    const [guestBgModal, setGuestBgModal] = useState<{ isOpen: boolean; targetId: string; targetName: string }>({ isOpen: false, targetId: '', targetName: '' });
    const [guestBackgrounds, setGuestBackgrounds] = useState<Record<string, GuestBgData>>({});
    const [allowGuestBg, setAllowGuestBg] = useState(true);

    const importInputRef = useRef<HTMLInputElement>(null);

    const selectedQuestion = adlibQuestion || questions.find(q => q.id === selectedQuestionId) || null;

    // Wire up WebRTC callbacks
    useEffect(() => {
        onAnswerReceivedRef.current = (peerId: string, payload: { answerType: string; data: string }) => {
            setAnswers(prev => {
                const next = new Map(prev);
                next.set(peerId, payload);
                return next;
            });
        };
        onUpdateGuestBgRef.current = (peerId: string, payload: Record<'main' | 'flip', any>) => {
            setGuestBackgrounds(prev => ({
                ...prev,
                [peerId]: payload.flip // For the monitoring card, we use their flip background configuration
            }));
        };
        return () => {
            onAnswerReceivedRef.current = null;
            onUpdateGuestBgRef.current = null;
        };
    }, [onAnswerReceivedRef, onUpdateGuestBgRef]);

    // Cleanup timer on unmount
    useEffect(() => {
        return () => { if (timerRef.current) clearInterval(timerRef.current); };
    }, []);

    const handleCopyId = useCallback(() => {
        if (myId) {
            navigator.clipboard.writeText(myId).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
            });
        }
    }, [myId]);

    const handleDisband = () => {
        if (confirm(t('host.disband') + '?')) {
            disconnectPeer();
            router.push('/');
        }
    };

    const handleSaveQuestion = (question: Question) => {
        if (editingQuestion) {
            const { id, createdAt, ...updates } = question;
            void createdAt;
            updateQuestion(id, updates);
        } else {
            addQuestion(question);
        }
        setModalOpen(false);
        setEditingQuestion(null);
    };

    const handleEditQuestion = (question: Question) => {
        setEditingQuestion(question);
        setModalOpen(true);
    };

    const handleDeleteQuestion = (id: string) => {
        if (confirm(t('host.confirmDelete'))) {
            deleteQuestion(id);
            if (selectedQuestionId === id) {
                setSelectedQuestionId(null);
            }
        }
    };

    const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            try {
                const json = JSON.parse(ev.target?.result as string);
                if (Array.isArray(json)) {
                    importQuestions(json);
                    alert(t('host.importSuccess'));
                }
            } catch (err) {
                console.error('Import failed:', err);
                alert(t('common.error'));
            }
        };
        reader.readAsText(file);
        e.target.value = '';
    };

    const resetQuizState = () => {
        setQuizPhase('idle');
        setAnswers(new Map());
        setJudgements(new Map());
        setTimeRemaining(0);
        if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    };

    const handleAdlib = useCallback(() => {
        const text = adlibText.trim();
        if (!text) return;
        const now = Date.now();
        const q: Question = {
            id: crypto.randomUUID(),
            title: text,
            type: 'text',
            content: '',
            timeLimit: 30,
            points: 10,
            createdAt: now,
        };
        setAdlibQuestion(q);
        setSelectedQuestionId(null);
        setAdlibText("");
        resetQuizState();
    }, [adlibText]);

    const handleSelectQuestion = (id: string) => {
        setSelectedQuestionId(id);
        setAdlibQuestion(null);
        resetQuizState();
    };

    // --- Quiz Phase Actions ---

    const handleSendQuestion = () => {
        if (!selectedQuestion) return;
        broadcast({
            type: 'SYNC_QUESTION',
            payload: {
                title: selectedQuestion.title,
                type: selectedQuestion.type,
                content: selectedQuestion.content,
                timeLimit: selectedQuestion.timeLimit,
                points: selectedQuestion.points,
                imageScale: selectedQuestion.imageScale,
            }
        });
        setQuizPhase('presenting');
        setAnswers(new Map());
        setJudgements(new Map());
        setTimeRemaining(selectedQuestion.timeLimit);
        play('question');
    };

    const handleStartTimer = () => {
        if (!selectedQuestion) return;
        const limit = selectedQuestion.timeLimit;
        setTimeRemaining(limit);
        setQuizPhase('answering');

        broadcast({
            type: 'START_TIMER',
            payload: { timeLimit: limit }
        });

        if (timerRef.current) clearInterval(timerRef.current);
        timerRef.current = setInterval(() => {
            setTimeRemaining(prev => {
                if (prev <= 1) {
                    if (timerRef.current) clearInterval(timerRef.current);
                    timerRef.current = null;
                    setQuizPhase('closed');
                    broadcast({ type: 'CLOSE_ANSWERS', payload: null });
                    play('timeup');
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
    };

    const handleCloseAnswers = () => {
        setQuizPhase('closed');
        if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
        broadcast({ type: 'CLOSE_ANSWERS', payload: null });
    };

    const handleOpenAll = () => {
        setQuizPhase('revealed');
        const answersPayload = participants.map(p => {
            const answer = answers.get(p.id);
            return {
                peerId: p.id,
                name: p.name,
                answerType: answer?.answerType || '',
                data: answer?.data || '',
            };
        });
        broadcast({ type: 'OPEN_ALL', payload: { answers: answersPayload } });
        play('reveal');
    };

    // --- Phase 6: Judging (local only, no send to guest) ---
    const handleJudge = (peerId: string, correct: boolean) => {
        setJudgements(prev => {
            const next = new Map(prev);
            next.set(peerId, correct);
            return next;
        });
        if (correct && selectedQuestion) {
            setScores(prev => {
                const next = new Map(prev);
                next.set(peerId, (prev.get(peerId) || 0) + selectedQuestion.points);
                return next;
            });
        }
        play(correct ? 'correct' : 'incorrect');
    };

    // --- Phase 7.2: Batch reveal judges ---
    const handleRevealJudges = () => {
        const results = participants.map(p => ({
            peerId: p.id,
            correct: judgements.get(p.id) || false,
            points: (judgements.get(p.id) && selectedQuestion) ? selectedQuestion.points : 0,
        }));
        broadcast({ type: 'REVEAL_JUDGES', payload: { results } });
        play('correct');
    };

    // --- Phase 7.2: Final result ---
    const handleFinalResult = () => {
        setQuizPhase('finalResult');
        const ranking = buildRanking();
        broadcast({ type: 'FINAL_RESULT', payload: { ranking } });
    };

    const handleDownloadRanking = async () => {
        if (!finalResultRef.current) return;
        try {
            const dataUrl = await toPng(finalResultRef.current, { backgroundColor: '#ffffff' });
            const link = document.createElement('a');
            link.download = 'q-board-ranking.png';
            link.href = dataUrl;
            link.click();
        } catch (err) {
            console.error('Failed to generate image:', err);
        }
    };

    const handleShareX = () => {
        const ranking = buildRanking();
        const top3 = ranking.slice(0, 3).map((e, i) => `${i + 1}. ${e.name}: ${e.score}pts`).join('\n');
        const text = `Q-Board \u30af\u30a4\u30ba\u7d50\u679c\ud83c\udfc6\n${top3}\n#QBoard`;
        window.open(`https://x.com/intent/tweet?text=${encodeURIComponent(text)}`, '_blank');
    };

    // --- Phase 6: Team cycling ---
    const handleCycleTeam = (peerId: string) => {
        setTeamMap(prev => {
            const next = new Map(prev);
            const current = prev.get(peerId) || 'none';
            const idx = TEAMS.findIndex(t => t.key === current);
            const nextTeam = TEAMS[(idx + 1) % TEAMS.length].key;
            next.set(peerId, nextTeam);

            // Broadcast team update
            const teams = Array.from(next.entries()).map(([pid, team]) => ({ peerId: pid, team }));
            broadcast({ type: 'UPDATE_TEAMS', payload: { teams } });

            return next;
        });
    };

    // --- Phase 6: Ranking ---
    const handleShowRanking = () => {
        setQuizPhase('ranking');
        const ranking = participants.map(p => ({
            peerId: p.id,
            name: p.name,
            team: teamMap.get(p.id) || 'none',
            score: scores.get(p.id) || 0,
        })).sort((a, b) => b.score - a.score);
        broadcast({ type: 'SHOW_RANKING', payload: { ranking } });
    };

    // Render content for preview based on question type
    const renderPreviewContent = (question: Question) => {
        switch (question.type) {
            case 'text':
                return question.content ? (
                    <p className="text-xl text-slate-600 mt-4">{question.content}</p>
                ) : null;
            case 'choices': {
                let parsed: string[] = [];
                try { parsed = JSON.parse(question.content); } catch { /* empty */ }
                return parsed.length > 0 ? (
                    <div className="grid grid-cols-2 gap-3 mt-6 w-full max-w-lg">
                        {parsed.map((choice, i) => (
                            <div
                                key={i}
                                className="bg-slate-50 rounded-xl px-4 py-3 text-left font-semibold text-slate-800 border border-slate-200"
                            >
                                <span className="text-blue-500 font-bold mr-2">{String.fromCharCode(65 + i)}.</span>
                                {choice}
                            </div>
                        ))}
                    </div>
                ) : null;
            }
            case 'image':
                return question.content ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        src={question.content}
                        alt="Question"
                        className="max-h-48 rounded-xl object-contain mt-4"
                    />
                ) : null;
            default:
                return null;
        }
    };

    // Render answer preview for monitoring
    const renderAnswerPreview = (answer: { answerType: string; data: string }) => {
        switch (answer.answerType) {
            case 'draw':
                return (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={answer.data} alt="Drawing" className="w-full h-full object-contain" />
                );
            case 'text':
                return (
                    <p className="text-xs text-slate-700 p-2 break-words overflow-hidden">{answer.data}</p>
                );
            case 'choice':
                return (
                    <span className="text-2xl font-black text-pink-500">{answer.data}</span>
                );
            default:
                return null;
        }
    };

    // Type icon helper
    const getTypeIcon = (type: Question['type']) => {
        switch (type) {
            case 'text': return <Type size={14} />;
            case 'choices': return <List size={14} />;
            case 'image': return <ImageIcon size={14} />;
        }
    };

    // Phase badge color
    const getPhaseBadge = () => {
        switch (quizPhase) {
            case 'idle': return null;
            case 'presenting': return <span className="bg-blue-100 text-blue-700 px-3 py-1 rounded-full text-xs font-bold">{t('host.sendQuestion')}</span>;
            case 'answering': return <span className="bg-amber-100 text-amber-700 px-3 py-1 rounded-full text-xs font-bold animate-pulse">{t('host.timerRunning')}</span>;
            case 'closed': return <span className="bg-red-100 text-red-700 px-3 py-1 rounded-full text-xs font-bold">{t('host.answersClosed')}</span>;
            case 'revealed': return <span className="bg-emerald-100 text-emerald-700 px-3 py-1 rounded-full text-xs font-bold">{t('host.revealed')}</span>;
            case 'ranking': return <span className="bg-purple-100 text-purple-700 px-3 py-1 rounded-full text-xs font-bold">{t('host.ranking')}</span>;
            case 'finalResult': return <span className="bg-amber-100 text-amber-700 px-3 py-1 rounded-full text-xs font-bold">{t('host.finalResult')}</span>;
        }
    };

    // Get team dot color for a participant
    const getTeamDot = (peerId: string) => {
        const teamKey = teamMap.get(peerId) || 'none';
        const team = TEAMS.find(t => t.key === teamKey);
        if (!team || teamKey === 'none') return null;
        return <div className={`w-3 h-3 rounded-full ${team.dot} ring-1 ring-white shadow-sm`} />;
    };

    // Build ranking data
    const buildRanking = () => {
        return participants.map(p => ({
            peerId: p.id,
            name: p.name,
            team: teamMap.get(p.id) || 'none',
            score: scores.get(p.id) || 0,
        })).sort((a, b) => b.score - a.score);
    };

    // Team scores
    const buildTeamRanking = () => {
        const teamScores: Record<string, number> = {};
        participants.forEach(p => {
            const team = teamMap.get(p.id) || 'none';
            if (team !== 'none') {
                teamScores[team] = (teamScores[team] || 0) + (scores.get(p.id) || 0);
            }
        });
        return Object.entries(teamScores)
            .map(([team, score]) => ({ team, score }))
            .sort((a, b) => b.score - a.score);
    };

    const getBgStyle = (area: 'main' | 'sidebar' | 'monitoring') => {
        if (chromaKey) return { backgroundColor: '#00FF00' };

        const settings = hostBackgrounds[area];
        if (!settings) return undefined;

        if (settings.bgImage) {
            return {
                backgroundImage: `url(${settings.bgImage})`,
                backgroundSize: `${settings.bgScale}%`,
                backgroundPosition: `${settings.bgOffsetX}% ${settings.bgOffsetY}%`,
                backgroundRepeat: 'no-repeat',
            };
        }

        // Convert hex to rgba
        const r = parseInt(settings.bgColor.slice(1, 3), 16) || 255;
        const g = parseInt(settings.bgColor.slice(3, 5), 16) || 255;
        const b = parseInt(settings.bgColor.slice(5, 7), 16) || 255;
        return { backgroundColor: `rgba(${r}, ${g}, ${b}, ${settings.bgAlpha / 100})` };
    };

    return (
        <div
            className={`min-h-screen flex flex-col ${chromaKey ? 'bg-[#00FF00]' : 'bg-slate-100'}`}
            style={getBgStyle('main')}
        >
            {/* Header */}
            <header className={`${chromaKey ? 'bg-[#00FF00]' : 'bg-white border-b border-slate-200 shadow-sm'} px-6 py-4 flex items-center justify-between z-10`}>
                <div className="flex items-center space-x-4">
                    <div className="bg-blue-100 p-2 rounded-lg text-blue-600">
                        <Monitor size={20} />
                    </div>
                    <div>
                        <h1 className="font-bold text-slate-800">
                            {roomDisplayName || t('host.room')}
                        </h1>
                        <div className="text-xs text-slate-400 font-mono flex items-center gap-1">
                            {hostDisplayName && (
                                <span className="text-slate-500 mr-2">{t('host.hostLabel')}: {hostDisplayName}</span>
                            )}
                            {t('host.id')}: {myId || 'Generating...'}
                            {myId && (
                                <button
                                    onClick={handleCopyId}
                                    className="ml-1 p-0.5 rounded hover:bg-slate-100 transition-colors"
                                    title={copied ? t('host.copied') : t('host.id')}
                                >
                                    {copied
                                        ? <Check size={12} className="text-emerald-500" />
                                        : <Copy size={12} className="text-slate-400 hover:text-slate-600" />
                                    }
                                </button>
                            )}
                        </div>
                    </div>
                    {/* Phase Badge */}
                    <div className="ml-4">{getPhaseBadge()}</div>
                </div>
                <div className="flex items-center space-x-3">
                    <LanguageSwitcher />
                    <Button
                        variant="outline"
                        size="sm"
                        className={chromaKey ? "bg-green-100 text-green-700 border-green-200" : ""}
                        onClick={() => setChromaKey(!chromaKey)}
                    >
                        <Maximize size={16} className="mr-2" />
                        {t('host.chromaKey')}
                    </Button>
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setBgSettingsOpen(true)}
                    >
                        <Settings size={20} className="text-slate-500" />
                    </Button>
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleDisband}
                        className="text-slate-900 font-bold"
                    >
                        <LogOut size={16} className="mr-2" />
                        {t('host.disband')}
                    </Button>
                </div>
            </header>


            <div className="flex-1 flex overflow-hidden">
                {/* Left Sidebar - Question List */}
                <div className="relative">
                    {/* Sidebar Toggle Button */}
                    <button
                        onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                        className="absolute top-2 -right-6 z-20 bg-white border border-slate-200 rounded-r-lg shadow-sm p-1 hover:bg-slate-50 transition-colors"
                        title={sidebarCollapsed ? t('host.expandSidebar') : t('host.collapseSidebar')}
                    >
                        {sidebarCollapsed ? <ChevronRight size={14} className="text-slate-700" /> : <ChevronLeft size={14} className="text-slate-700" />}
                    </button>
                </div>
                <div ref={sidebarRef} className={`${sidebarCollapsed ? 'overflow-hidden' : ''} ${chromaKey ? 'bg-[#00FF00] border-0' : 'bg-white border-r border-slate-200'} flex flex-col shrink-0 transition-all`} style={{ width: sidebarCollapsed ? 0 : sidebarWidth, ...getBgStyle('sidebar') }}>
                    <div className="p-4 space-y-3">
                        <Button
                            className="w-full bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-100 shadow-none font-bold"
                            onClick={() => { setEditingQuestion(null); setModalOpen(true); }}
                        >
                            <Plus size={16} className="mr-2" /> {t('host.newQuestion')}
                        </Button>
                        {/* Import / Export */}
                        <div className="flex gap-2">
                            <input
                                ref={importInputRef}
                                type="file"
                                accept=".json"
                                className="hidden"
                                onChange={handleImport}
                            />
                            <Button
                                variant="outline"
                                size="sm"
                                className="flex-1 text-slate-700 font-bold text-xs"
                                onClick={() => importInputRef.current?.click()}
                            >
                                <Download size={14} className="mr-1" /> {t('host.import')}
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                className="flex-1 text-slate-700 font-bold text-xs"
                                onClick={exportQuestions}
                                disabled={questions.length === 0}
                            >
                                <Upload size={14} className="mr-1" /> {t('host.export')}
                            </Button>
                        </div>
                    </div>

                    {/* Question List */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-3">
                        {!mounted ? (
                            <div className="text-center text-slate-400 text-sm py-8">
                                {t('common.loading')}
                            </div>
                        ) : questions.length === 0 ? (
                            <div className="text-center text-slate-400 text-sm py-8">
                                {t('host.noQuestions')}
                            </div>
                        ) : (
                            questions.map((q, index) => (
                                <Card
                                    key={q.id}
                                    className={`p-3 cursor-pointer transition-all hover:shadow-md border-2 group relative ${selectedQuestionId === q.id && !adlibQuestion
                                        ? 'border-blue-400 bg-blue-50/30'
                                        : 'border-slate-100'
                                        }`}
                                    onClick={() => handleSelectQuestion(q.id)}
                                >
                                    <div className="flex justify-between items-start mb-2">
                                        <div className="flex items-center gap-1.5">
                                            <span className="bg-slate-200 text-slate-700 text-xs px-2 py-0.5 rounded-full font-bold">
                                                {t('host.q')}{index + 1}
                                            </span>
                                            <span className="text-slate-400">{getTypeIcon(q.type)}</span>
                                        </div>
                                        <span className="text-xs text-slate-500 font-medium">
                                            {q.timeLimit}{t('host.seconds')} · {q.points}{t('host.points')}
                                        </span>
                                    </div>
                                    <p className="text-sm font-medium text-slate-800 line-clamp-2">
                                        {q.title}
                                    </p>

                                    {/* Hover Actions */}
                                    <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                                        <button
                                            onClick={(e) => { e.stopPropagation(); handleEditQuestion(q); }}
                                            className="p-1 rounded bg-white shadow-sm border border-slate-200 text-slate-500 hover:text-blue-600 transition-colors"
                                            title={t('host.edit')}
                                        >
                                            <Pencil size={12} />
                                        </button>
                                        <button
                                            onClick={(e) => { e.stopPropagation(); handleDeleteQuestion(q.id); }}
                                            className="p-1 rounded bg-white shadow-sm border border-slate-200 text-slate-500 hover:text-red-600 transition-colors"
                                            title={t('host.delete')}
                                        >
                                            <Trash2 size={12} />
                                        </button>
                                    </div>
                                </Card>
                            ))
                        )}
                    </div>
                </div>
                {/* Sidebar Drag Handle */}
                {!sidebarCollapsed && (
                    <div
                        onPointerDown={(e) => {
                            e.preventDefault();
                            const startX = e.clientX;
                            const startW = sidebarWidth;
                            const onMove = (ev: PointerEvent) => {
                                const newW = Math.min(600, Math.max(200, startW + (ev.clientX - startX)));
                                if (sidebarRef.current) sidebarRef.current.style.width = `${newW}px`;
                            };
                            const onUp = (ev: PointerEvent) => {
                                const finalW = Math.min(600, Math.max(200, startW + (ev.clientX - startX)));
                                setSidebarWidth(finalW);
                                document.removeEventListener('pointermove', onMove);
                                document.removeEventListener('pointerup', onUp);
                            };
                            document.addEventListener('pointermove', onMove);
                            document.addEventListener('pointerup', onUp);
                        }}
                        className="w-1 hover:w-1.5 bg-transparent hover:bg-blue-400 cursor-col-resize transition-all shrink-0 self-stretch"
                    />
                )}

                {/* Center - Current Problem Preview & Controls */}
                <div className={`flex-1 flex flex-col min-w-0 ${chromaKey ? 'bg-[#00FF00]' : 'bg-slate-50/50'}`}>
                    <div className="flex-1 flex flex-col items-center justify-center p-8">
                        {/* Current Question Display / Revealed Grid / Ranking / Final Result */}
                        <div className={`w-full max-w-4xl overflow-hidden relative group ${quizPhase !== 'revealed' && quizPhase !== 'ranking' && quizPhase !== 'finalResult' ? 'aspect-video' : ''} ${chromaKey ? 'bg-[#00FF00] border-0 shadow-none' : 'bg-white rounded-3xl shadow-lg border-4 border-white'}`}>

                            {quizPhase === 'finalResult' ? (
                                /* --- FINAL RESULT VIEW --- */
                                <div className="w-full h-full overflow-auto p-8 bg-gradient-to-b from-amber-50 via-white to-purple-50">
                                    <div ref={finalResultRef} className="p-6">
                                        <div className="text-center mb-6">
                                            <div className="inline-flex items-center gap-2 bg-gradient-to-r from-amber-500 to-orange-500 text-white px-6 py-2 rounded-full font-black text-lg shadow-lg">
                                                <Trophy size={22} /> {t('host.finalResult')}
                                            </div>
                                        </div>

                                        {/* Top 3 Podium */}
                                        {buildRanking().length >= 3 && (
                                            <div className="flex items-end justify-center gap-4 mb-8">
                                                {[1, 0, 2].map(rank => {
                                                    const entry = buildRanking()[rank];
                                                    if (!entry) return null;
                                                    const heights = ['h-32', 'h-24', 'h-20'];
                                                    const medals = ['🥇', '🥈', '🥉'];
                                                    const bgColors = ['bg-gradient-to-t from-amber-200 to-amber-100', 'bg-gradient-to-t from-slate-200 to-slate-100', 'bg-gradient-to-t from-orange-200 to-orange-100'];
                                                    return (
                                                        <div key={entry.peerId} className="flex flex-col items-center">
                                                            <span className="text-3xl mb-1">{medals[rank]}</span>
                                                            <span className="font-bold text-slate-800 text-sm mb-1 truncate max-w-[100px]">{entry.name}</span>
                                                            <span className="font-black text-lg text-slate-900">{entry.score}pts</span>
                                                            <div className={`${bgColors[rank]} ${heights[rank]} w-24 rounded-t-xl border border-slate-200 mt-1`} />
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}

                                        {/* Full Ranking List */}
                                        <h3 className="text-lg font-bold text-slate-800 mb-3 flex items-center gap-2">
                                            <Award size={18} className="text-amber-500" />
                                            {t('host.individualRanking')}
                                        </h3>
                                        <div className="space-y-2 mb-6">
                                            {buildRanking().map((entry, idx) => {
                                                const teamObj = TEAMS.find(t => t.key === entry.team);
                                                const rankColor = idx === 0 ? 'text-amber-500' : idx === 1 ? 'text-slate-400' : idx === 2 ? 'text-orange-600' : 'text-slate-600';
                                                return (
                                                    <div key={entry.peerId} className="flex items-center gap-3 bg-white rounded-xl px-4 py-2 border border-slate-200 shadow-sm">
                                                        <span className={`text-xl font-black w-8 text-center ${rankColor}`}>{idx + 1}</span>
                                                        {teamObj && entry.team !== 'none' && (
                                                            <div className={`w-3 h-3 rounded-full ${teamObj.dot}`} />
                                                        )}
                                                        <span className="flex-1 font-bold text-slate-800">{entry.name}</span>
                                                        <span className="text-lg font-black text-slate-900">{entry.score}</span>
                                                        <span className="text-xs text-slate-400">pts</span>
                                                    </div>
                                                );
                                            })}
                                        </div>

                                        {/* Team Ranking */}
                                        {buildTeamRanking().length > 0 && (
                                            <>
                                                <h3 className="text-lg font-bold text-slate-800 mb-3 flex items-center gap-2">
                                                    <Users size={18} className="text-blue-500" />
                                                    {t('host.teamRanking')}
                                                </h3>
                                                <div className="space-y-2">
                                                    {buildTeamRanking().map((entry, idx) => {
                                                        const teamObj = TEAMS.find(t => t.key === entry.team);
                                                        return (
                                                            <div key={entry.team} className={`flex items-center gap-3 rounded-xl px-4 py-3 border shadow-sm ${teamObj?.color || 'bg-white border-slate-200'}`}>
                                                                <span className="text-xl font-black w-8 text-center text-slate-700">{idx + 1}</span>
                                                                <div className={`w-4 h-4 rounded-full ${teamObj?.dot || 'bg-slate-400'}`} />
                                                                <span className="flex-1 font-bold text-slate-800">{teamObj?.label || entry.team}</span>
                                                                <span className="text-xl font-black text-slate-900">{entry.score}</span>
                                                                <span className="text-xs text-slate-500">pts</span>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </>
                                        )}
                                    </div>

                                    {/* Download / Share buttons */}
                                    <div className="flex items-center justify-center gap-3 mt-6">
                                        <Button
                                            className="bg-blue-500 hover:bg-blue-600 text-white font-bold px-6 py-2 rounded-xl shadow-md"
                                            onClick={handleDownloadRanking}
                                        >
                                            <Download size={16} className="mr-2" /> {t('host.downloadImage')}
                                        </Button>
                                        <Button
                                            className="bg-slate-800 hover:bg-slate-900 text-white font-bold px-6 py-2 rounded-xl shadow-md"
                                            onClick={handleShareX}
                                        >
                                            <Share2 size={16} className="mr-2" /> {t('host.shareX')}
                                        </Button>
                                    </div>
                                </div>

                            ) : quizPhase === 'ranking' ? (
                                /* --- RANKING VIEW --- */
                                <div className="w-full h-full overflow-auto p-6 bg-gradient-to-b from-purple-50 to-white">
                                    {/* Individual Ranking */}
                                    <h3 className="text-lg font-bold text-slate-800 mb-3 flex items-center gap-2">
                                        <Trophy size={18} className="text-amber-500" />
                                        {t('host.individualRanking')}
                                    </h3>
                                    <div className="space-y-2 mb-6">
                                        {buildRanking().map((entry, idx) => {
                                            const teamObj = TEAMS.find(t => t.key === entry.team);
                                            const rankColor = idx === 0 ? 'text-amber-500' : idx === 1 ? 'text-slate-400' : idx === 2 ? 'text-orange-600' : 'text-slate-600';
                                            return (
                                                <div key={entry.peerId} className="flex items-center gap-3 bg-white rounded-xl px-4 py-2 border border-slate-200 shadow-sm">
                                                    <span className={`text-xl font-black w-8 text-center ${rankColor}`}>{idx + 1}</span>
                                                    {teamObj && entry.team !== 'none' && (
                                                        <div className={`w-3 h-3 rounded-full ${teamObj.dot}`} />
                                                    )}
                                                    <span className="flex-1 font-bold text-slate-800">{entry.name}</span>
                                                    <span className="text-lg font-black text-slate-900">{entry.score}</span>
                                                    <span className="text-xs text-slate-400">pts</span>
                                                </div>
                                            );
                                        })}
                                    </div>

                                    {/* Team Ranking */}
                                    {buildTeamRanking().length > 0 && (
                                        <>
                                            <h3 className="text-lg font-bold text-slate-800 mb-3 flex items-center gap-2">
                                                <Users size={18} className="text-blue-500" />
                                                {t('host.teamRanking')}
                                            </h3>
                                            <div className="space-y-2">
                                                {buildTeamRanking().map((entry, idx) => {
                                                    const teamObj = TEAMS.find(t => t.key === entry.team);
                                                    return (
                                                        <div key={entry.team} className={`flex items-center gap-3 rounded-xl px-4 py-3 border shadow-sm ${teamObj?.color || 'bg-white border-slate-200'}`}>
                                                            <span className="text-xl font-black w-8 text-center text-slate-700">{idx + 1}</span>
                                                            <div className={`w-4 h-4 rounded-full ${teamObj?.dot || 'bg-slate-400'}`} />
                                                            <span className="flex-1 font-bold text-slate-800">{teamObj?.label || entry.team}</span>
                                                            <span className="text-xl font-black text-slate-900">{entry.score}</span>
                                                            <span className="text-xs text-slate-500">pts</span>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </>
                                    )}
                                </div>

                            ) : quizPhase === 'revealed' ? (
                                /* --- REVEALED: All Answers Grid with Judge Buttons --- */
                                <div className="w-full h-full overflow-auto p-6 bg-gradient-to-b from-emerald-50 to-white">
                                    <div className={`grid gap-3 ${participants.length <= 2 ? 'grid-cols-2' : participants.length <= 4 ? 'grid-cols-2' : participants.length <= 9 ? 'grid-cols-3' : participants.length <= 12 ? 'grid-cols-4' : 'grid-cols-5'}`}>
                                        {participants.map((p) => {
                                            const answer = answers.get(p.id);
                                            const judged = judgements.get(p.id);
                                            const borderColor = judged === true ? 'border-red-400' : judged === false ? 'border-blue-400' : 'border-slate-200';
                                            const bgColor = judged === true ? 'bg-red-50' : judged === false ? 'bg-blue-50' : 'bg-white';
                                            return (
                                                <div key={p.id} className={`rounded-xl border-2 shadow-sm overflow-hidden flex flex-col ${borderColor} ${bgColor}`}>
                                                    <div className="bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 border-b border-slate-200 truncate flex items-center gap-1">
                                                        {getTeamDot(p.id)}
                                                        {p.name}
                                                        {judged !== undefined && (
                                                            <span className={`ml-auto text-xs font-bold ${judged ? 'text-red-500' : 'text-blue-500'}`}>
                                                                {judged ? '⭕' : '❌'}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div
                                                        className="flex-1 flex items-center justify-center p-2 min-h-[80px] relative"
                                                        style={allowGuestBg && guestBackgrounds[p.id] ? {
                                                            ...(guestBackgrounds[p.id].bgImage ? {
                                                                backgroundImage: `url(${guestBackgrounds[p.id].bgImage})`,
                                                                backgroundSize: `${guestBackgrounds[p.id].bgScale}%`,
                                                                backgroundPosition: `${guestBackgrounds[p.id].bgOffsetX}% ${guestBackgrounds[p.id].bgOffsetY}%`,
                                                                backgroundRepeat: 'no-repeat',
                                                            } : {
                                                                backgroundColor: guestBackgrounds[p.id].bgColor ? `rgba(${parseInt(guestBackgrounds[p.id].bgColor!.slice(1, 3), 16) || 255}, ${parseInt(guestBackgrounds[p.id].bgColor!.slice(3, 5), 16) || 255}, ${parseInt(guestBackgrounds[p.id].bgColor!.slice(5, 7), 16) || 255}, ${(guestBackgrounds[p.id].bgAlpha ?? 100) / 100})` : undefined
                                                            })
                                                        } : undefined}
                                                    >
                                                        {answer ? renderAnswerPreview(answer) : (
                                                            <span className="text-slate-300 text-xs italic">{t('host.noAnswer')}</span>
                                                        )}
                                                    </div>
                                                    {/* Judge Buttons */}
                                                    {answer && judged === undefined && (
                                                        <div className="flex border-t border-slate-200">
                                                            <button
                                                                onClick={() => handleJudge(p.id, true)}
                                                                className="flex-1 py-2 text-center font-bold text-sm bg-red-50 text-red-600 hover:bg-red-100 transition-colors flex items-center justify-center gap-1"
                                                            >
                                                                <CircleCheck size={14} /> {t('host.correct')}
                                                            </button>
                                                            <button
                                                                onClick={() => handleJudge(p.id, false)}
                                                                className="flex-1 py-2 text-center font-bold text-sm bg-blue-50 text-blue-600 hover:bg-blue-100 transition-colors border-l border-slate-200 flex items-center justify-center gap-1"
                                                            >
                                                                <CircleX size={14} /> {t('host.incorrect')}
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>

                            ) : selectedQuestion ? (
                                <>
                                    <div className="absolute top-4 left-6 bg-blue-500 text-white px-4 py-1 rounded-full font-bold shadow-md z-10">
                                        {adlibQuestion ? (
                                            <span className="flex items-center gap-1"><Zap size={14} /> {t('host.adlib')}</span>
                                        ) : (
                                            `${t('host.q')}${questions.findIndex(q => q.id === selectedQuestionId) + 1}`
                                        )}
                                    </div>
                                    <div className="absolute top-4 right-6 flex items-center gap-2 z-10">
                                        {quizPhase === 'answering' && (
                                            <span className="bg-amber-500 text-white px-3 py-1 rounded-full font-mono text-sm font-bold flex items-center animate-pulse">
                                                <Clock size={14} className="mr-1" /> {timeRemaining}{t('host.seconds')}
                                            </span>
                                        )}
                                        {quizPhase !== 'answering' && (
                                            <span className="bg-slate-100 text-slate-600 px-3 py-1 rounded-full font-mono text-sm font-bold flex items-center">
                                                <Clock size={14} className="mr-2" /> {selectedQuestion.timeLimit}{t('host.seconds')}
                                            </span>
                                        )}
                                    </div>

                                    <div className="w-full h-full flex flex-col items-center justify-center p-12 text-center bg-gradient-to-b from-blue-50 to-white">
                                        <h2 className="text-4xl font-bold text-slate-800 leading-tight">
                                            {selectedQuestion.title}
                                        </h2>
                                        {renderPreviewContent(selectedQuestion)}
                                    </div>
                                </>
                            ) : (
                                <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-b from-slate-50 to-white">
                                    <div className="text-slate-300 text-8xl font-black">?</div>
                                    <p className="text-slate-400 text-sm mt-4">{t('host.noQuestions')}</p>
                                </div>
                            )}
                        </div>

                        {/* Floating Controls */}
                        <div className="mt-8 space-y-4">
                            {/* Phase-specific buttons */}
                            {selectedQuestion && quizPhase === 'idle' && (
                                <Button
                                    className="bg-blue-500 hover:bg-blue-600 text-white shadow-lg shadow-blue-200 font-bold px-8 py-3 rounded-2xl"
                                    onClick={handleSendQuestion}
                                >
                                    <Send size={16} className="mr-2" /> {t('host.sendQuestion')}
                                </Button>
                            )}
                            {quizPhase === 'presenting' && (
                                <Button
                                    className="bg-amber-500 hover:bg-amber-600 text-white shadow-lg shadow-amber-200 font-bold px-8 py-3 rounded-2xl"
                                    onClick={handleStartTimer}
                                >
                                    <Play size={16} className="mr-2" /> {t('host.startTimer')}
                                </Button>
                            )}
                            {quizPhase === 'answering' && (
                                <Button
                                    className="bg-red-500 hover:bg-red-600 text-white shadow-lg shadow-red-200 font-bold px-8 py-3 rounded-2xl"
                                    onClick={handleCloseAnswers}
                                >
                                    <StopCircle size={16} className="mr-2" /> {t('host.closeAnswer')}
                                </Button>
                            )}
                            {quizPhase === 'closed' && (
                                <Button
                                    className="bg-emerald-500 hover:bg-emerald-600 text-white shadow-lg shadow-emerald-200 font-bold px-8 py-3 rounded-2xl"
                                    onClick={handleOpenAll}
                                >
                                    <Eye size={16} className="mr-2" /> {t('host.openAll')}
                                </Button>
                            )}
                            {quizPhase === 'revealed' && (
                                <Button
                                    className="bg-orange-500 hover:bg-orange-600 text-white shadow-lg shadow-orange-200 font-bold px-8 py-3 rounded-2xl"
                                    onClick={handleRevealJudges}
                                    disabled={judgements.size < participants.filter(p => answers.has(p.id)).length}
                                >
                                    <Award size={16} className="mr-2" /> {judgements.size < participants.filter(p => answers.has(p.id)).length ? t('host.revealJudgesWait') : t('host.revealJudges')}
                                </Button>
                            )}
                            {quizPhase === 'revealed' && (
                                <Button
                                    className="bg-purple-500 hover:bg-purple-600 text-white shadow-lg shadow-purple-200 font-bold px-8 py-3 rounded-2xl"
                                    onClick={handleShowRanking}
                                >
                                    <Trophy size={16} className="mr-2" /> {t('host.showRanking')}
                                </Button>
                            )}
                            {quizPhase === 'ranking' && (
                                <Button
                                    className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white shadow-lg shadow-amber-200 font-bold px-8 py-3 rounded-2xl"
                                    onClick={handleFinalResult}
                                >
                                    <Trophy size={16} className="mr-2" /> {t('host.finalResult')}
                                </Button>
                            )}

                            {/* Answer count */}
                            {(quizPhase === 'answering' || quizPhase === 'closed') && (
                                <div className="text-sm text-slate-500 font-bold text-center">
                                    {t('host.answeredCount')}: {answers.size}/{participants.length}
                                </div>
                            )}
                        </div>

                        {/* Ad-lib Input */}
                        <div className="mt-6 w-full max-w-xl">
                            <div className="flex items-center gap-2 bg-white rounded-xl shadow-md border border-slate-200 px-3 py-2">
                                <Zap size={16} className="text-amber-500 shrink-0" />
                                <Input
                                    className="border-0 shadow-none focus-visible:ring-0 text-sm text-slate-800 placeholder:text-slate-400"
                                    placeholder={t('host.adlibPlaceholder')}
                                    value={adlibText}
                                    onChange={(e) => setAdlibText(e.target.value)}
                                    onKeyDown={(e) => { if (e.key === 'Enter') handleAdlib(); }}
                                />
                                <Button
                                    size="sm"
                                    className="bg-amber-500 hover:bg-amber-600 text-white font-bold shrink-0"
                                    onClick={handleAdlib}
                                    disabled={!adlibText.trim()}
                                >
                                    <Zap size={14} className="mr-1" /> {t('host.adlib')}
                                </Button>
                            </div>
                        </div>
                    </div>

                    {/* Monitoring Drag Handle */}
                    {!monitoringCollapsed && (
                        <div
                            onPointerDown={(e) => {
                                e.preventDefault();
                                const startY = e.clientY;
                                const startH = monitoringHeight;
                                const onMove = (ev: PointerEvent) => {
                                    const newH = Math.min(400, Math.max(80, startH + (startY - ev.clientY)));
                                    if (monitoringRef.current) monitoringRef.current.style.height = `${newH}px`;
                                };
                                const onUp = (ev: PointerEvent) => {
                                    const finalH = Math.min(400, Math.max(80, startH + (startY - ev.clientY)));
                                    setMonitoringHeight(finalH);
                                    document.removeEventListener('pointermove', onMove);
                                    document.removeEventListener('pointerup', onUp);
                                };
                                document.addEventListener('pointermove', onMove);
                                document.addEventListener('pointerup', onUp);
                            }}
                            className="h-1 hover:h-1.5 bg-transparent hover:bg-blue-400 cursor-row-resize transition-all shrink-0"
                        />
                    )}
                    {/* Bottom Area - Monitoring */}
                    <div ref={monitoringRef} className={`${chromaKey ? 'bg-[#00FF00] border-0' : 'bg-white border-t border-slate-200'} flex flex-col shrink-0 transition-all`} style={{ height: monitoringCollapsed ? 40 : monitoringHeight, ...getBgStyle('monitoring') }}>
                        <div className={`px-6 py-2 ${chromaKey ? '' : 'border-b border-slate-100'} flex items-center justify-between`}>
                            <div className="flex items-center text-slate-500 font-medium text-sm">
                                <Users size={16} className="mr-2" />
                                <span>{t('host.participants')} ({participants.length})</span>
                            </div>
                            <div className="flex items-center gap-1 pr-48">
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setAllowGuestBg(!allowGuestBg)}
                                    className={`text-xs font-bold ${allowGuestBg ? 'text-emerald-600 bg-emerald-50 hover:bg-emerald-100 hover:text-emerald-700' : 'text-slate-400 bg-slate-50 hover:bg-slate-100'}`}
                                    title={t('host.allowGuestBg')}
                                >
                                    {allowGuestBg ? <ToggleRight size={16} className="mr-1" /> : <ToggleLeft size={16} className="mr-1" />}
                                    {t('host.allowGuestBg')}
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setMonitoring(!monitoring)}
                                    className="text-slate-400 hover:text-slate-600 ml-2"
                                >
                                    {monitoring ? <Eye size={16} /> : <EyeOff size={16} />}
                                </Button>
                                <button
                                    onClick={() => setMonitoringCollapsed(!monitoringCollapsed)}
                                    className="p-1 rounded hover:bg-slate-100 transition-colors"
                                    title={monitoringCollapsed ? t('host.expandMonitor') : t('host.collapseMonitor')}
                                >
                                    {monitoringCollapsed ? <ChevronUp size={14} className="text-slate-700" /> : <ChevronDown size={14} className="text-slate-700" />}
                                </button>
                            </div>
                        </div>

                        {!monitoringCollapsed && (
                            <div className="flex-1 overflow-x-auto p-4 flex gap-4 items-center">
                                {monitoring ? (
                                    participants.length > 0 ? (
                                        participants.map((p) => {
                                            const answer = answers.get(p.id);
                                            const teamKey = teamMap.get(p.id) || 'none';
                                            const teamObj = TEAMS.find(t => t.key === teamKey);
                                            return (
                                                <div key={p.id} className="flex flex-col items-center space-y-2 shrink-0">
                                                    <div
                                                        className="w-40 h-28 bg-slate-100 rounded-xl border-2 border-slate-200 flex items-center justify-center relative overflow-hidden cursor-pointer hover:border-slate-400 transition-colors"
                                                        onClick={() => handleCycleTeam(p.id)}
                                                        title={t('host.team')}
                                                    >
                                                        {answer ? (
                                                            renderAnswerPreview(answer)
                                                        ) : (
                                                            <div className="absolute inset-4 border border-dashed border-slate-300 rounded-lg flex items-center justify-center">
                                                                <span className="text-slate-300 text-xs">{t('host.waiting')}</span>
                                                            </div>
                                                        )}
                                                        {/* Team indicator overlay */}
                                                        {teamKey !== 'none' && teamObj && (
                                                            <div className={`absolute top-1 right-1 w-5 h-5 rounded-full ${teamObj.dot} ring-2 ring-white shadow-sm`} />
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-1">
                                                        {getTeamDot(p.id)}
                                                        <span className="text-xs font-semibold text-slate-600 truncate max-w-[60px]">{p.name}</span>
                                                        <span className="text-xs text-slate-400 ml-1">{scores.get(p.id) || 0}pt</span>
                                                        <button
                                                            className="p-1 hover:bg-slate-200 rounded text-slate-400 hover:text-pink-500 transition-colors ml-1 border border-slate-200 bg-white"
                                                            onClick={() => setGuestBgModal({ isOpen: true, targetId: p.id, targetName: p.name })}
                                                            title={t('host.guestBg')}
                                                        >
                                                            <ImageIcon size={10} />
                                                        </button>
                                                    </div>
                                                </div>
                                            );
                                        })
                                    ) : (
                                        <div className="text-slate-400 text-sm ml-4">{t('host.waiting')}</div>
                                    )
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center text-slate-400 italic">
                                        {t('host.monitoring')} hidden
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Question Modal */}
            <QuestionModal
                isOpen={modalOpen}
                onClose={() => { setModalOpen(false); setEditingQuestion(null); }}
                onSave={handleSaveQuestion}
                editingQuestion={editingQuestion}
            />

            {/* Background Settings Modal */}
            <BackgroundSettings
                isOpen={bgSettingsOpen}
                onClose={() => setBgSettingsOpen(false)}
                settings={hostBackgrounds}
                onUpdate={(area, data) => setHostBackgrounds(prev => ({ ...prev, [area]: data }))}
            />

            {/* Guest Background Modal */}
            <GuestBackgroundSettings
                isOpen={guestBgModal.isOpen}
                onClose={() => setGuestBgModal(prev => ({ ...prev, isOpen: false }))}
                targetName={guestBgModal.targetName}
                initialData={guestBackgrounds[guestBgModal.targetId]}
                onApply={(data: GuestBgData) => {
                    setGuestBackgrounds(prev => ({ ...prev, [guestBgModal.targetId]: data }));
                    sendToGuest(guestBgModal.targetId, {
                        type: 'SET_GUEST_BG',
                        payload: data
                    });
                }}
            />
        </div>
    );
}
