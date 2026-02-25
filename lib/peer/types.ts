export type PeerMessage =
    | { type: 'JOIN'; payload: { name: string } }
    | { type: 'WELCOME'; payload: { hostName: string; roomName: string } }
    | { type: 'UPDATE_PARTICIPANTS'; payload: { participants: Participant[] } }
    | { type: 'SUBMIT_ANSWER'; payload: { answerType: 'draw' | 'text' | 'choice'; data: string } }
    | { type: 'SYNC_QUESTION'; payload: { title: string; type: 'text' | 'choices' | 'image'; content: string; timeLimit: number; points: number; flipBgImage?: string; imageScale?: number } }
    | { type: 'START_TIMER'; payload: { timeLimit: number } }
    | { type: 'CLOSE_ANSWERS'; payload: null }
    | { type: 'OPEN_ALL'; payload: { answers: { peerId: string; name: string; answerType: string; data: string }[] } }
    | { type: 'JUDGE_ANSWER'; payload: { correct: boolean; points: number } }
    | { type: 'SHOW_RANKING'; payload: { ranking: { peerId: string; name: string; team: string; score: number }[] } }
    | { type: 'UPDATE_TEAMS'; payload: { teams: { peerId: string; team: string }[] } }
    | { type: 'REVEAL_JUDGES'; payload: { results: { peerId: string; correct: boolean; points: number }[] } }
    | { type: 'FINAL_RESULT'; payload: { ranking: { peerId: string; name: string; team: string; score: number }[] } }
    | { type: 'SET_GUEST_BG'; payload: { bgImage?: string | null; bgColor?: string; bgAlpha?: number; bgScale?: number; bgOffsetX?: number; bgOffsetY?: number } }
    | { type: 'UPDATE_GUEST_BG'; payload: Record<'main' | 'flip', { bgImage?: string | null; bgColor: string; bgAlpha: number; bgScale: number; bgOffsetX: number; bgOffsetY: number }> }
    | { type: 'PING'; payload: null };

export interface Participant {
    id: string; // Peer ID
    name: string;
    isHost?: boolean;
    team?: string;
}

export interface PeerState {
    myId: string;
    isHost: boolean;
    participants: Participant[];
    connectionStatus: 'disconnected' | 'connecting' | 'connected' | 'error';
}
