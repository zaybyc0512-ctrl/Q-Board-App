"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Monitor, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { usePeer } from "@/lib/peer/PeerContext";
import { HowToUseModal } from "@/components/ui/HowToUseModal";

export default function Home() {
  const router = useRouter();
  const { t } = useLanguage();
  const { setupHost, joinRoom } = usePeer();
  const [hostName, setHostName] = useState("");
  const [roomNameInput, setRoomNameInput] = useState("");
  const [guestName, setGuestName] = useState("");
  const [roomIdInput, setRoomIdInput] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [isHowToUseOpen, setIsHowToUseOpen] = useState(false);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = hostName.trim();
    const room = roomNameInput.trim();

    if (!name || !room || isProcessing) return;
    setIsProcessing(true);
    try {
      sessionStorage.setItem('qb_hostName', name);
      sessionStorage.setItem('qb_roomName', room);
      await setupHost(name, room);
      router.push("/host");
    } catch (e) {
      console.error(e);
      setErrorMessage(t('common.error') + ": Failed to create room");
      setIsProcessing(false);
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = guestName.trim();
    const id = roomIdInput.trim();

    if (!name || !id || isProcessing) return;

    setIsProcessing(true);
    setErrorMessage("");

    try {
      sessionStorage.setItem('qb_guestName', name);
      await joinRoom(id, name);
      router.push("/guest");
    } catch (e) {
      console.error(e);
      // Extract error message if possible
      const msg = e instanceof Error ? (e.message.includes('timeout') ? t('errors.timeout') : e.message) : 'Unknown error';
      setErrorMessage(`${t('common.error')}: ${msg}`);
      setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 relative">
      <div className="absolute top-4 right-4">
        <LanguageSwitcher />
      </div>

      <div className="max-w-4xl w-full space-y-8 text-center">
        <div className="space-y-2 animate-fade-in-up">
          <h1 className="text-5xl font-black tracking-tighter text-slate-800 drop-shadow-sm">
            {t('home.title')}
          </h1>
          <p className="text-xl text-slate-500 font-medium">
            {t('home.subtitle')}
          </p>
          <div className="pt-4">
            <Button
              variant="outline"
              onClick={() => setIsHowToUseOpen(true)}
              className="text-emerald-600 border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700 font-bold shadow-sm transition-all"
            >
              {t('home.howToUseBtn')}
            </Button>
          </div>
        </div>

        {errorMessage && (
          <div className="p-4 bg-red-100 border border-red-200 text-red-700 rounded-lg text-sm font-bold animate-pulse shadow-sm">
            {errorMessage}
          </div>
        )}

        <div className="grid md:grid-cols-2 gap-8 mt-12">
          {/* Host Card */}
          <Card className="border-4 border-white bg-white/80 backdrop-blur-sm shadow-xl hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-1">
            <CardHeader>
              <div className="w-14 h-14 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4 text-blue-600">
                <Monitor size={28} />
              </div>
              <CardTitle className="text-blue-900">{t('home.createRoom')}</CardTitle>
              <CardDescription>{t('home.createRoomDesc')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-left">
              <form id="host-form" onSubmit={handleCreateRoom} className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-600 ml-1">{t('home.roomName')}</label>
                  <Input
                    placeholder={t('home.roomNamePlaceholder')}
                    value={roomNameInput}
                    onChange={(e) => setRoomNameInput(e.target.value)}
                    className="bg-blue-50/50 border-blue-100 focus:border-blue-300 focus:ring-blue-100"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-600 ml-1">{t('home.hostName')}</label>
                  <Input
                    placeholder={t('home.hostNamePlaceholder')}
                    value={hostName}
                    onChange={(e) => setHostName(e.target.value)}
                    className="bg-blue-50/50 border-blue-100 focus:border-blue-300 focus:ring-blue-100"
                  />
                </div>
              </form>
            </CardContent>
            <CardFooter>
              <Button
                type="submit"
                form="host-form"
                className="w-full bg-blue-500 hover:bg-blue-600 text-white shadow-blue-200 shadow-lg text-lg h-12"
                disabled={!hostName.trim() || !roomNameInput.trim() || isProcessing}
              >
                {t('home.createButton')} <ArrowRight className="ml-2 w-5 h-5" />
              </Button>
            </CardFooter>
          </Card>

          {/* Guest Card */}
          <Card className="border-4 border-white bg-white/80 backdrop-blur-sm shadow-xl hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-1">
            <CardHeader>
              <div className="w-14 h-14 bg-pink-100 rounded-full flex items-center justify-center mx-auto mb-4 text-pink-600">
                <User size={28} />
              </div>
              <CardTitle className="text-pink-900">{t('home.joinRoom')}</CardTitle>
              <CardDescription>{t('home.joinRoomDesc')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-left">
              <form id="guest-form" onSubmit={handleJoinRoom} className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-600 ml-1">{t('home.roomId')}</label>
                  <Input
                    placeholder={t('home.roomIdPlaceholder')}
                    value={roomIdInput}
                    onChange={(e) => setRoomIdInput(e.target.value)}
                    className="bg-pink-50/50 border-pink-100 focus:border-pink-300 focus:ring-pink-100 font-mono"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-600 ml-1">{t('home.guestName')}</label>
                  <Input
                    placeholder={t('home.guestNamePlaceholder')}
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    className="bg-pink-50/50 border-pink-100 focus:border-pink-300 focus:ring-pink-100"
                  />
                </div>
              </form>
            </CardContent>
            <CardFooter>
              <Button
                type="submit"
                form="guest-form"
                className="w-full bg-pink-500 hover:bg-pink-600 text-white shadow-pink-200 shadow-lg text-lg h-12"
                variant="default"
                disabled={!guestName.trim() || !roomIdInput.trim() || isProcessing}
              >
                {t('home.joinButton')} <ArrowRight className="ml-2 w-5 h-5" />
              </Button>
            </CardFooter>
          </Card>
        </div>

        {/* Social Links */}
        <div className="flex justify-center flex-wrap items-center gap-4 mt-12 mb-8">
          <a
            href="https://x.com/Xv2UFh3LZzGJAqH"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center w-12 h-12 bg-black text-white rounded-2xl hover:-translate-y-1 transition-all duration-300 shadow-md hover:shadow-lg"
            title="X (Twitter)"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className="w-5 h-5 fill-current"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 22.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"></path></svg>
          </a>
          <a
            href="https://wick-sns.com/sns/profile/00477145-972e-4882-b38a-c0b01aeadb8b"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center px-5 h-12 bg-white text-slate-800 font-black rounded-2xl border-2 border-slate-100 hover:-translate-y-1 transition-all duration-300 shadow-md hover:shadow-lg hover:border-slate-200 text-sm tracking-wide"
          >
            Wick
          </a>
          <a
            href="https://note.com/vast_acacia502"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center px-5 h-12 bg-white text-slate-800 font-black rounded-2xl border-2 border-slate-100 hover:-translate-y-1 transition-all duration-300 shadow-md hover:shadow-lg hover:border-slate-200 text-sm tracking-wide"
          >
            Note
          </a>
          <a
            href="https://doneru.jp/takoyakiii"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center px-5 h-12 bg-white text-slate-800 font-black rounded-2xl border-2 border-slate-100 hover:-translate-y-1 transition-all duration-300 shadow-md hover:shadow-lg hover:border-slate-200 text-sm tracking-wide"
          >
            どねる
          </a>
        </div>
      </div>

      {/* How To Use Modal */}
      <HowToUseModal
        isOpen={isHowToUseOpen}
        onClose={() => setIsHowToUseOpen(false)}
      />
    </div>
  );
}
