"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import type { SimliClient as SimliClientType } from "simli-client";
import { SIMLI_FACE_ID } from "@/lib/constants";
import { apiFetch, readError } from "@/lib/client/api";

// Simli plays PCM16 mono at 16kHz: 32,000 bytes per second of speech.
const SIMLI_BYTES_PER_SECOND = 32000;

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

export function useSimliAvatar() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isAvatarSpeaking, setIsAvatarSpeaking] = useState(false);

  const simliClientRef = useRef<SimliClientType | null>(null);
  // A client whose start() is still in flight, so disconnect() can stop it too.
  const pendingClientRef = useRef<SimliClientType | null>(null);
  const connectingRef = useRef(false);
  // Bumped by disconnect(); an in-flight connect() that sees a new value gives up.
  const generationRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const onSilentRef = useRef<(() => void) | null>(null);

  /** Connects the avatar. Resolves with an error message if it couldn't. */
  const connect = useCallback(async (): Promise<string | null> => {
    if (simliClientRef.current || connectingRef.current) return null;
    if (!videoRef.current || !audioRef.current) return null;

    connectingRef.current = true;
    const generation = generationRef.current;
    const cancelled = () => generation !== generationRef.current;

    try {
      const { SimliClient, LogLevel } = await import("simli-client");
      if (cancelled()) return null;

      const tokenRes = await apiFetch("/api/simli/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ faceId: SIMLI_FACE_ID }),
      });
      if (cancelled()) return null;
      if (!tokenRes.ok) return await readError(tokenRes, "Couldn't connect to Linda's video");

      const { session_token } = await tokenRes.json();
      if (cancelled() || !videoRef.current || !audioRef.current) return null;

      const client = new SimliClient(
        session_token,
        videoRef.current,
        audioRef.current,
        null,
        process.env.NODE_ENV === "development" ? LogLevel.INFO : LogLevel.ERROR,
        "livekit"
      );

      client.on("start", () => {
        if (!cancelled()) setIsConnected(true);
      });
      client.on("silent", () => onSilentRef.current?.());
      client.on("error", () => {
        console.error("Simli connection error");
        if (!cancelled()) setIsConnected(false);
      });
      client.on("stop", () => {
        if (!cancelled()) setIsConnected(false);
      });

      pendingClientRef.current = client;
      await client.start();
      pendingClientRef.current = null;

      if (cancelled()) {
        // disconnect() ran while we were starting
        client.stop().catch(() => {});
        return null;
      }
      simliClientRef.current = client;

      // Send silence buffer to initialize the avatar face
      client.sendAudioData(new Uint8Array(6000));
      return null;
    } catch (err) {
      if (cancelled()) return null;
      console.error("Simli connect error:", err);
      return "Couldn't connect to Linda's video";
    } finally {
      if (!cancelled()) {
        connectingRef.current = false;
        pendingClientRef.current = null;
      }
    }
  }, []);

  const disconnect = useCallback(() => {
    generationRef.current++;
    connectingRef.current = false;
    abortRef.current?.abort();
    abortRef.current = null;
    for (const client of [simliClientRef.current, pendingClientRef.current]) {
      client?.stop().catch(() => {});
    }
    simliClientRef.current = null;
    pendingClientRef.current = null;
    setIsConnected(false);
    setIsAvatarSpeaking(false);
  }, []);

  /** Sends 24kHz PCM16 to Simli; returns the number of 16kHz bytes sent. */
  const sendAudio = useCallback((pcm24kHz: Uint8Array): number => {
    if (!simliClientRef.current) return 0;
    const int16Input = new Int16Array(pcm24kHz.buffer, pcm24kHz.byteOffset, pcm24kHz.byteLength / 2);
    const bytes = new Uint8Array(downsample24kTo16k(int16Input).buffer);
    simliClientRef.current.sendAudioData(bytes);
    return bytes.byteLength;
  }, []);

  /**
   * Streams TTS audio into the avatar. Resolves when Linda has finished speaking
   * (not when the download ends), when stopped, or on failure — with an error message if it failed.
   */
  const playTTS = useCallback(
    async (body: Record<string, unknown>): Promise<string | null> => {
      abortRef.current?.abort();
      const abortController = new AbortController();
      const { signal } = abortController;
      abortRef.current = abortController;
      setIsAvatarSpeaking(true);

      let bytesSent = 0;
      let firstSentAt = 0;
      const send = (chunk: Uint8Array) => {
        if (!firstSentAt) firstSentAt = Date.now();
        bytesSent += sendAudio(chunk);
      };

      try {
        const res = await apiFetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal,
        });
        if (!res.ok || !res.body) return await readError(res, "Couldn't play Linda's voice");

        const reader = res.body.getReader();
        let leftover = new Uint8Array(0);
        const CHUNK = 960;

        while (true) {
          const { done, value } = await reader.read();
          if (done || signal.aborted) break;

          const merged = new Uint8Array(leftover.length + value.length);
          merged.set(leftover);
          merged.set(value, leftover.length);

          let offset = 0;
          while (offset + CHUNK <= merged.length) {
            send(merged.slice(offset, offset + CHUNK));
            offset += CHUNK;
          }
          leftover = merged.slice(offset);
        }

        const evenLen = leftover.length - (leftover.length % 2);
        if (evenLen > 0 && !signal.aborted) send(leftover.slice(0, evenLen));

        if (bytesSent > 0 && !signal.aborted) {
          // Simli buffers and plays in real time. Wait for its "silent" event once the
          // audio should be done, capped at the audio length + 1.5s if that event never comes.
          const expectedEnd = firstSentAt + (bytesSent / SIMLI_BYTES_PER_SECOND) * 1000;
          await new Promise<void>((resolve) => {
            const onSilent = () => {
              if (Date.now() >= expectedEnd - 300) finish();
            };
            const finish = () => {
              clearTimeout(timer);
              if (onSilentRef.current === onSilent) onSilentRef.current = null;
              resolve();
            };
            const timer = setTimeout(finish, Math.max(0, expectedEnd - Date.now()) + 1500);
            onSilentRef.current = onSilent;
            signal.addEventListener("abort", finish, { once: true });
          });
        }
        return null;
      } catch (err) {
        if (signal.aborted) return null;
        console.error("Simli TTS stream error:", err);
        return "Couldn't play Linda's voice";
      } finally {
        // A newer playTTS() or stopTTS() owns the state now — don't clobber it.
        if (abortRef.current === abortController) {
          abortRef.current = null;
          setIsAvatarSpeaking(false);
        }
      }
    },
    [sendAudio]
  );

  const stopTTS = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    try {
      simliClientRef.current?.ClearBuffer();
    } catch {}
    setIsAvatarSpeaking(false);
  }, []);

  useEffect(() => disconnect, [disconnect]);

  return {
    videoRef,
    audioRef,
    isConnected,
    isAvatarSpeaking,
    connect,
    disconnect,
    playTTS,
    stopTTS,
  };
}
