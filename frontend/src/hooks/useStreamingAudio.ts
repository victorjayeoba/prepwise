"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { apiFetch, readError } from "@/lib/client/api";

const SAMPLE_RATE = 24000;
// ~200ms chunks at 24kHz, 2 bytes per sample (s16le)
const CHUNK_SAMPLES = 4800;
const CHUNK_BYTES = CHUNK_SAMPLES * 2;

export function useStreamingAudio() {
  const [isSpeaking, setIsSpeaking] = useState(false);
  // The browser blocked autoplay (e.g. after a page refresh): call unblock() from a click.
  const [isBlocked, setIsBlocked] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  /**
   * Streams PCM16 audio from `url` and plays it. Resolves when playback ends, is
   * stopped, or fails — never hangs on an error. Resolves with an error message on failure.
   */
  const play = useCallback(
    async (url: string, body: Record<string, unknown>): Promise<string | null> => {
      // Stop any currently playing audio
      abortControllerRef.current?.abort();
      audioContextRef.current?.close().catch(() => {});

      const abortController = new AbortController();
      const { signal } = abortController;
      abortControllerRef.current = abortController;

      const ctx = new AudioContext({ sampleRate: SAMPLE_RATE });
      audioContextRef.current = ctx;
      ctx.onstatechange = () => {
        if (audioContextRef.current === ctx && ctx.state === "running") setIsBlocked(false);
      };
      // Not awaited: without a user gesture this promise stays pending until unblock().
      ctx.resume().catch(() => {});
      // ponytail: browsers fire no "autoplay blocked" event; still suspended after 500ms means blocked.
      setTimeout(() => {
        if (audioContextRef.current === ctx && ctx.state === "suspended") setIsBlocked(true);
      }, 500);
      setIsSpeaking(true);

      let nextStartTime = 0;
      let lastSource: AudioBufferSourceNode | null = null;

      const scheduleChunk = (pcmBytes: Uint8Array) => {
        if (ctx.state === "closed") return;
        // Convert s16le bytes to Float32
        const int16 = new Int16Array(pcmBytes.buffer, pcmBytes.byteOffset, pcmBytes.byteLength / 2);
        const audioBuffer = ctx.createBuffer(1, int16.length, SAMPLE_RATE);
        const channel = audioBuffer.getChannelData(0);
        for (let i = 0; i < int16.length; i++) channel[i] = int16[i] / 32768;

        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(ctx.destination);
        const startTime = Math.max(ctx.currentTime, nextStartTime);
        source.start(startTime);
        nextStartTime = startTime + audioBuffer.duration;
        lastSource = source;
      };

      try {
        const res = await apiFetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal,
        });
        if (!res.ok || !res.body) return await readError(res, "Couldn't play Linda's voice");

        const reader = res.body.getReader();
        let leftover = new Uint8Array(0);

        while (true) {
          const { done, value } = await reader.read();
          if (done || signal.aborted) break;

          // Merge leftover + new data
          const merged = new Uint8Array(leftover.length + value.length);
          merged.set(leftover);
          merged.set(value, leftover.length);

          let offset = 0;
          while (offset + CHUNK_BYTES <= merged.length) {
            scheduleChunk(merged.slice(offset, offset + CHUNK_BYTES));
            offset += CHUNK_BYTES;
          }
          leftover = merged.slice(offset);
        }

        // Schedule remaining bytes (must be even for s16le)
        const evenLen = leftover.length - (leftover.length % 2);
        if (evenLen > 0 && !signal.aborted) scheduleChunk(leftover.slice(0, evenLen));

        // Wait for the last chunk to finish playing (or for stop()/a newer play())
        const last = lastSource as AudioBufferSourceNode | null;
        if (last && !signal.aborted) {
          await new Promise<void>((resolve) => {
            last.onended = () => resolve();
            signal.addEventListener("abort", () => resolve(), { once: true });
          });
        }
        return null;
      } catch (err) {
        if (signal.aborted) return null;
        console.error("Streaming audio error:", err);
        return "Couldn't play Linda's voice";
      } finally {
        if (ctx.state !== "closed") ctx.close().catch(() => {});
        // A newer play() or stop() owns the state now — don't clobber it.
        if (abortControllerRef.current === abortController) {
          abortControllerRef.current = null;
          setIsSpeaking(false);
          setIsBlocked(false);
        }
      }
    },
    []
  );

  const stop = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    audioContextRef.current?.close().catch(() => {});
    setIsSpeaking(false);
    setIsBlocked(false);
  }, []);

  /** Resume playback that autoplay policy blocked. Must be called from a user gesture. */
  const unblock = useCallback(() => {
    audioContextRef.current?.resume().catch(() => {});
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      audioContextRef.current?.close().catch(() => {});
    };
  }, []);

  return { play, stop, unblock, isSpeaking, isBlocked };
}
