export interface Question {
    id: string;
    title: string;
    type: 'text' | 'choices' | 'image';
    content: string; // text→supplementary text, choices→JSON array string, image→Base64 data URL
    imageScale?: number; // 10-300, default 100
    timeLimit: number; // seconds
    points: number;
    createdAt: number; // Date.now()
}
