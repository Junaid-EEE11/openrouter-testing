'use client';

import React, { useState, useRef } from 'react';
import { Play, Pause, Volume2 } from 'lucide-react';

interface AudioPlayerProps {
  audioBase64?: string | null;
  audioUrl?: string | null;
  format?: string;
}

export const AudioPlayer: React.FC<AudioPlayerProps> = ({
  audioBase64,
  audioUrl,
  format = 'wav',
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const sourceUrl = audioUrl || (audioBase64 ? `data:audio/${format};base64,${audioBase64.replace(/^data:audio\/[a-z0-9]+;base64,/, '')}` : null);

  if (!sourceUrl) return <span className="text-slate-500 italic text-xs">No audio output available</span>;

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play().then(() => setIsPlaying(true)).catch(console.error);
    }
  };

  return (
    <div className="inline-flex items-center gap-2 bg-slate-800 border border-slate-700 px-3 py-1.5 rounded-lg text-xs">
      <audio
        ref={audioRef}
        src={sourceUrl}
        onEnded={() => setIsPlaying(false)}
        onPause={() => setIsPlaying(false)}
      />
      <button
        onClick={togglePlay}
        className="p-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded-full transition"
        title={isPlaying ? "Pause audio" : "Play audio"}
      >
        {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
      </button>
      <div className="flex items-center gap-1 text-slate-300 font-mono text-[11px]">
        <Volume2 className="w-3.5 h-3.5 text-indigo-400" />
        <span>Audio ({format.toUpperCase()})</span>
      </div>
    </div>
  );
};
