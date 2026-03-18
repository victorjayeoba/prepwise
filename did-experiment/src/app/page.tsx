"use client";

import React, { useState, useRef, useEffect } from "react";
import { Video, Mic, Send, PlugZap, Play, Square, Brain, MicOff, Settings, MessageSquare, Loader2 } from "lucide-react";

export default function Home() {
  const [apiKey, setApiKey] = useState("");
  const [agentId, setAgentId] = useState("");
  const [openAIKey, setOpenAIKey] = useState("");
  const [inputScript, setInputScript] = useState("");
  const [showConfig, setShowConfig] = useState(false);

  // Connection State
  const [connectionStatus, setConnectionStatus] = useState<"disconnected" | "connecting" | "connected">("disconnected");
  const [streamId, setStreamId] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);

  // AI & Speech State
  const [agentState, setAgentState] = useState<"idle" | "listening" | "thinking" | "speaking">("idle");
  const [chatHistory, setChatHistory] = useState<{role: 'user' | 'assistant', content: string}[]>([]);
  const recognitionRef = useRef<any>(null);
  const silenceTimerRef = useRef<any>(null);

  // Processing guard to prevent concurrent AI calls
  const isProcessingRef = useRef(false);
  const isRecognitionRunningRef = useRef(false);
  const agentStateRef = useRef(agentState);
  agentStateRef.current = agentState;

  // WebRTC Refs
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const dataChannelRef = useRef<RTCDataChannel | null>(null);

  useEffect(() => {
    // Initialize Speech Recognition
    if (typeof window !== 'undefined') {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = 'en-US';

        recognition.onstart = () => {
          isRecognitionRunningRef.current = true;
          setAgentState("listening");
        };

        recognition.onresult = (event: any) => {
          // Guard: skip if already processing a previous utterance
          if (isProcessingRef.current) {
            console.log("Skipping - already processing a request");
            return;
          }

          // Build full transcript from all results
          let finalTranscript = '';
          let interimTranscript = '';
          for (let i = 0; i < event.results.length; i++) {
            const result = event.results[i];
            if (result.isFinal) {
              finalTranscript += result[0].transcript;
            } else {
              interimTranscript += result[0].transcript;
            }
          }

          const currentText = finalTranscript || interimTranscript;
          console.log("Heard:", currentText, finalTranscript ? "(final)" : "(interim)");
          setInputScript(currentText);

          // Reset silence timer on every new speech input
          if (silenceTimerRef.current) {
            clearTimeout(silenceTimerRef.current);
          }

          // Wait 1.5s of silence after last speech before processing
          silenceTimerRef.current = setTimeout(() => {
            const textToSend = finalTranscript || interimTranscript;
            if (textToSend.trim() && !isProcessingRef.current) {
              console.log("Silence detected, sending:", textToSend);
              recognition.stop();
              setAgentState("thinking");
              handleAIInteraction(textToSend.trim());
            }
          }, 1500);
        };

        recognition.onend = () => {
          isRecognitionRunningRef.current = false;
          // Use ref to avoid stale closure
          if (agentStateRef.current === "listening") {
             setAgentState("idle");
          }
        };

        recognition.onerror = (event: any) => {
          console.error("Speech recognition error", event.error);
          setAgentState("idle");
        };

        recognitionRef.current = recognition;
      }
    }
  }, [openAIKey, apiKey, agentId, streamId, sessionId]); // Depend on these to ensure closure has latest values if needed, mostly for safety

  // Helper: Estimate speech duration
  const estimateDuration = (text: string) => {
    const words = text.split(/\s+/).length;
    // Avg speaking rate: 140 wpm ~ 2.3 words/sec
    const baseSeconds = Math.max(2, words / 2.3); 
    return baseSeconds * 1000; // ms
  };

  // AI Interaction Logic
  const handleAIInteraction = async (text: string) => {
    if (!openAIKey) {
      alert("Please enter your OpenAI API Key for the AI Interviewer.");
      setAgentState("idle");
      return;
    }

    // Prevent concurrent processing
    if (isProcessingRef.current) {
      console.log("Already processing, ignoring:", text);
      return;
    }
    isProcessingRef.current = true;

    // Add user message to history
    const newHistory = [...chatHistory, { role: 'user', content: text } as const];
    setChatHistory(newHistory);

    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: chatHistory,
          openAIKey
        })
      });

      const data = await res.json();
      if (data.error) throw new Error(data.error);

      const aiResponse = data.response;
      
      // Add AI response to history
      setChatHistory([...newHistory, { role: 'assistant', content: aiResponse }]);
      
      // Speak the response
      setAgentState("speaking");
      await handleSendScript(aiResponse);

      // Wait for estimated duration of the speech
      const duration = estimateDuration(aiResponse);
      console.log(`Waiting ${duration}ms for avatar to finish...`);
      
      await new Promise(r => setTimeout(r, duration));

      // Done processing - allow new interactions
      isProcessingRef.current = false;

      // Auto-restart listening
      if (connectionStatus === "connected") {
        console.log("Restarting microphone...");
        startListening();
      } else {
        setAgentState("idle");
      }

    } catch (err: any) {
      console.error("AI Error:", err);
      isProcessingRef.current = false;
      alert("AI Processing Failed: " + err.message);
      setAgentState("idle");
    }
  };

  const startListening = () => {
    if (!recognitionRef.current) {
      alert("Speech Recognition not supported.");
      return;
    }
    if (isRecognitionRunningRef.current) {
      console.log("Recognition already running, skipping start");
      return;
    }
    try {
      recognitionRef.current.start();
    } catch (e) {
      console.warn("Recognition start failed", e);
    }
  };

  const stopListening = () => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
    }
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    setAgentState("idle");
  };

  const toggleListening = () => {
    if (agentState === "listening") {
      stopListening();
    } else {
      startListening();
    }
  };

  // Initialize WebRTC and D-ID Stream
  const startStream = async () => {
    const trimmedApiKey = apiKey.trim();
    const trimmedAgentId = agentId.trim();

    if (!trimmedApiKey || !trimmedAgentId) {
      alert("Please provide API Key and Agent ID");
      return;
    }

    setConnectionStatus("connecting");

    try {
      // 1. Create D-ID Stream via proxy first to get config
      const createStreamRes = await fetch('/api/streams/create', {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          agentId: trimmedAgentId,
          apiKey: trimmedApiKey
        })
      });

      if (!createStreamRes.ok) throw new Error("Failed to create stream: " + await createStreamRes.text());

      const streamData = await createStreamRes.json();
      console.log("Stream created:", streamData);

      const { id: newStreamId, offer, ice_servers, session_id: newSessionId } = streamData;

      setStreamId(newStreamId);
      setSessionId(newSessionId);

      // 2. Create WebRTC Peer Connection with D-ID's ICE servers
      const pc = new RTCPeerConnection({
        iceServers: ice_servers || [
          { urls: "stun:stun.l.google.com:19302" }
        ],
        iceTransportPolicy: 'all', // Allow all candidates (P2P + Relay)
        bundlePolicy: 'max-bundle',
        rtcpMuxPolicy: 'require',
        iceCandidatePoolSize: 0
      });
      peerConnectionRef.current = pc;

      // Debugging connection state
      pc.onconnectionstatechange = () => {
        console.log("Connection State:", pc.connectionState);
        if (pc.connectionState === "connected") {
          setConnectionStatus("connected");
          // Optionally auto-start listening when connected?
          // startListening(); 
        } else if (pc.connectionState === "disconnected" || pc.connectionState === "failed") {
          setConnectionStatus("disconnected");
          setAgentState("idle");
          console.error("Connection failed. ICE Connection State:", pc.iceConnectionState);
        }
      };

      pc.oniceconnectionstatechange = () => {
        console.log("ICE Connection State:", pc.iceConnectionState);
      };

      // Create Data Channel for sending text
      const dataChannel = pc.createDataChannel("janus-message");
      dataChannelRef.current = dataChannel;

      // Handle tracks (video/audio from D-ID)
      pc.ontrack = (event) => {
        console.log("Track received:", event.track.kind);
        if (!videoRef.current) return;
        
        // Robust srcObject assignment
        const srcObject = event.streams[0] || new MediaStream([event.track]);
        videoRef.current.srcObject = srcObject;
        
        // Force playback just in case
        if (videoRef.current.paused) {
          videoRef.current.play().catch(e => console.error("Video play failed", e));
        }
      };

      // Ensure we can receive video
      pc.addTransceiver("video", { direction: "recvonly" });
      pc.addTransceiver("audio", { direction: "recvonly" });

      // 3. ICE Handling
      pc.onicecandidate = async (event) => {
        if (event.candidate) {
          await fetch('/api/streams/ice', {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              agentId: trimmedAgentId,
              streamId: newStreamId,
              apiKey: trimmedApiKey,
              candidate: event.candidate,
              session_id: newSessionId
            })
          });
        }
      };

      // 4. Remote Description
      await pc.setRemoteDescription(new RTCSessionDescription(offer));

      // 5. Create Answer
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      // Wait for ICE gathering
      await new Promise<void>((resolve) => {
        if (pc.iceGatheringState === 'complete') {
          resolve();
          return;
        }
        const checkState = () => {
          if (pc.iceGatheringState === 'complete') {
            pc.removeEventListener('icegatheringstatechange', checkState);
            resolve();
          }
        };
        pc.addEventListener('icegatheringstatechange', checkState);
        setTimeout(() => {
          pc.removeEventListener('icegatheringstatechange', checkState);
          resolve();
        }, 1000);
      });

      // 6. Send Answer
      const finalSdp = pc.localDescription || answer;
      const sdpRes = await fetch('/api/streams/sdp', {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agentId: trimmedAgentId,
          streamId: newStreamId,
          apiKey: trimmedApiKey,
          answer: { type: "answer", sdp: finalSdp.sdp },
          session_id: newSessionId
        })
      });

      if (!sdpRes.ok) throw new Error("Failed to send SDP: " + await sdpRes.text());

    } catch (err: any) {
      console.error(err);
      alert("Error starting stream: " + err.message);
      setConnectionStatus("disconnected");
      setAgentState("idle");
    }
  };

  const closeStream = async () => {
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
      peerConnectionRef.current = null;
    }
    if (streamId && agentId && apiKey) {
      try {
        await fetch('/api/streams/delete', {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            agentId: agentId.trim(),
            streamId,
            apiKey: apiKey.trim()
          })
        });
      } catch (e) { console.warn("Failed to close stream on server", e) }
    }
    setConnectionStatus("disconnected");
    setStreamId(null);
    setSessionId(null);
    setAgentState("idle");
  };

  // Send full text to D-ID in a single API call (no chunking)
  const handleSendScript = async (textToSend?: string) => {
    const text = textToSend || inputScript;
    if (!text) return;

    const trimmedApiKey = apiKey.trim();
    const trimmedAgentId = agentId.trim();

    try {
      const res = await fetch('/api/streams/chat', {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agentId: trimmedAgentId,
          streamId: streamId,
          apiKey: trimmedApiKey,
          session_id: sessionId,
          script: {
            type: "text",
            input: text,
            provider: { type: "microsoft", voice_id: "en-US-JennyNeural" }
          }
        })
      });

      if (res.status === 402) {
        alert("Insufficient Credits!");
        return;
      }
      if (!res.ok) throw new Error("API Error: " + res.status);

    } catch (e) {
      console.error("Failed to send text", e);
    }
  };

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="logo">
          <PlugZap size={24} /> <span>AI Interviewer</span>
        </div>
        <div className="header-controls">
          <div className={`status-badge status-${connectionStatus}`}>
            {connectionStatus}
          </div>
          <button className="icon-btn" onClick={() => setShowConfig(!showConfig)} title="Settings">
            <Settings size={20} />
          </button>
        </div>
      </header>

      {showConfig && (
        <div className="config-panel">
          <h3>Configuration</h3>
          <div className="input-group">
            <label>D-ID API Key</label>
            <input
              type="password"
              placeholder="Your D-ID API Key"
              value={apiKey}
              onChange={e => setApiKey(e.target.value)}
            />
          </div>
          <div className="input-group">
            <label>Agent ID</label>
            <input
              type="text"
              placeholder="agt_..."
              value={agentId}
              onChange={e => setAgentId(e.target.value)}
            />
          </div>
          <div className="input-group">
            <label>OpenAI Key</label>
            <input
              type="password"
              placeholder="sk-..."
              value={openAIKey}
              onChange={e => setOpenAIKey(e.target.value)}
            />
          </div>
        </div>
      )}

      <main className="main-stage">
        {/* Video Stage - Center Top */}
        <div className="video-stage">
          <div className="video-wrapper">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted={false} 
              className={connectionStatus === "connected" ? "video-active" : "video-inactive"}
            />
            {connectionStatus !== "connected" && (
              <div className="video-placeholder">
                <div className="placeholder-content">
                  <div className="avatar-circle">
                    <Video size={40} />
                  </div>
                  <p>Ready to Interview</p>
                </div>
              </div>
            )}
            
            {/* Status Overlay */}
            {connectionStatus === "connected" && (
              <div className={`agent-status ${agentState}`}>
                {agentState === 'listening' && <><Mic size={16} /> Listening...</>}
                {agentState === 'thinking' && <><Loader2 size={16} className="spin" /> Thinking...</>}
                {agentState === 'speaking' && <><MessageSquare size={16} /> Speaking...</>}
                {agentState === 'idle' && "Idle"}
              </div>
            )}
          </div>
        </div>

        {/* Primary Controls - Below Video */}
        <div className="control-bar">
          {connectionStatus === "connected" ? (
            <>
              <button 
                onClick={toggleListening} 
                className={`control-btn ${agentState === 'listening' ? "listening" : ""}`}
                title="Toggle Microphone"
              >
                {agentState === 'listening' ? <MicOff size={24} /> : <Mic size={24} />}
                <span>{agentState === 'listening' ? "Stop Listening" : "Start Speaking"}</span>
              </button>
              
              <button onClick={closeStream} className="control-btn hangup">
                <Square size={24} fill="currentColor" />
                <span>End</span>
              </button>
            </>
          ) : (
            <button onClick={startStream} disabled={connectionStatus === "connecting"} className="control-btn start">
              <Play size={24} fill="currentColor" />
              <span>Start Interview</span>
            </button>
          )}
        </div>

        {/* Secondary Content - Chat Transcript */}
        <div className="transcript-section">
          <div className="transcript-header">
            <MessageSquare size={16} /> <span>Live Transcript</span>
          </div>
          <div className="transcript-content">
            {chatHistory.length === 0 ? (
              <p className="empty-state">Conversation will appear here...</p>
            ) : (
              chatHistory.map((msg, i) => (
                <div key={i} className={`message ${msg.role}`}>
                  <div className="message-bubble">
                    {msg.content}
                  </div>
                </div>
              ))
            )}
          </div>
          
          {/* Manual Input Fallback */}
          {connectionStatus === "connected" && (
             <div className="manual-input">
                <input 
                  type="text" 
                  placeholder="Type a response manually..." 
                  value={inputScript}
                  onChange={(e) => setInputScript(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAIInteraction(inputScript)}
                />
                <button onClick={() => handleAIInteraction(inputScript)} className="send-btn">
                  <Send size={16} />
                </button>
             </div>
          )}
        </div>
      </main>
    </div>
  );
}
