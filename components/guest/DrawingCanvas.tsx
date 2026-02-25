"use client";

import { useRef, useEffect, useCallback, useState, forwardRef, useImperativeHandle } from 'react';

export interface DrawingCanvasHandle {
    toDataURL: () => string;
    clear: () => void;
    undo: () => void;
}

interface DrawingCanvasProps {
    penColor: string;
    penWidth: number;
    tool: 'pen' | 'eraser';
}

const DrawingCanvas = forwardRef<DrawingCanvasHandle, DrawingCanvasProps>(
    ({ penColor, penWidth, tool }, ref) => {
        const canvasRef = useRef<HTMLCanvasElement>(null);
        const containerRef = useRef<HTMLDivElement>(null);
        const isDrawingRef = useRef(false);
        const lastPosRef = useRef<{ x: number; y: number } | null>(null);
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const [snapshots, setSnapshots] = useState<ImageData[]>([]);

        // Resize canvas to match container at device pixel ratio
        const resizeCanvas = useCallback(() => {
            const canvas = canvasRef.current;
            const container = containerRef.current;
            if (!canvas || !container) return;

            const dpr = window.devicePixelRatio || 1;
            const rect = container.getBoundingClientRect();

            // Save current drawing before resize
            const ctx = canvas.getContext('2d');
            let imageData: ImageData | null = null;
            if (ctx && canvas.width > 0 && canvas.height > 0) {
                imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            }

            canvas.width = rect.width * dpr;
            canvas.height = rect.height * dpr;
            canvas.style.width = `${rect.width}px`;
            canvas.style.height = `${rect.height}px`;

            if (ctx) {
                ctx.scale(dpr, dpr);
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                // Restore drawing if possible (same size)
                if (imageData) {
                    ctx.putImageData(imageData, 0, 0);
                }
            }
        }, []);

        useEffect(() => {
            resizeCanvas();
            window.addEventListener('resize', resizeCanvas);
            return () => window.removeEventListener('resize', resizeCanvas);
        }, [resizeCanvas]);

        // Expose methods to parent
        useImperativeHandle(ref, () => ({
            toDataURL: () => {
                const canvas = canvasRef.current;
                if (!canvas) return '';
                return canvas.toDataURL('image/png');
            },
            clear: () => {
                const canvas = canvasRef.current;
                const ctx = canvas?.getContext('2d');
                if (!canvas || !ctx) return;
                const dpr = window.devicePixelRatio || 1;
                ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
                setSnapshots([]);
            },
            undo: () => {
                const canvas = canvasRef.current;
                const ctx = canvas?.getContext('2d');
                if (!canvas || !ctx) return;
                const dpr = window.devicePixelRatio || 1;

                setSnapshots(prev => {
                    if (prev.length === 0) {
                        ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
                        return [];
                    }
                    const newSnapshots = prev.slice(0, -1);
                    if (newSnapshots.length === 0) {
                        ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
                    } else {
                        ctx.putImageData(newSnapshots[newSnapshots.length - 1], 0, 0);
                    }
                    return newSnapshots;
                });
            },
        }), []);

        const getPos = (e: React.MouseEvent | React.TouchEvent) => {
            const canvas = canvasRef.current;
            if (!canvas) return { x: 0, y: 0 };
            const rect = canvas.getBoundingClientRect();

            if ('touches' in e) {
                const touch = e.touches[0] || e.changedTouches[0];
                return { x: touch.clientX - rect.left, y: touch.clientY - rect.top };
            }
            return { x: e.clientX - rect.left, y: e.clientY - rect.top };
        };

        const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
            e.preventDefault();
            const canvas = canvasRef.current;
            const ctx = canvas?.getContext('2d');
            if (!canvas || !ctx) return;

            // Save snapshot for undo before starting a new stroke
            const snapshot = ctx.getImageData(0, 0, canvas.width, canvas.height);
            setSnapshots(prev => [...prev, snapshot]);

            const pos = getPos(e);
            lastPosRef.current = pos;
            isDrawingRef.current = true;

            // Draw a dot for single clicks
            ctx.beginPath();
            if (tool === 'eraser') {
                ctx.globalCompositeOperation = 'destination-out';
                ctx.strokeStyle = 'rgba(0,0,0,1)';
            } else {
                ctx.globalCompositeOperation = 'source-over';
                ctx.strokeStyle = penColor;
            }
            ctx.lineWidth = tool === 'eraser' ? penWidth * 3 : penWidth;
            ctx.arc(pos.x, pos.y, ctx.lineWidth / 4, 0, Math.PI * 2);
            ctx.fill();
        };

        const draw = (e: React.MouseEvent | React.TouchEvent) => {
            e.preventDefault();
            if (!isDrawingRef.current) return;
            const canvas = canvasRef.current;
            const ctx = canvas?.getContext('2d');
            if (!canvas || !ctx || !lastPosRef.current) return;

            const pos = getPos(e);

            ctx.beginPath();
            if (tool === 'eraser') {
                ctx.globalCompositeOperation = 'destination-out';
                ctx.strokeStyle = 'rgba(0,0,0,1)';
            } else {
                ctx.globalCompositeOperation = 'source-over';
                ctx.strokeStyle = penColor;
            }
            ctx.lineWidth = tool === 'eraser' ? penWidth * 3 : penWidth;
            ctx.moveTo(lastPosRef.current.x, lastPosRef.current.y);
            ctx.lineTo(pos.x, pos.y);
            ctx.stroke();

            lastPosRef.current = pos;
        };

        const stopDrawing = () => {
            isDrawingRef.current = false;
            lastPosRef.current = null;
        };

        return (
            <div ref={containerRef} className="w-full h-full absolute inset-0">
                <canvas
                    ref={canvasRef}
                    className="absolute inset-0 cursor-crosshair touch-none"
                    onMouseDown={startDrawing}
                    onMouseMove={draw}
                    onMouseUp={stopDrawing}
                    onMouseLeave={stopDrawing}
                    onTouchStart={startDrawing}
                    onTouchMove={draw}
                    onTouchEnd={stopDrawing}
                />
            </div>
        );
    }
);

DrawingCanvas.displayName = 'DrawingCanvas';

export default DrawingCanvas;
