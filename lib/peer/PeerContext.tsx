"use client";

import React, { createContext, useContext, useEffect, useState, useRef, ReactNode, useCallback } from 'react';
import Peer, { DataConnection } from 'peerjs';
import { Participant, PeerMessage } from './types';

interface PeerContextType {
    peer: Peer | null;
    myId: string;
    isHost: boolean;
    participants: Participant[];
    connectionStatus: 'disconnected' | 'connecting' | 'connected' | 'error';
    setupHost: (hostName: string, roomName: string) => Promise<string>;
    joinRoom: (hostId: string, guestName: string) => Promise<void>;
    sendToHost: (msg: PeerMessage) => void;
    broadcast: (msg: PeerMessage) => void;
    sendToGuest: (peerId: string, msg: PeerMessage) => void;
    disconnectPeer: () => void;
    // Callback refs for host
    onAnswerReceivedRef: React.MutableRefObject<((peerId: string, payload: { answerType: string; data: string }) => void) | null>;
    onUpdateGuestBgRef: React.MutableRefObject<((peerId: string, payload: Record<'main' | 'flip', any>) => void) | null>;
    // Callback refs for guest
    onQuestionReceivedRef: React.MutableRefObject<((payload: { title: string; type: string; content: string; timeLimit: number; points: number; flipBgImage?: string; imageScale?: number }) => void) | null>;
    onTimerStartedRef: React.MutableRefObject<((payload: { timeLimit: number }) => void) | null>;
    onAnswersClosedRef: React.MutableRefObject<(() => void) | null>;
    onOpenAllRef: React.MutableRefObject<((payload: { answers: { peerId: string; name: string; answerType: string; data: string }[] }) => void) | null>;
    onJudgeReceivedRef: React.MutableRefObject<((payload: { correct: boolean; points: number }) => void) | null>;
    onRankingReceivedRef: React.MutableRefObject<((payload: { ranking: { peerId: string; name: string; team: string; score: number }[] }) => void) | null>;
    onTeamsUpdatedRef: React.MutableRefObject<((payload: { teams: { peerId: string; team: string }[] }) => void) | null>;
    onWelcomeReceivedRef: React.MutableRefObject<((payload: { hostName: string; roomName: string }) => void) | null>;
    onRevealJudgesRef: React.MutableRefObject<((payload: { results: { peerId: string; correct: boolean; points: number }[] }) => void) | null>;
    onFinalResultRef: React.MutableRefObject<((payload: { ranking: { peerId: string; name: string; team: string; score: number }[] }) => void) | null>;
    onGuestBgRef: React.MutableRefObject<((payload: { bgImage?: string | null; bgColor?: string; bgAlpha?: number; bgScale?: number; bgOffsetX?: number; bgOffsetY?: number }) => void) | null>;
}

const PeerContext = createContext<PeerContextType | undefined>(undefined);

export function PeerProvider({ children }: { children: ReactNode }) {
    const [myId, setMyId] = useState<string>('');
    const [isHost, setIsHost] = useState<boolean>(false);
    const [participants, setParticipants] = useState<Participant[]>([]);
    const [connectionStatus, setConnectionStatus] = useState<'disconnected' | 'connecting' | 'connected' | 'error'>('disconnected');
    const [peerInstance, setPeerInstance] = useState<Peer | null>(null);

    const peerRef = useRef<Peer | null>(null);
    const connectionsRef = useRef<Map<string, DataConnection>>(new Map());
    const hostConnectionRef = useRef<DataConnection | null>(null);
    const isHostRef = useRef<boolean>(false);
    const initializingRef = useRef<boolean>(false);
    const hostNameRef = useRef<string>('Host');
    const roomNameRef = useRef<string>('');

    // Callback refs for host-side answer reception
    const onAnswerReceivedRef = useRef<((peerId: string, payload: { answerType: string; data: string }) => void) | null>(null);
    const onUpdateGuestBgRef = useRef<((peerId: string, payload: Record<'main' | 'flip', any>) => void) | null>(null);
    // Callback refs for guest-side message reception
    const onQuestionReceivedRef = useRef<((payload: { title: string; type: string; content: string; timeLimit: number; points: number; flipBgImage?: string; imageScale?: number }) => void) | null>(null);
    const onTimerStartedRef = useRef<((payload: { timeLimit: number }) => void) | null>(null);
    const onAnswersClosedRef = useRef<(() => void) | null>(null);
    const onOpenAllRef = useRef<((payload: { answers: { peerId: string; name: string; answerType: string; data: string }[] }) => void) | null>(null);
    const onJudgeReceivedRef = useRef<((payload: { correct: boolean; points: number }) => void) | null>(null);
    const onRankingReceivedRef = useRef<((payload: { ranking: { peerId: string; name: string; team: string; score: number }[] }) => void) | null>(null);
    const onTeamsUpdatedRef = useRef<((payload: { teams: { peerId: string; team: string }[] }) => void) | null>(null);
    const onWelcomeReceivedRef = useRef<((payload: { hostName: string; roomName: string }) => void) | null>(null);
    const onRevealJudgesRef = useRef<((payload: { results: { peerId: string; correct: boolean; points: number }[] }) => void) | null>(null);
    const onFinalResultRef = useRef<((payload: { ranking: { peerId: string; name: string; team: string; score: number }[] }) => void) | null>(null);
    const onGuestBgRef = useRef<((payload: { bgImage?: string | null; bgColor?: string; bgAlpha?: number; bgScale?: number; bgOffsetX?: number; bgOffsetY?: number }) => void) | null>(null);

    // --- Stable broadcast via ref ---
    const broadcastRef = useRef<(msg: PeerMessage) => void>(() => { });
    broadcastRef.current = (msg: PeerMessage) => {
        connectionsRef.current.forEach(conn => {
            if (conn.open) {
                conn.send(msg);
            }
        });
    };

    // --- Stable handleIncomingConnection via ref ---
    const handleIncomingConnectionRef = useRef<(conn: DataConnection) => void>(() => { });
    handleIncomingConnectionRef.current = (conn: DataConnection) => {
        if (!isHostRef.current) {
            console.log('[PeerContext] Ignoring incoming connection (not host)');
            return;
        }

        // Use metadata (passed during peer.connect()) to get guest name
        // This avoids the race condition where a JOIN message could be missed
        const guestName: string = conn.metadata?.name || 'Guest';
        console.log('[PeerContext] Host: incoming connection from:', conn.peer, 'name:', guestName);

        const registerGuest = () => {
            console.log('[PeerContext] Host: connection opened, registering guest:', conn.peer);
            connectionsRef.current.set(conn.peer, conn);

            const newParticipant: Participant = {
                id: conn.peer,
                name: guestName,
                isHost: false
            };

            setParticipants(prev => {
                const exists = prev.find(p => p.id === newParticipant.id);
                if (exists) return prev;
                const updated = [...prev, newParticipant];

                // Broadcast updated list to all guests
                setTimeout(() => {
                    broadcastRef.current({ type: 'UPDATE_PARTICIPANTS', payload: { participants: updated } });
                }, 0);

                return updated;
            });

            // Send welcome to new guest
            conn.send({ type: 'WELCOME', payload: { hostName: hostNameRef.current, roomName: roomNameRef.current } });
        };

        if (conn.open) {
            registerGuest();
        } else {
            conn.on('open', registerGuest);
        }

        // Data handler for messages from guests
        conn.on('data', (data) => {
            const msg = data as PeerMessage;
            console.log('[PeerContext] Host received data:', msg.type, 'from:', conn.peer);
            if (msg.type === 'SUBMIT_ANSWER') {
                onAnswerReceivedRef.current?.(conn.peer, msg.payload);
            }
            if (msg.type === 'UPDATE_GUEST_BG') {
                onUpdateGuestBgRef.current?.(conn.peer, msg.payload);
            }
        });

        conn.on('close', () => {
            console.log('[PeerContext] Guest disconnected:', conn.peer);
            connectionsRef.current.delete(conn.peer);
            setParticipants(prev => {
                const updated = prev.filter(p => p.id !== conn.peer);
                broadcastRef.current({ type: 'UPDATE_PARTICIPANTS', payload: { participants: updated } });
                return updated;
            });
        });

        conn.on('error', (err) => {
            console.error('[PeerContext] Host connection error with guest:', conn.peer, err);
        });
    };

    // --- Guest message handler via ref ---
    const handleMessageFromHostRef = useRef<(msg: PeerMessage) => void>(() => { });
    handleMessageFromHostRef.current = (msg: PeerMessage) => {
        console.log('[PeerContext] Guest received:', msg.type);
        if (msg.type === 'WELCOME') {
            onWelcomeReceivedRef.current?.(msg.payload);
        } else if (msg.type === 'UPDATE_PARTICIPANTS') {
            setParticipants(msg.payload.participants);
        } else if (msg.type === 'SYNC_QUESTION') {
            onQuestionReceivedRef.current?.(msg.payload);
        } else if (msg.type === 'START_TIMER') {
            onTimerStartedRef.current?.(msg.payload);
        } else if (msg.type === 'CLOSE_ANSWERS') {
            onAnswersClosedRef.current?.();
        } else if (msg.type === 'OPEN_ALL') {
            onOpenAllRef.current?.(msg.payload);
        } else if (msg.type === 'JUDGE_ANSWER') {
            onJudgeReceivedRef.current?.(msg.payload);
        } else if (msg.type === 'SHOW_RANKING') {
            onRankingReceivedRef.current?.(msg.payload);
        } else if (msg.type === 'UPDATE_TEAMS') {
            onTeamsUpdatedRef.current?.(msg.payload);
        } else if (msg.type === 'REVEAL_JUDGES') {
            onRevealJudgesRef.current?.(msg.payload);
        } else if (msg.type === 'FINAL_RESULT') {
            onFinalResultRef.current?.(msg.payload);
        } else if (msg.type === 'SET_GUEST_BG') {
            onGuestBgRef.current?.(msg.payload);
        }
    };

    // --- Core: Initialize Peer (NO useCallback dependencies on handlers) ---
    const initializePeer = useCallback((id: string | undefined, asHost: boolean): Promise<Peer> => {
        return new Promise((resolve, reject) => {
            if (peerRef.current && !peerRef.current.destroyed) {
                console.log('[PeerContext] Peer already exists, reusing');
                resolve(peerRef.current);
                return;
            }

            if (initializingRef.current) {
                console.warn('[PeerContext] Already initializing, skipping');
                reject(new Error('Already initializing'));
                return;
            }

            initializingRef.current = true;
            console.log('[PeerContext] Creating new Peer, id:', id || '(random)', 'asHost:', asHost);

            const peer = id ? new Peer(id, { debug: 1 }) : new Peer({ debug: 1 });

            peerRef.current = peer;
            setPeerInstance(peer);

            const timeout = setTimeout(() => {
                initializingRef.current = false;
                if (!peer.open && !peer.destroyed) {
                    peer.destroy();
                    peerRef.current = null;
                    setPeerInstance(null);
                    reject(new Error('Peer open timeout'));
                }
            }, 10000);

            peer.on('open', (openId) => {
                clearTimeout(timeout);
                initializingRef.current = false;
                console.log('[PeerContext] Peer opened with ID:', openId);
                setMyId(openId);
                setConnectionStatus('connected');

                if (asHost) {
                    isHostRef.current = true;
                    setIsHost(true);
                    sessionStorage.setItem('qboard-host-id', openId);
                    sessionStorage.setItem('qboard-is-host', 'true');
                }

                resolve(peer);
            });

            // Use ref to always call the LATEST handler
            peer.on('connection', (conn) => {
                console.log('[PeerContext] Incoming connection event from:', conn.peer);
                handleIncomingConnectionRef.current(conn);
            });

            peer.on('disconnected', () => {
                console.log('[PeerContext] Peer disconnected from signaling server');
                setConnectionStatus('disconnected');
            });

            peer.on('error', (err) => {
                clearTimeout(timeout);
                initializingRef.current = false;
                console.error('[PeerContext] Peer error:', err);
                setConnectionStatus('error');
            });
        });
    }, []); // No dependencies - uses refs for all handlers

    // --- StrictMode-safe session recovery ---
    useEffect(() => {
        const storedHostId = sessionStorage.getItem('qboard-host-id');
        const storedIsHost = sessionStorage.getItem('qboard-is-host');

        if (storedHostId && storedIsHost === 'true' && !peerRef.current) {
            console.log('[PeerContext] Recovering host session:', storedHostId);
            initializePeer(storedHostId, true).catch(err => {
                console.error('[PeerContext] Session recovery failed:', err);
            });
        }

        // StrictMode cleanup: destroy peer on unmount
        return () => {
            if (peerRef.current && !peerRef.current.destroyed) {
                console.log('[PeerContext] Cleanup: destroying peer');
                peerRef.current.destroy();
                peerRef.current = null;
                initializingRef.current = false;
            }
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const setupHost = async (hostName: string, roomName: string): Promise<string> => {
        // Destroy previous peer if any
        if (peerRef.current) {
            peerRef.current.destroy();
            peerRef.current = null;
            setPeerInstance(null);
            connectionsRef.current.clear();
            setParticipants([]);
            initializingRef.current = false;
        }

        hostNameRef.current = hostName;
        roomNameRef.current = roomName;
        console.log('[PeerContext] Setting up host for:', hostName, 'room:', roomName);
        const peer = await initializePeer(undefined, true);

        if (!peer.id) {
            throw new Error('Peer ID not available after init');
        }

        return peer.id;
    };

    const joinRoom = async (hostId: string, guestName: string): Promise<void> => {
        // Clean up previous
        if (peerRef.current) {
            peerRef.current.destroy();
            peerRef.current = null;
            setPeerInstance(null);
            initializingRef.current = false;
        }

        sessionStorage.removeItem('qboard-host-id');
        sessionStorage.removeItem('qboard-is-host');
        isHostRef.current = false;

        console.log('[PeerContext] Joining room:', hostId, 'as:', guestName);
        const peer = await initializePeer(undefined, false);

        return new Promise<void>((resolve, reject) => {
            const timeout = setTimeout(() => {
                reject(new Error('Connection timed out. Check Room ID.'));
            }, 7000);

            console.log('[PeerContext] Guest connecting to host:', hostId);
            const conn = peer.connect(hostId, {
                metadata: { name: guestName },
                reliable: true
            });

            conn.on('open', () => {
                clearTimeout(timeout);
                console.log('[PeerContext] Guest: connection to host opened');
                hostConnectionRef.current = conn;
                setConnectionStatus('connected');

                // Guest name is already in metadata (passed via peer.connect)
                // No need to send a separate JOIN message
                resolve();
            });

            conn.on('data', (data) => {
                handleMessageFromHostRef.current(data as PeerMessage);
            });

            conn.on('close', () => {
                console.log('[PeerContext] Guest: connection to host closed');
                setConnectionStatus('disconnected');
            });

            conn.on('error', (err) => {
                clearTimeout(timeout);
                console.error('[PeerContext] Guest: connection error:', err);
                reject(err);
            });

            // Also listen for peer-level errors during connection
            const peerErrorHandler = (err: Error) => {
                clearTimeout(timeout);
                console.error('[PeerContext] Peer error during join:', err);
                reject(err);
            };
            peer.on('error', peerErrorHandler);
        });
    };

    const disconnectPeer = useCallback(() => {
        console.log('[PeerContext] disconnectPeer called');
        if (peerRef.current) {
            peerRef.current.destroy();
            peerRef.current = null;
            setPeerInstance(null);
        }
        connectionsRef.current.clear();
        setParticipants([]);
        setConnectionStatus('disconnected');
        setMyId('');
        setIsHost(false);
        isHostRef.current = false;
        initializingRef.current = false;
        sessionStorage.removeItem('qboard-host-id');
        sessionStorage.removeItem('qboard-is-host');
    }, []);

    const sendToHost = useCallback((msg: PeerMessage) => {
        if (hostConnectionRef.current && hostConnectionRef.current.open) {
            console.log('[PeerContext] Sending to host:', msg.type);
            hostConnectionRef.current.send(msg);
        } else {
            console.warn('[PeerContext] Cannot send to host: no open connection');
        }
    }, []);

    const broadcast = useCallback((msg: PeerMessage) => {
        console.log('[PeerContext] Broadcasting:', msg.type);
        broadcastRef.current(msg);
    }, []);

    const sendToGuest = useCallback((peerId: string, msg: PeerMessage) => {
        const conn = connectionsRef.current.get(peerId);
        if (conn && conn.open) {
            conn.send(msg);
        }
    }, []);

    return (
        <PeerContext.Provider value={{
            peer: peerInstance,
            myId,
            isHost,
            participants,
            connectionStatus,
            setupHost,
            joinRoom,
            sendToHost,
            broadcast,
            sendToGuest,
            disconnectPeer,
            onAnswerReceivedRef,
            onUpdateGuestBgRef,
            onQuestionReceivedRef,
            onTimerStartedRef,
            onAnswersClosedRef,
            onOpenAllRef,
            onJudgeReceivedRef,
            onRankingReceivedRef,
            onTeamsUpdatedRef,
            onWelcomeReceivedRef,
            onRevealJudgesRef,
            onFinalResultRef,
            onGuestBgRef,
        }}>
            {children}
        </PeerContext.Provider>
    );
}

export function usePeer() {
    const context = useContext(PeerContext);
    if (context === undefined) {
        throw new Error('usePeer must be used within a PeerProvider');
    }
    return context;
}
