"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import type { SimliClient as SimliClientType } from "simli-client";

// Simli requires PCM16 at 16kHz. Our TTS produces PCM16 at 24kHz.
function downsample24kTo16k(input: Int16Array): Int16Array {
  const ratio = 24000 / 16000;
  const outputLength = Math.floor(input.length / ratio);
  const output = new Int16Array(outputLength);

  for (let i = 0; i < outputLength; i++) {
    const srcIndex = i * ratio;
    const low = Math.floor(srcIndex);
    const high = Math.min(low + 1, input.length - 1);
    const frac = srcIndex - low;
    output[i] = Math.round(input[low] * (1 - frac) + input[high] * frac);
  }

  return output;
}

interface UseSimliAvatarOptions {
  faceId?: string;
}

interface UseSimliAvatarReturn {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  audioRef: React.RefObject<HTMLAudioElement | null>;
  isConnected: boolean;
  isAvatarSpeaking: boolean;
  connect: () => Promise<void>;
  disconnect: () => void;
  sendAudio: (pcm24kHz: Uint8Array) => void;
  playTTS: (body: Record<string, unknown>) => Promise<void>;
  stopTTS: () => void;
}

export function useSimliAvatar(
  options: UseSimliAvatarOptions = {}
): UseSimliAvatarReturn {
  const { faceId = "afdb6a3e-3939-40aa-92df-01604c23101c" } = options;

  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isAvatarSpeaking, setIsAvatarSpeaking] = useState(false);

  const simliClientRef = useRef<SimliClientType | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const connect = useCallback(async () => {
    if (simliClientRef.current) return;
    if (!videoRef.current || !audioRef.current) {
      console.error("Simli: video/audio refs not ready");
      return;
    }

    try {
      const { SimliClient } = await import("simli-client");

      const tokenRes = await fetch("/api/simli/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ faceId }),
      });

      if (!tokenRes.ok) {
        console.error("Failed to get Simli token");
        return;
      }

      const { session_token } = await tokenRes.json();

      const { LogLevel } = await import("simli-client");

      const simliClient = new SimliClient(
        session_token,
        videoRef.current,
        audioRef.current,
        null,
        LogLevel.INFO,
        "livekit"
      );

      simliClient.on("start", () => setIsConnected(true));
      simliClient.on("speaking", () => setIsAvatarSpeaking(true));
      simliClient.on("silent", () => setIsAvatarSpeaking(false));
      simliClient.on("error", () => {
        console.error("Simli connection error");
        setIsConnected(false);
      });
      simliClient.on("stop", () => setIsConnected(false));

      await simliClient.start();
      simliClientRef.current = simliClient;

      // Send silence buffer to initialize the avatar face
      const silence = new Uint8Array(6000).fill(0);
      simliClient.sendAudioData(silence);
    } catch (err) {
      console.error("Simli connect error:", err);
    }
  }, [faceId]);

  const disconnect = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    if (simliClientRef.current) {
      try {
        simliClientRef.current.stop();
      } catch {}
      simliClientRef.current = null;
    }
    setIsConnected(false);
    setIsAvatarSpeaking(false);
  }, []);

  const sendAudio = useCallback((pcm24kHz: Uint8Array) => {
    if (!simliClientRef.current) return;

    const int16Input = new Int16Array(
      pcm24kHz.buffer,
      pcm24kHz.byteOffset,
      pcm24kHz.byteLength / 2
    );
    const downsampled = downsample24kTo16k(int16Input);
    const bytes = new Uint8Array(downsampled.buffer);
    simliClientRef.current.sendAudioData(bytes);
  }, []);

  const playTTS = useCallback(
    async (body: Record<string, unknown>): Promise<void> => {
      if (abortRef.current) abortRef.current.abort();

      const abortController = new AbortController();
      abortRef.current = abortController;
      setIsAvatarSpeaking(true);

      try {
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: abortController.signal,
        });

        if (!res.ok || !res.body) {
          setIsAvatarSpeaking(false);
          return;
        }

        const reader = res.body.getReader();
        let leftover = new Uint8Array(0);

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (abortController.signal.aborted) break;

          const merged = new Uint8Array(leftover.length + value.length);
          merged.set(leftover);
          merged.set(value, leftover.length);

          const CHUNK = 960;
          let offset = 0;
          while (offset + CHUNK <= merged.length) {
            sendAudio(merged.slice(offset, offset + CHUNK));
            offset += CHUNK;
          }
          leftover = merged.slice(offset);
        }

        if (leftover.length >= 2) {
          const evenLen = leftover.length - (leftover.length % 2);
          if (evenLen > 0) sendAudio(leftover.slice(0, evenLen));
        }
      } catch (err) {
        if (!(err instanceof DOMException && err.name === "AbortError")) {
          console.error("Simli TTS stream error:", err);
        }
      } finally {
        setIsAvatarSpeaking(false);
      }
    },
    [sendAudio]
  );

  const stopTTS = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    if (simliClientRef.current) {
      try {
        simliClientRef.current.ClearBuffer();
      } catch {}
    }
    setIsAvatarSpeaking(false);
  }, []);

  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return {
    videoRef,
    audioRef,
    isConnected,
    isAvatarSpeaking,
    connect,
    disconnect,
    sendAudio,
    playTTS,
    stopTTS,
  };
}
