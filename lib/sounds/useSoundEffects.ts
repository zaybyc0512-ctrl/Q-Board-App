export function useSoundEffects() {
    const play = (name: 'question' | 'correct' | 'incorrect' | 'timeup' | 'reveal') => {
        const audio = new Audio(`/sounds/${name}.mp3`);
        audio.volume = 0.6;
        audio.play().catch(() => { /* user hasn't interacted yet, ignore */ });
    };
    return { play };
}
