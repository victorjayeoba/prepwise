"use client";

import { useState, useRef, useCallback, useEffect } from "react";

const SAMPLE_RATE = 24000;
// ~200ms chunks at 24kHz, 2 bytes per sample (s16le)
const CHUNK_SAMPLES = 4800;
const CHUNK_BYTES = CHUNK_SAMPLES * 2;

export function useStreamingAudio() {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const resolveRef = useRef<(() => void) | null>(null);
  const lastSourceRef = useRef<AudioBufferSourceNode | null>(null);

  const scheduleChunk = useCallback((pcmBytes: Uint8Array) => {
    const ctx = audioContextRef.current;
    if (!ctx || ctx.state === "closed") return;

    // Convert s16le bytes to Float32
    const int16 = new Int16Array(
      pcmBytes.buffer,
      pcmBytes.byteOffset,
      pcmBytes.byteLength / 2
    );
    const float32 = new Float32Array(int16.length);
    for (let i = 0; i < int16.length; i++) {
      float32[i] = int16[i] / 32768;
    }

    const audioBuffer = ctx.createBuffer(1, float32.length, SAMPLE_RATE);
    audioBuffer.getChannelData(0).set(float32);

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);

    const startTime = Math.max(ctx.currentTime, nextStartTimeRef.current);
    source.start(startTime);
    nextStartTimeRef.current = startTime + audioBuffer.duration;
    lastSourceRef.current = source;
  }, []);

  const play = useCallback(
    async (url: string, body: Record<string, unknown>): Promise<void> => {
      // Stop any currently playing audio
      if (audioContextRef.current && audioContextRef.current.state !== "closed") {
        audioContextRef.current.close().catch(() => {});
      }
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }

      const abortController = new AbortController();
      abortControllerRef.current = abortController;

      const ctx = new AudioContext({ sampleRate: SAMPLE_RATE });
      audioContextRef.current = ctx;
      nextStartTimeRef.current = ctx.currentTime;
      lastSourceRef.current = null;
      setIsSpeaking(true);

      return new Promise<void>(async (resolve) => {
        resolveRef.current = resolve;

        try {
          const res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
            signal: abortController.signal,
          });

          if (!res.ok || !res.body) {
            setIsSpeaking(false);
            resolve();
            return;
          }

          const reader = res.body.getReader();
          let leftover = new Uint8Array(0);

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (abortController.signal.aborted) break;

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
          if (leftover.length >= 2) {
            const evenLen = leftover.length - (leftover.length % 2);
            if (evenLen > 0) {
              scheduleChunk(leftover.slice(0, evenLen));
            }
          }

          // Wait for all scheduled audio to finish
          if (ctx.state !== "closed") {
            const remaining = nextStartTimeRef.current - ctx.currentTime;
            if (remaining > 0) {
              await new Promise<void>((r) => setTimeout(r, remaining * 1000));
            }
          }
        } catch (err) {
          if (!(err instanceof DOMException && err.name === "AbortError")) {
            console.error("Streaming audio error:", err);
          }
        } finally {
          if (audioContextRef.current === ctx && ctx.state !== "closed") {
            ctx.close().catch(() => {});
          }
          setIsSpeaking(false);
          resolveRef.current = null;
          resolve();
        }
      });
    },
    [scheduleChunk]
  );

  const stop = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    if (audioContextRef.current && audioContextRef.current.state !== "closed") {
      audioContextRef.current.close().catch(() => {});
    }
    setIsSpeaking(false);
    if (resolveRef.current) {
      resolveRef.current();
      resolveRef.current = null;
    }
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      if (audioContextRef.current && audioContextRef.current.state !== "closed") {
        audioContextRef.current.close().catch(() => {});
      }
    };
  }, []);

  return { play, stop, isSpeaking };
}
