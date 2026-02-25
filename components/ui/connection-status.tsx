"use client";

import { usePeer } from "@/lib/peer/PeerContext";
import { Wifi, WifiOff } from "lucide-react";

export function ConnectionStatus() {
    const { connectionStatus, myId, isHost } = usePeer();

    if (connectionStatus === 'disconnected') return null;

    return (
        <div className={`fixed bottom-4 right-4 px-4 py-2 rounded-full shadow-lg flex items-center gap-2 transaction-all duration-300 z-50 ${connectionStatus === 'connected' ? 'bg-emerald-100 text-emerald-700 border border-emerald-200' : 'bg-red-100 text-red-700 border border-red-200'
            }`}>
            {connectionStatus === 'connected' ? <Wifi size={16} /> : <WifiOff size={16} />}
            <span className="text-xs font-bold">
                {connectionStatus === 'connected' ? 'Online' : 'Offline'}
            </span>
            {myId && (
                <span className="text-[10px] opacity-70 font-mono ml-1 border-l border-current pl-2">
                    {isHost ? 'HOST' : 'GUEST'}: {myId.slice(0, 4)}...
                </span>
            )}
        </div>
    );
}
