"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
    Maximize,
    Send,
    Trash2,
    Undo,
    PenTool,
    Eraser,
    Type,
    Check,
    LayoutGrid,
    Clock,
    LogOut,
    Lock,
    Trophy,
    Award,
    Share2,
    ChevronDown,
    ChevronUp,
    Eye,
    Image as ImageIcon,
    AlertCircle,
    Settings
} from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { usePeer } from "@/lib/peer/PeerContext";
import type { DrawingCanvasHandle } from "@/components/guest/DrawingCanvas";
import { MyBackgroundSettings, type GuestAreaBgData } from "@/components/guest/MyBackgroundSettings";

// Dynamic import to avoid SSR issues with Canvas
const DrawingCanvas = dynamic(() => import("@/components/guest/DrawingCanvas"), { ssr: false });

type AnswerMode = 'draw' | 'text' | 'choice';

interface SyncedQuestion {
    title: string;
    type: string;
    content: string;
    timeLimit: number;
    points: number;
    flipBgImage?: string;
    imageScale?: number;
}

interface RankingEntry {
    peerId: string;
    name: string;
    team: string;
    score: number;
}

const PEN_COLORS = [
    { color: '#1e293b', name: 'Black' },
    { color: '#ef4444', name: 'Red' },
    { color: '#3b82f6', name: 'Blue' },
    { color: '#22c55e', name: 'Green' },
    { color: '#f97316', name: 'Orange' },
];

const PEN_WIDTHS = [
    { width: 2, key: 'thin' as const },
    { width: 4, key: 'medium' as const },
    { width: 8, key: 'thick' as const },
];

const TEAMS = [
    { key: 'none', label: '-', color: '', dot: 'bg-slate-400' },
    { key: 'red', label: 'Red', color: 'bg-red-100 text-red-700 border-red-200', dot: 'bg-red-500' },
    { key: 'blue', label: 'Blue', color: 'bg-blue-100 text-blue-700 border-blue-200', dot: 'bg-blue-500' },
    { key: 'green', label: 'Green', color: 'bg-emerald-100 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' },
    { key: 'yellow', label: 'Yellow', color: 'bg-amber-100 text-amber-700 border-amber-200', dot: 'bg-amber-500' },
];

export default function GuestPage() {
    const router = useRouter();
    const { t } = useLanguage();
    const { myId, sendToHost, disconnectPeer, onQuestionReceivedRef, onTimerStartedRef, onAnswersClosedRef, onOpenAllRef, onJudgeReceivedRef, onRankingReceivedRef, onTeamsUpdatedRef, onWelcomeReceivedRef, onRevealJudgesRef, onFinalResultRef, onGuestBgRef } = usePeer();
    const [chromaKey, setChromaKey] = useState(false);

    // Read guest name from sessionStorage
    const guestDisplayName = typeof window !== 'undefined' ? sessionStorage.getItem('qb_guestName') || '' : '';

    // Room name received from host via WELCOME
    const [roomName, setRoomName] = useState('');

    // Answer mode state
    const [answerMode, setAnswerMode] = useState<AnswerMode>('draw');

    // Drawing state
    const canvasRef = useRef<DrawingCanvasHandle>(null);
    const [penColor, setPenColor] = useState('#1e293b');
    const [penWidth, setPenWidth] = useState(4);
    const [drawTool, setDrawTool] = useState<'pen' | 'eraser'>('pen');
    const [showPalette, setShowPalette] = useState(false);
    const [showWidthPicker, setShowWidthPicker] = useState(false);

    // Text state
    const [textAnswer, setTextAnswer] = useState('');

    // Choice state
    const [selectedChoice, setSelectedChoice] = useState<string | null>(null);

    // Submit state
    const [hasSubmitted, setHasSubmitted] = useState(false);
    const [submittedOnce, setSubmittedOnce] = useState(false);

    // Question sync state
    const [currentQuestion, setCurrentQuestion] = useState<SyncedQuestion | null>(null);

    // Timer state
    const [timeRemaining, setTimeRemaining] = useState(0);
    const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

    // Lock state — starts LOCKED to prevent flying answers; unlocked by START_TIMER
    const [locked, setLocked] = useState(true);

    // Phase 6: judgement, ranking, team
    const [judgement, setJudgement] = useState<{ correct: boolean; points: number } | null>(null);
    const [rankingData, setRankingData] = useState<RankingEntry[] | null>(null);
    const [myTeam, setMyTeam] = useState<string>('none');
    const [myTotalScore, setMyTotalScore] = useState(0);
    const [showRanking, setShowRanking] = useState(false);
    const [finalResultData, setFinalResultData] = useState<RankingEntry[] | null>(null);
    const [allAnswers, setAllAnswers] = useState<{ peerId: string; name: string; answerType: string; data: string }[] | null>(null);
    const [revealedJudges, setRevealedJudges] = useState<Map<string, boolean>>(new Map());
    const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
    const [guestBg, setGuestBg] = useState<{ bgImage?: string | null; bgColor?: string; bgAlpha?: number; bgScale?: number; bgOffsetX?: number; bgOffsetY?: number } | null>(null);

    // My Background Settings state
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [mySettings, setMySettings] = useState<Record<'main' | 'flip', GuestAreaBgData>>({
        main: { bgColor: '#ffffff', bgAlpha: 100, bgScale: 100, bgOffsetX: 50, bgOffsetY: 50 },
        flip: { bgColor: '#ffffff', bgAlpha: 100, bgScale: 100, bgOffsetX: 50, bgOffsetY: 50 }
    });

    // Team badge helper
    const teamObj = TEAMS.find(t => t.key === myTeam);

    // --- Wire up PeerContext callbacks ---

    // WELCOME: receive room name from host
    useEffect(() => {
        onWelcomeReceivedRef.current = (payload: { hostName: string; roomName: string }) => {
            setRoomName(payload.roomName);
        };
        return () => { onWelcomeReceivedRef.current = null; };
    }, [onWelcomeReceivedRef]);

    useEffect(() => {
        onQuestionReceivedRef.current = (payload: { title: string; type: string; content: string; timeLimit: number; points: number; flipBgImage?: string }) => {
            setCurrentQuestion(payload as SyncedQuestion);
            // Reset answer state for new question
            setTextAnswer('');
            setSelectedChoice(null);
            setHasSubmitted(false);
            setSubmittedOnce(false);
            setLocked(true); // Re-lock until START_TIMER
            setTimeRemaining(0);
            setJudgement(null);
            setRankingData(null);
            setAllAnswers(null);
            setRevealedJudges(new Map());
            if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
            // Clear canvas (delayed to ensure component is mounted)
            setTimeout(() => canvasRef.current?.clear(), 100);
        };
        return () => { onQuestionReceivedRef.current = null; };
    }, [onQuestionReceivedRef]);

    useEffect(() => {
        onTimerStartedRef.current = (payload: { timeLimit: number }) => {
            const limit = payload.timeLimit;
            setTimeRemaining(limit);
            setLocked(false); // UNLOCK answers
            setHasSubmitted(false);

            if (timerRef.current) clearInterval(timerRef.current);
            timerRef.current = setInterval(() => {
                setTimeRemaining(prev => {
                    if (prev <= 1) {
                        if (timerRef.current) clearInterval(timerRef.current);
                        timerRef.current = null;
                        return 0;
                    }
                    return prev - 1;
                });
            }, 1000);
        };
        return () => { onTimerStartedRef.current = null; };
    }, [onTimerStartedRef]);

    useEffect(() => {
        onAnswersClosedRef.current = () => {
            setLocked(true);
            setTimeRemaining(0);
            if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
        };
        return () => { onAnswersClosedRef.current = null; };
    }, [onAnswersClosedRef]);

    useEffect(() => {
        onOpenAllRef.current = (payload) => {
            setAllAnswers(payload.answers);
        };
        return () => { onOpenAllRef.current = null; };
    }, [onOpenAllRef]);

    useEffect(() => {
        onGuestBgRef.current = (data) => {
            setGuestBg(data);
        };
        return () => { onGuestBgRef.current = null; };
    }, [onGuestBgRef]);

    // Phase 6 callbacks
    useEffect(() => {
        onJudgeReceivedRef.current = (payload: { correct: boolean; points: number }) => {
            setJudgement(payload);
        };
        return () => { onJudgeReceivedRef.current = null; };
    }, [onJudgeReceivedRef]);

    useEffect(() => {
        onRankingReceivedRef.current = (payload: { ranking: RankingEntry[] }) => {
            setRankingData(payload.ranking);
            setShowRanking(true);
        };
        return () => { onRankingReceivedRef.current = null; };
    }, [onRankingReceivedRef]);

    // Phase 7.2: Batch reveal judges
    useEffect(() => {
        onRevealJudgesRef.current = (payload: { results: { peerId: string; correct: boolean; points: number }[] }) => {
            const myResult = payload.results.find(r => r.peerId === myId);
            if (myResult) {
                setJudgement({ correct: myResult.correct, points: myResult.points });
                setMyTotalScore(prev => prev + (myResult.correct ? myResult.points : 0));
            }
            // Update revealedJudges map for grid display
            const judgeMap = new Map<string, boolean>();
            payload.results.forEach(r => judgeMap.set(r.peerId, r.correct));
            setRevealedJudges(judgeMap);
        };
        return () => { onRevealJudgesRef.current = null; };
    }, [onRevealJudgesRef, myId]);

    // Phase 7.2: Final result
    useEffect(() => {
        onFinalResultRef.current = (payload: { ranking: RankingEntry[] }) => {
            setFinalResultData(payload.ranking);
        };
        return () => { onFinalResultRef.current = null; };
    }, [onFinalResultRef]);

    useEffect(() => {
        onTeamsUpdatedRef.current = (payload: { teams: { peerId: string; team: string }[] }) => {
            const myEntry = payload.teams.find(e => e.peerId === myId);
            if (myEntry) setMyTeam(myEntry.team);
        };
        return () => { onTeamsUpdatedRef.current = null; };
    }, [onTeamsUpdatedRef, myId]);

    // Cleanup timer on unmount
    useEffect(() => {
        return () => { if (timerRef.current) clearInterval(timerRef.current); };
    }, []);

    const handleLeave = () => {
        if (confirm(t('guest.leave') + '?')) {
            disconnectPeer();
            router.push('/');
        }
    };

    const handleSubmit = useCallback(() => {
        if (locked) return;

        let data = '';
        if (answerMode === 'draw') {
            const dataUrl = canvasRef.current?.toDataURL();
            if (!dataUrl) return;
            data = dataUrl;
        } else if (answerMode === 'text') {
            if (!textAnswer.trim()) return;
            data = textAnswer.trim();
        } else if (answerMode === 'choice') {
            if (!selectedChoice) return;
            data = selectedChoice;
        }

        sendToHost({
            type: 'SUBMIT_ANSWER',
            payload: {
                answerType: answerMode,
                data,
            }
        });
        setHasSubmitted(true);
        setSubmittedOnce(true);

        // Allow resubmission after delay
        setTimeout(() => setHasSubmitted(false), 1500);
    }, [answerMode, sendToHost, textAnswer, selectedChoice, locked]);

    const getSubmitButtonText = () => {
        if (locked) return t('guest.locked');
        if (hasSubmitted) return t('guest.submitted');
        if (submittedOnce) return t('guest.resubmit');
        return t('guest.submitAnswer');
    };

    // Render question content (matching host's renderPreviewContent)
    const renderQuestionContent = (question: SyncedQuestion) => {
        switch (question.type) {
            case 'text':
                return question.content ? (
                    <p className="text-base text-slate-600 mt-2">{question.content}</p>
                ) : null;
            case 'choices': {
                let parsed: string[] = [];
                try { parsed = JSON.parse(question.content); } catch { /* empty */ }
                return parsed.length > 0 ? (
                    <div className="grid grid-cols-2 gap-2 mt-3 w-full">
                        {parsed.map((choice, i) => (
                            <div
                                key={i}
                                className="bg-slate-50 rounded-xl px-3 py-2 text-left font-semibold text-slate-800 border border-slate-200 text-sm"
                            >
                                <span className="text-blue-500 font-bold mr-1">{String.fromCharCode(65 + i)}.</span>
                                {choice}
                            </div>
                        ))}
                    </div>
                ) : null;
            }
            case 'image':
                return question.content ? (
                    <div className="relative group mx-auto cursor-pointer" onClick={() => setLightboxSrc(question.content)}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                            src={question.content}
                            alt="Question"
                            className="rounded-xl object-contain mt-3 mx-auto"
                            style={{ maxHeight: `${question.imageScale || 100}%` }}
                        />
                        <div className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity rounded-xl mt-3">
                            <span className="text-white text-xs font-bold drop-shadow-md bg-black/50 px-3 py-1 rounded-full">{t('guest.tapToEnlarge')}</span>
                        </div>
                    </div>
                ) : null;
            default:
                return null;
        }
    };

    // Get choice labels from question content or fallback
    const getChoiceLabels = (): string[] => {
        if (currentQuestion?.type === 'choices' && currentQuestion.content) {
            try {
                const parsed = JSON.parse(currentQuestion.content);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            } catch { /* empty */ }
        }
        return ['A', 'B', 'C', 'D'];
    };

    // Team color badge renderer
    const renderTeamBadge = () => {
        if (myTeam === 'none' || !teamObj) return null;
        return (
            <span className={`px-2 py-0.5 rounded-full text-xs font-bold border inline-flex items-center gap-1 ${teamObj.color}`}>
                <span className={`w-2.5 h-2.5 rounded-full ${teamObj.dot} inline-block`} />
                {teamObj.label}
            </span>
        );
    };

    // Render answer preview for guest grid (matches host renderAnswerPreview)
    const renderGuestAnswerPreview = (answer: { answerType: string; data: string }) => {
        switch (answer.answerType) {
            case 'draw':
                return (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={answer.data} alt="Drawing" className="w-full h-full object-contain" />
                );
            case 'text':
                return (
                    <p className="text-xs text-slate-700 p-1 break-words overflow-hidden">{answer.data}</p>
                );
            case 'choice':
                return (
                    <span className="text-xl font-black text-pink-500">{answer.data}</span>
                );
            default:
                return null;
        }
    };

    const getMainBgStyle = () => {
        if (chromaKey) return { backgroundColor: '#00FF00' };

        const main = mySettings.main;
        if (main.bgImage) {
            return {
                backgroundImage: `url(${main.bgImage})`,
                backgroundSize: `${main.bgScale}%`,
                backgroundPosition: `${main.bgOffsetX}% ${main.bgOffsetY}%`,
                backgroundRepeat: 'no-repeat',
            };
        }

        // Convert hex to rgba
        const r = parseInt(main.bgColor.slice(1, 3), 16) || 255;
        const g = parseInt(main.bgColor.slice(3, 5), 16) || 255;
        const b = parseInt(main.bgColor.slice(5, 7), 16) || 255;
        return { backgroundColor: `rgba(${r}, ${g}, ${b}, ${main.bgAlpha / 100})` };
    };

    const getFlipBgStyle = () => {
        const flip = mySettings.flip;
        if (flip.bgImage) {
            return {
                backgroundImage: `url(${flip.bgImage})`,
                backgroundSize: `${flip.bgScale}%`,
                backgroundPosition: `${flip.bgOffsetX}% ${flip.bgOffsetY}%`,
                backgroundRepeat: 'no-repeat',
            };
        }

        const r = parseInt(flip.bgColor.slice(1, 3), 16) || 255;
        const g = parseInt(flip.bgColor.slice(3, 5), 16) || 255;
        const b = parseInt(flip.bgColor.slice(5, 7), 16) || 255;
        return { backgroundColor: `rgba(${r}, ${g}, ${b}, ${flip.bgAlpha / 100})` };
    };

    return (
        <div
            className="min-h-screen flex flex-col font-sans relative"
            style={{
                ...getMainBgStyle(),
                transition: 'background-color 0.3s ease'
            }}
        >

            {/* Header — always visible */}
            <header className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between shadow-sm z-10 sticky top-0">
                <div className="flex items-center space-x-2">
                    <div className="w-8 h-8 rounded-full bg-pink-100 flex items-center justify-center text-pink-600 font-bold text-xs ring-2 ring-white shadow-sm">
                        {(guestDisplayName || 'P1').charAt(0).toUpperCase()}
                    </div>
                    <div className="flex flex-col">
                        <span className="font-bold text-slate-700 text-sm">{guestDisplayName || 'Guest'}</span>
                        {roomName && (
                            <span className="text-xs text-slate-400">{t('guest.roomLabel')}: {roomName}</span>
                        )}
                    </div>
                    {/* Team badge */}
                    {renderTeamBadge()}
                    {/* Timer badge */}
                    {timeRemaining > 0 && (
                        <span className="bg-amber-500 text-white px-2 py-0.5 rounded-full text-xs font-bold flex items-center gap-1 animate-pulse">
                            <Clock size={12} /> {timeRemaining}{t('host.seconds')}
                        </span>
                    )}
                    {locked && (
                        <span className="bg-red-100 text-red-700 px-2 py-0.5 rounded-full text-xs font-bold flex items-center gap-1">
                            <Lock size={12} /> {t('guest.locked')}
                        </span>
                    )}
                </div>
                <div className="flex items-center space-x-2">
                    <LanguageSwitcher />
                    <Button
                        variant="ghost"
                        size="sm"
                        className="text-slate-900 font-bold"
                        onClick={handleLeave}
                    >
                        <LogOut size={16} className="mr-2" />
                        {t('guest.leave')}
                    </Button>
                    <Button
                        variant="ghost"
                        size="sm"
                        className="text-slate-400 hover:text-slate-600"
                        onClick={() => setIsSettingsOpen(true)}
                    >
                        <Settings size={18} />
                    </Button>
                    <Button
                        variant="ghost"
                        size="sm"
                        className={chromaKey ? "bg-green-100 text-green-700" : "text-slate-400"}
                        onClick={() => setChromaKey(!chromaKey)}
                    >
                        <Maximize size={18} />
                    </Button>
                </div>
            </header>

            <main className="flex-1 flex flex-col max-w-2xl mx-auto w-full p-4 space-y-4">

                {/* Question Display Area / Ranking */}
                <div
                    className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 flex-1 flex flex-col min-h-[400px]"
                    style={getFlipBgStyle()}
                >
                    {finalResultData ? (
                        /* FINAL RESULT VIEW */
                        <>
                            <div className="inline-flex items-center gap-2 bg-gradient-to-r from-amber-500 to-orange-500 text-white px-5 py-2 rounded-full font-black text-base shadow-lg">
                                <Trophy size={18} /> {t('guest.finalResult')}
                            </div>

                            {/* Top 3 Podium */}
                            {finalResultData.length >= 3 && (
                                <div className="flex items-end justify-center gap-3 mb-4">
                                    {[1, 0, 2].map(rank => {
                                        const entry = finalResultData[rank];
                                        if (!entry) return null;
                                        const heights = ['h-24', 'h-20', 'h-16'];
                                        const medals = ['🥇', '🥈', '🥉'];
                                        const bgColors = ['bg-gradient-to-t from-amber-200 to-amber-100', 'bg-gradient-to-t from-slate-200 to-slate-100', 'bg-gradient-to-t from-orange-200 to-orange-100'];
                                        const isMe = entry.peerId === myId;
                                        return (
                                            <div key={entry.peerId} className={`flex flex-col items-center ${isMe ? 'scale-110' : ''}`}>
                                                <span className="text-2xl mb-1">{medals[rank]}</span>
                                                <span className={`font-bold text-sm mb-1 truncate max-w-[80px] ${isMe ? 'text-pink-600' : 'text-slate-800'}`}>{entry.name}</span>
                                                <span className="font-black text-base text-slate-900">{entry.score}pts</span>
                                                <div className={`${bgColors[rank]} ${heights[rank]} w-20 rounded-t-xl border border-slate-200 mt-1`} />
                                            </div>
                                        );
                                    })}
                                </div>
                            )}

                            {/* Full List */}
                            <div className="space-y-2 text-left">
                                {finalResultData.map((entry, idx) => {
                                    const rankColor = idx === 0 ? 'text-amber-500' : idx === 1 ? 'text-slate-400' : idx === 2 ? 'text-orange-600' : 'text-slate-600';
                                    const isMe = entry.peerId === myId;
                                    return (
                                        <div key={entry.peerId} className={`flex items-center gap-3 rounded-xl px-4 py-2 border ${isMe ? 'bg-pink-50 border-pink-200 ring-2 ring-pink-300' : 'bg-slate-50 border-slate-200'}`}>
                                            <span className={`text-lg font-black w-6 text-center ${rankColor}`}>{idx + 1}</span>
                                            <span className={`flex-1 font-bold text-sm ${isMe ? 'text-pink-700' : 'text-slate-800'}`}>{entry.name}</span>
                                            <span className="text-base font-black text-slate-900">{entry.score}</span>
                                            <span className="text-xs text-slate-400">pts</span>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Share button */}
                            <button
                                className="mt-4 inline-flex items-center gap-2 bg-slate-800 hover:bg-slate-900 text-white px-5 py-2 rounded-xl font-bold text-sm transition-colors"
                                onClick={() => {
                                    const top3 = finalResultData.slice(0, 3).map((e, i) => `${i + 1}. ${e.name}: ${e.score}pts`).join('\n');
                                    const text = `Q-Board \u30af\u30a4\u30ba\u7d50\u679c\ud83c\udfc6\n${top3}\n#QBoard`;
                                    window.open(`https://x.com/intent/tweet?text=${encodeURIComponent(text)}`, '_blank');
                                }}
                            >
                                <Share2 size={14} /> {t('host.shareX')}
                            </button>
                        </>
                    ) : rankingData ? (
                        /* COLLAPSIBLE RANKING VIEW */
                        <>
                            <button
                                onClick={() => setShowRanking(!showRanking)}
                                className="w-full inline-flex items-center justify-center gap-2 bg-purple-100 text-purple-700 text-xs font-bold px-3 py-2 rounded-full hover:bg-purple-200 transition-colors"
                            >
                                <Trophy size={12} />
                                {showRanking ? t('guest.hideRanking') : t('guest.showRanking')}
                                {showRanking ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                            </button>
                            {showRanking && (
                                <div className="space-y-2 text-left animate-in slide-in-from-top-2">
                                    {rankingData.map((entry, idx) => {
                                        const rankColor = idx === 0 ? 'text-amber-500' : idx === 1 ? 'text-slate-400' : idx === 2 ? 'text-orange-600' : 'text-slate-600';
                                        const isMe = entry.peerId === myId;
                                        return (
                                            <div key={entry.peerId} className={`flex items-center gap-3 rounded-xl px-4 py-2 border ${isMe ? 'bg-pink-50 border-pink-200' : 'bg-slate-50 border-slate-200'}`}>
                                                <span className={`text-lg font-black w-6 text-center ${rankColor}`}>{idx + 1}</span>
                                                <span className={`flex-1 font-bold text-sm ${isMe ? 'text-pink-700' : 'text-slate-800'}`}>{entry.name}</span>
                                                <span className="text-base font-black text-slate-900">{entry.score}</span>
                                                <span className="text-xs text-slate-400">pts</span>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </>
                    ) : currentQuestion ? (
                        <>
                            <div className="inline-block bg-blue-100 text-blue-700 text-xs font-bold px-3 py-1 rounded-full mb-2">
                                {t('guest.questionReceived')}
                            </div>
                            {renderTeamBadge() && (
                                <span className="ml-2">{renderTeamBadge()}</span>
                            )}
                            <h2 className="text-xl font-bold text-slate-800">
                                {currentQuestion.title}
                            </h2>
                            {renderQuestionContent(currentQuestion)}
                        </>
                    ) : (
                        <>
                            <div className="inline-block bg-slate-100 text-slate-500 text-xs font-bold px-3 py-1 rounded-full mb-2">
                                {t('host.waiting')}
                            </div>
                            <h2 className="text-lg text-slate-400">
                                {t('host.waiting')}...
                            </h2>
                        </>
                    )}

                    {/* Judgement + Score display */}
                    {judgement && (
                        <div className={`mt-3 p-3 rounded-xl border-2 text-center ${judgement.correct ? 'bg-red-50 border-red-300' : 'bg-blue-50 border-blue-300'}`}>
                            <span className="text-2xl font-black">{judgement.correct ? '⭕' : '❌'}</span>
                            <span className={`ml-2 text-lg font-bold ${judgement.correct ? 'text-red-600' : 'text-blue-600'}`}>
                                {judgement.correct ? t('guest.correct') : t('guest.incorrect')}
                                {judgement.correct && ` +${judgement.points}pts`}
                            </span>
                            <p className="text-sm text-slate-500 mt-1 font-bold">
                                {t('guest.totalScore')}: {myTotalScore}pts
                            </p>
                        </div>
                    )}
                </div>

                {/* All Answers Grid — shown after OPEN_ALL */}
                {allAnswers && (
                    <div className="bg-white rounded-3xl p-4 shadow-sm border border-slate-100">
                        <div className="text-xs font-bold text-emerald-700 bg-emerald-100 px-3 py-1 rounded-full inline-flex items-center gap-1 mb-3">
                            <Eye size={12} /> {t('guest.allAnswers')}
                        </div>
                        <div className={`grid gap-2 ${allAnswers.length <= 2 ? 'grid-cols-2' : allAnswers.length <= 4 ? 'grid-cols-2' : allAnswers.length <= 9 ? 'grid-cols-3' : 'grid-cols-4'}`}>
                            {allAnswers.map(entry => {
                                const judged = revealedJudges.get(entry.peerId);
                                const borderColor = judged === true ? 'border-red-400' : judged === false ? 'border-blue-400' : 'border-slate-200';
                                const bgColor = judged === true ? 'bg-red-50' : judged === false ? 'bg-blue-50' : 'bg-white';
                                const isMe = entry.peerId === myId;
                                return (
                                    <div key={entry.peerId} className={`rounded-xl border-2 shadow-sm overflow-hidden flex flex-col ${borderColor} ${bgColor} ${isMe ? 'ring-2 ring-pink-300' : ''}`}>
                                        <div className="bg-slate-100 px-2 py-1 text-xs font-bold text-slate-700 border-b border-slate-200 truncate flex items-center gap-1">
                                            <span className={`flex-1 truncate ${isMe ? 'text-pink-700' : 'text-slate-700'}`}>{entry.name}</span>
                                            {judged !== undefined && (
                                                <span className={`text-xs font-bold ${judged ? 'text-red-500' : 'text-blue-500'}`}>
                                                    {judged ? '⭕' : '❌'}
                                                </span>
                                            )}
                                        </div>
                                        <div className="flex-1 flex items-center justify-center p-2 min-h-[60px]">
                                            {entry.answerType ? renderGuestAnswerPreview(entry) : (
                                                <span className="text-slate-300 text-xs italic">{t('host.noAnswer')}</span>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* Answer Mode Tabs — always visible */}
                <div className="flex bg-white rounded-2xl shadow-sm border border-slate-100 p-1 gap-1">
                    <button
                        onClick={() => setAnswerMode('draw')}
                        className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold transition-all ${answerMode === 'draw'
                            ? 'bg-pink-500 text-white shadow-md'
                            : 'text-slate-600 hover:bg-slate-50'
                            }`}
                    >
                        <PenTool size={16} /> {t('guest.drawMode')}
                    </button>
                    <button
                        onClick={() => setAnswerMode('text')}
                        className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold transition-all ${answerMode === 'text'
                            ? 'bg-pink-500 text-white shadow-md'
                            : 'text-slate-600 hover:bg-slate-50'
                            }`}
                    >
                        <Type size={16} /> {t('guest.textMode')}
                    </button>
                    <button
                        onClick={() => setAnswerMode('choice')}
                        className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold transition-all ${answerMode === 'choice'
                            ? 'bg-pink-500 text-white shadow-md'
                            : 'text-slate-600 hover:bg-slate-50'
                            }`}
                    >
                        <LayoutGrid size={16} /> {t('guest.choiceMode')}
                    </button>
                </div>

                {/* Answer Area */}
                <div
                    className={`flex-1 flex flex-col bg-white rounded-3xl shadow-lg overflow-hidden border-2 relative ${judgement !== null
                        ? (judgement.correct ? 'border-red-300 bg-red-50' : 'border-blue-300 bg-blue-50')
                        : locked ? 'border-red-200 opacity-75' : 'border-pink-100'
                        }`}
                    style={currentQuestion?.flipBgImage ? {
                        backgroundImage: `url(${currentQuestion.flipBgImage})`,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                    } : undefined}
                >

                    {/* Judgement Overlay */}
                    {judgement !== null && (
                        <div className={`absolute inset-0 z-40 flex items-center justify-center ${judgement.correct ? 'bg-red-50/80' : 'bg-blue-50/80'} backdrop-blur-sm`}>
                            <div className="text-center animate-bounce">
                                <div className={`text-8xl font-black mb-2 ${judgement.correct ? 'text-red-500' : 'text-blue-500'}`}>
                                    {judgement.correct ? '⭕' : '❌'}
                                </div>
                                <p className={`text-2xl font-black ${judgement.correct ? 'text-red-600' : 'text-blue-600'}`}>
                                    {judgement.correct ? t('guest.correct') : t('guest.incorrect')}
                                </p>
                                {judgement.correct && judgement.points > 0 && (
                                    <p className="text-lg font-bold text-red-500 mt-1">+{judgement.points}pts</p>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Lock Overlay */}
                    {locked && !judgement && (
                        <div className="absolute inset-0 bg-white/60 backdrop-blur-sm z-30 flex items-center justify-center">
                            <div className="text-center">
                                <div className="w-14 h-14 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-3">
                                    <Lock size={24} className="text-red-500" />
                                </div>
                                <p className="text-sm font-bold text-slate-600">{t('guest.locked')}</p>
                            </div>
                        </div>
                    )}

                    {/* DRAW MODE */}
                    {answerMode === 'draw' && (
                        <>
                            <div className="flex-1 bg-white relative" style={{ minHeight: '300px' }}>
                                <div className="absolute inset-0 flex items-center justify-center text-slate-200 pointer-events-none z-0">
                                    <span className="text-4xl font-black opacity-10">{t('guest.drawHere')}</span>
                                </div>
                                <DrawingCanvas
                                    ref={canvasRef}
                                    penColor={penColor}
                                    penWidth={penWidth}
                                    tool={drawTool}
                                />
                            </div>

                            {/* Floating Drawing Toolbar — always visible when not locked */}
                            {!locked && (
                                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-white/95 backdrop-blur-md rounded-full shadow-xl border border-slate-200 p-2 flex items-center space-x-1 z-20">
                                    {/* Pen */}
                                    <Button
                                        size="icon"
                                        variant="ghost"
                                        title={t('guest.pen')}
                                        className={`w-10 h-10 rounded-full ${drawTool === 'pen' ? 'bg-slate-200 text-slate-900' : 'text-slate-600 hover:bg-slate-100'}`}
                                        onClick={() => setDrawTool('pen')}
                                    >
                                        <PenTool size={18} />
                                    </Button>
                                    {/* Eraser */}
                                    <Button
                                        size="icon"
                                        variant="ghost"
                                        title={t('guest.eraser')}
                                        className={`w-10 h-10 rounded-full ${drawTool === 'eraser' ? 'bg-slate-200 text-slate-900' : 'text-slate-600 hover:bg-slate-100'}`}
                                        onClick={() => setDrawTool('eraser')}
                                    >
                                        <Eraser size={18} />
                                    </Button>

                                    <div className="w-px h-6 bg-slate-200 mx-1"></div>

                                    {/* Color Palette */}
                                    <div className="relative">
                                        <Button
                                            size="icon"
                                            variant="ghost"
                                            title={t('guest.pen')}
                                            className="w-10 h-10 rounded-full text-slate-600 hover:bg-slate-100"
                                            onClick={() => { setShowPalette(!showPalette); setShowWidthPicker(false); }}
                                        >
                                            <div className="w-5 h-5 rounded-full border-2 border-slate-300" style={{ backgroundColor: penColor }} />
                                        </Button>
                                        {showPalette && (
                                            <div className="absolute bottom-14 left-1/2 -translate-x-1/2 bg-white rounded-xl shadow-xl border border-slate-200 p-2 flex gap-2 z-30">
                                                {PEN_COLORS.map(({ color, name }) => (
                                                    <button
                                                        key={color}
                                                        title={name}
                                                        className={`w-8 h-8 rounded-full border-2 transition-all ${penColor === color ? 'border-slate-800 scale-110' : 'border-slate-200 hover:scale-105'
                                                            }`}
                                                        style={{ backgroundColor: color }}
                                                        onClick={() => { setPenColor(color); setShowPalette(false); }}
                                                    />
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    {/* Width Picker */}
                                    <div className="relative">
                                        <Button
                                            size="icon"
                                            variant="ghost"
                                            className="w-10 h-10 rounded-full text-slate-600 hover:bg-slate-100"
                                            onClick={() => { setShowWidthPicker(!showWidthPicker); setShowPalette(false); }}
                                        >
                                            <div className="flex items-center justify-center">
                                                <div className="rounded-full bg-slate-800" style={{ width: penWidth * 2, height: penWidth * 2 }} />
                                            </div>
                                        </Button>
                                        {showWidthPicker && (
                                            <div className="absolute bottom-14 left-1/2 -translate-x-1/2 bg-white rounded-xl shadow-xl border border-slate-200 p-2 flex gap-1 z-30">
                                                {PEN_WIDTHS.map(({ width, key }) => (
                                                    <button
                                                        key={width}
                                                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${penWidth === width
                                                            ? 'bg-slate-800 text-white'
                                                            : 'text-slate-600 hover:bg-slate-100'
                                                            }`}
                                                        onClick={() => { setPenWidth(width); setShowWidthPicker(false); }}
                                                    >
                                                        {t(`guest.${key}`)}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    <div className="w-px h-6 bg-slate-200 mx-1"></div>

                                    {/* Undo */}
                                    <Button
                                        size="icon"
                                        variant="ghost"
                                        title={t('guest.undo')}
                                        className="w-10 h-10 rounded-full text-slate-600 hover:bg-slate-100"
                                        onClick={() => canvasRef.current?.undo()}
                                    >
                                        <Undo size={18} />
                                    </Button>
                                    {/* Clear */}
                                    <Button
                                        size="icon"
                                        variant="ghost"
                                        title={t('guest.clear')}
                                        className="w-10 h-10 rounded-full text-slate-600 hover:bg-slate-100"
                                        onClick={() => canvasRef.current?.clear()}
                                    >
                                        <Trash2 size={18} />
                                    </Button>
                                </div>
                            )}
                        </>
                    )}

                    {/* TEXT MODE */}
                    {answerMode === 'text' && (
                        <div className="flex-1 p-6 flex flex-col" style={{ minHeight: '300px' }}>
                            <textarea
                                className="flex-1 w-full resize-none border-2 border-slate-200 rounded-2xl p-4 text-lg text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-pink-300 focus:ring-2 focus:ring-pink-100 transition-all disabled:bg-slate-50 disabled:text-slate-400"
                                placeholder={t('guest.textPlaceholder')}
                                value={textAnswer}
                                onChange={(e) => setTextAnswer(e.target.value)}
                                disabled={locked}
                            />
                        </div>
                    )}

                    {/* CHOICE MODE */}
                    {answerMode === 'choice' && (
                        <div className="flex-1 p-6 grid grid-cols-2 gap-4" style={{ minHeight: '300px' }}>
                            {getChoiceLabels().map((label, i) => {
                                const choiceKey = String.fromCharCode(65 + i);
                                const isFullText = currentQuestion?.type === 'choices' && label !== choiceKey;
                                return (
                                    <button
                                        key={i}
                                        onClick={() => !locked && setSelectedChoice(choiceKey)}
                                        disabled={locked}
                                        className={`rounded-2xl font-black transition-all active:scale-95 flex items-center justify-center disabled:opacity-50 p-3 ${isFullText ? 'text-lg' : 'text-3xl'} ${selectedChoice === choiceKey
                                            ? 'bg-pink-500 text-white border-pink-600 shadow-lg shadow-pink-200'
                                            : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-pink-300 hover:bg-pink-50'
                                            }`}
                                        style={{ borderWidth: '3px' }}
                                    >
                                        {isFullText ? (
                                            <span><span className="text-blue-500 mr-1">{choiceKey}.</span>{label}</span>
                                        ) : (
                                            choiceKey
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Submit Actions — always visible */}
                <div className="pb-4">
                    <Button
                        className={`w-full h-14 text-lg font-bold shadow-lg rounded-2xl active:scale-[0.98] transition-all ${locked
                            ? 'bg-slate-400 text-white cursor-not-allowed'
                            : hasSubmitted
                                ? 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-emerald-200'
                                : 'bg-pink-500 hover:bg-pink-600 text-white shadow-pink-200'
                            }`}
                        onClick={handleSubmit}
                        disabled={hasSubmitted || locked}
                    >
                        {locked ? (
                            <><Lock size={20} className="mr-2" /> {getSubmitButtonText()}</>
                        ) : hasSubmitted ? (
                            <><Check size={20} className="mr-2" /> {getSubmitButtonText()}</>
                        ) : (
                            <>{getSubmitButtonText()} <Send size={20} className="ml-2" /></>
                        )}
                    </Button>
                </div>

            </main>

            {/* Lightbox Modal */}
            {lightboxSrc && (
                <div
                    className="fixed inset-0 z-[200] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4 cursor-zoom-out"
                    onClick={() => setLightboxSrc(null)}
                >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src={lightboxSrc}
                        alt="Enlarged"
                        className="max-w-full max-h-[90vh] object-contain rounded-xl shadow-2xl"
                    />
                </div>
            )}

            {/* Guest Settings Modal */}
            <MyBackgroundSettings
                isOpen={isSettingsOpen}
                onClose={() => setIsSettingsOpen(false)}
                settings={mySettings}
                onApply={(newSettings) => {
                    setMySettings(newSettings);
                    sendToHost({
                        type: 'UPDATE_GUEST_BG',
                        payload: newSettings
                    });
                }}
            />
        </div>
    );
}
