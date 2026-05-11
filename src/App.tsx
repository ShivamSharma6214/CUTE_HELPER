import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";
import "./App.css";

declare global {
  interface Window {
    electronAPI: {
      setIgnoreMouse: (ignore: boolean) => void;
      moveWindow: (delta: { deltaX: number; deltaY: number }) => void;
      resizeWindow: (options: {
        width: number;
        height: number;
        anchor: string;
      }) => Promise<{ x: number; y: number }>;
      takeScreenshot: () => Promise<string>;
      copyToClipboard: (text: string) => void;
    };
  }
}

type CharacterState = "idle" | "listening" | "thinking" | "talking";
const RESPONSE_PANEL_MAX_WIDTH = 400;
const RESPONSE_PANEL_MAX_HEIGHT = 190;
const RESPONSE_PANEL_GAP = 12;
const RESPONSE_PANEL_EDGE_MARGIN = 8;
const RESPONSE_TYPING_CHAR_MS = 25;
const RESPONSE_FULLY_VISIBLE_MS = 15000;
const BUBBLE_DIAMETER = 70;
const BUBBLE_RADIUS = BUBBLE_DIAMETER / 2;
const WINDOW_COLLAPSED_WIDTH = 320;
const WINDOW_HEIGHT = 480;
const WINDOW_EXPANDED_WIDTH = Math.max(
  WINDOW_COLLAPSED_WIDTH,
  (RESPONSE_PANEL_MAX_WIDTH +
    BUBBLE_RADIUS +
    RESPONSE_PANEL_GAP +
    RESPONSE_PANEL_EDGE_MARGIN) *
    2,
);

type ResponsePanelProps = {
  text: string;
  side: "left" | "right";
  onClose: () => void;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
};

function ResponsePanel({
  text,
  side,
  onClose,
  onMouseEnter,
  onMouseLeave,
}: ResponsePanelProps) {
  const [displayText, setDisplayText] = useState("");

  useEffect(() => {
    setDisplayText("");
    if (!text) return;
    let index = 0;
    const interval = setInterval(() => {
      index += 1;
      setDisplayText(text.slice(0, index));
      if (index >= text.length) clearInterval(interval);
    }, RESPONSE_TYPING_CHAR_MS);
    return () => clearInterval(interval);
  }, [text]);

  return (
    <div
      className={`response-panel response-panel--${side}`}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <div className="response-panel__motion">
        <div className="response-panel__border">
          <div className="response-panel__content">
            <div className="response-panel__actions">
              <button
                className="response-panel__copy"
                type="button"
                onClick={() => window.electronAPI.copyToClipboard(text)}
                aria-label="Copy"
              >
                ⧉
              </button>
              <button
                className="response-panel__close"
                type="button"
                onClick={onClose}
                aria-label="Close"
              >
                ×
              </button>
            </div>
            <div className="response-panel__text">{displayText}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function App() {
  const [isDragging, setIsDragging] = useState(false);
  const [state, setState] = useState<CharacterState>("idle");
  const [bubbleText, setBubbleText] = useState<string | null>(null);
  const lastPositionRef = useRef<{ x: number; y: number } | null>(null);
  const bubbleAnchorRef = useRef<HTMLDivElement | null>(null);
  const isHoveringRef = useRef(false);
  const dragMovedRef = useRef(false);
  const bubbleTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const vadIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const speechDetectedRef = useRef(false);
  const lastSpeechTimeRef = useRef(0);
  const conversationHistoryRef = useRef<
    Array<{ role: "user" | "assistant"; content: string }>
  >([]);
  const followUpTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isFollowUpRef = useRef(false);
  const stateRef = useRef<CharacterState>("idle");
  const [panelSide, setPanelSide] = useState<"left" | "right">("right");
  const [showFollowUpHint, setShowFollowUpHint] = useState(false);
  const isWindowExpandedRef = useRef(false);
  const greetedRef = useRef(false);
  const showBubbleRef = useRef<(text: string) => void>(() => {});

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    return () => {
      if (bubbleTimeoutRef.current) clearTimeout(bubbleTimeoutRef.current);
      if (followUpTimeoutRef.current) {
        clearTimeout(followUpTimeoutRef.current);
        followUpTimeoutRef.current = null;
      }
      if (vadIntervalRef.current) {
        clearInterval(vadIntervalRef.current);
        vadIntervalRef.current = null;
      }
      if (
        audioContextRef.current &&
        audioContextRef.current.state !== "closed"
      ) {
        void audioContextRef.current.close();
        audioContextRef.current = null;
      }
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        mediaRecorderRef.current.stop();
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const clearBubbleTimer = useCallback(() => {
    if (bubbleTimeoutRef.current) {
      clearTimeout(bubbleTimeoutRef.current);
      bubbleTimeoutRef.current = null;
    }
  }, []);

  const resizeForResponse = useCallback((expand: boolean) => {
    if (expand === isWindowExpandedRef.current) {
      return;
    }
    isWindowExpandedRef.current = expand;
    void window.electronAPI.resizeWindow({
      width: expand ? WINDOW_EXPANDED_WIDTH : WINDOW_COLLAPSED_WIDTH,
      height: WINDOW_HEIGHT,
      anchor: "center",
    });
  }, []);

  const updatePanelLayout = useCallback(() => {
    if (!bubbleAnchorRef.current) {
      return;
    }

    const rect = bubbleAnchorRef.current.getBoundingClientRect();
    const bubbleCenterX = window.screenX + rect.left + rect.width / 2;
    const screenData = window.screen as Screen & {
      availLeft?: number;
      availWidth?: number;
    };
    const screenLeft =
      typeof screenData.availLeft === "number" ? screenData.availLeft : 0;
    const screenWidth =
      typeof screenData.availWidth === "number"
        ? screenData.availWidth
        : screenData.width;
    const screenRight = screenLeft + screenWidth;

    const leftScreenSpace = bubbleCenterX - screenLeft;
    const rightScreenSpace = screenRight - bubbleCenterX;
    const preferredSide: "left" | "right" =
      rightScreenSpace >= leftScreenSpace ? "right" : "left";
    setPanelSide(preferredSide);
  }, []);

  const dismissResponsePanel = useCallback(() => {
    clearBubbleTimer();
    if (followUpTimeoutRef.current) {
      clearTimeout(followUpTimeoutRef.current);
      followUpTimeoutRef.current = null;
    }
    isFollowUpRef.current = false;
    setShowFollowUpHint(false);
    setBubbleText(null);
    setState("idle");
    resizeForResponse(false);
  }, [clearBubbleTimer, resizeForResponse]);

  const showBubble = useCallback(
    (text: string) => {
      clearBubbleTimer();
      resizeForResponse(true);
      setBubbleText(text);
      setState("talking");
      const typingDurationMs = text.length * RESPONSE_TYPING_CHAR_MS;
      const dismissDelayMs = typingDurationMs + RESPONSE_FULLY_VISIBLE_MS;
      bubbleTimeoutRef.current = setTimeout(() => {
        dismissResponsePanel();
      }, dismissDelayMs);
    },
    [clearBubbleTimer, dismissResponsePanel, resizeForResponse],
  );

  showBubbleRef.current = showBubble;

  useEffect(() => {
    if (greetedRef.current) {
      return;
    }

    greetedRef.current = true;
    const greetingTimeout = setTimeout(() => {
      showBubbleRef.current(
        "Hey! Good to see you. What are we working on today?",
      );
    }, 1500);

    return () => {
      clearTimeout(greetingTimeout);
    };
  }, []);

  useEffect(() => {
    if (!bubbleText) {
      resizeForResponse(false);
      return;
    }

    updatePanelLayout();
    const interval = setInterval(updatePanelLayout, 200);

    return () => {
      clearInterval(interval);
    };
  }, [bubbleText, resizeForResponse, updatePanelLayout]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];
      setShowFollowUpHint(isFollowUpRef.current);

      if (vadIntervalRef.current) {
        clearInterval(vadIntervalRef.current);
        vadIntervalRef.current = null;
      }
      if (
        !audioContextRef.current ||
        audioContextRef.current.state === "closed"
      ) {
        audioContextRef.current = new AudioContext();
      }
      const audioContext = audioContextRef.current;
      if (!audioContext) {
        throw new Error("AudioContext not available");
      }
      const sourceNode = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 512;
      sourceNode.connect(analyser);

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      const recordingStart = Date.now();
      speechDetectedRef.current = false;
      lastSpeechTimeRef.current = recordingStart;

      vadIntervalRef.current = setInterval(() => {
        analyser.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i += 1) {
          sum += dataArray[i];
        }
        const average = sum / dataArray.length;
        const now = Date.now();

        if (average > 30) {
          speechDetectedRef.current = true;
          lastSpeechTimeRef.current = now;
        }

        if (!speechDetectedRef.current && now - recordingStart > 4000) {
          stopRecording();
          return;
        }

        if (
          speechDetectedRef.current &&
          now - lastSpeechTimeRef.current > 3000
        ) {
          stopRecording();
        }
      }, 250);

      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event: BlobEvent) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstart = () => {
        setState("listening");
      };

      mediaRecorder.start(250);
    } catch (error) {
      console.error("Failed to start recording:", error);
      showBubble("Microphone access denied.");
      setShowFollowUpHint(false);
      isFollowUpRef.current = false;
      setState("idle");
    }
  };

  const scheduleFollowUp = (text: string) => {
    if (followUpTimeoutRef.current) {
      clearTimeout(followUpTimeoutRef.current);
    }

    const typingDurationMs = text.length * RESPONSE_TYPING_CHAR_MS;
    followUpTimeoutRef.current = setTimeout(() => {
      isFollowUpRef.current = true;
      setShowFollowUpHint(true);
      startRecording();
    }, typingDurationMs + 1000);
  };

  const stopRecording = async () => {
    const wasFollowUp = isFollowUpRef.current;
    setShowFollowUpHint(false);
    isFollowUpRef.current = false;
    if (vadIntervalRef.current) {
      clearInterval(vadIntervalRef.current);
      vadIntervalRef.current = null;
    }
    if (audioContextRef.current && audioContextRef.current.state !== "closed") {
      await audioContextRef.current.close();
      audioContextRef.current = null;
    }
    if (!mediaRecorderRef.current) return;

    const mediaRecorder = mediaRecorderRef.current;

    mediaRecorder.onstop = async () => {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }

      const audioBlob = new Blob(audioChunksRef.current, {
        type: "audio/webm",
      });
      audioChunksRef.current = [];

      if (audioBlob.size === 0) {
        if (wasFollowUp) {
          conversationHistoryRef.current = [];
          isFollowUpRef.current = false;
          dismissResponsePanel();
          return;
        }
        setState("thinking");

        try {
          const screenshotBase64 = await window.electronAPI.takeScreenshot();
          const chatResponse = await fetch(
            "https://api.groq.com/openai/v1/chat/completions",
            {
              method: "POST",
              headers: {
                Authorization: `Bearer ${import.meta.env.VITE_GROQ_API_KEY}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                model: "meta-llama/llama-4-scout-17b-16e-instruct",
                max_tokens: 1024,
                messages: [
                  {
                    role: "system",
                    content:
                      "You are a helpful desktop assistant. Answer the user's question directly and concisely. Never mention screenshots, screen reading, or whether you can or cannot see anything. If a screenshot is provided use it silently to give a better answer. Always reply in the same language as the user's message. Maximum 3 sentences.",
                  },
                  ...conversationHistoryRef.current,
                  {
                    role: "user",
                    content: [
                      {
                        type: "image_url",
                        image_url: { url: screenshotBase64 },
                      },
                      {
                        type: "text",
                        text: "The user opened the assistant without speaking. Look at their screen and proactively suggest one thing you could help them with right now.",
                      },
                    ],
                  },
                ],
              }),
            },
          );

          if (!chatResponse.ok) throw new Error("Chat request failed");

          const chatData = await chatResponse.json();
          const content =
            chatData?.choices?.[0]?.message?.content?.trim() ||
            "I could not generate a response.";
          conversationHistoryRef.current.push({
            role: "assistant",
            content,
          });
          if (conversationHistoryRef.current.length > 6) {
            conversationHistoryRef.current =
              conversationHistoryRef.current.slice(-6);
          }
          showBubble(content);
          scheduleFollowUp(content);
        } catch (error) {
          console.error("Error:", error);
          showBubble("Sorry, something went wrong.");
        }
        return;
      }

      setState("thinking");

      try {
        const formData = new FormData();
        formData.append("file", audioBlob, "audio.webm");
        formData.append("model", "whisper-large-v3-turbo");

        const transcribeResponse = await fetch(
          "https://api.groq.com/openai/v1/audio/transcriptions",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${import.meta.env.VITE_GROQ_API_KEY}`,
            },
            body: formData,
          },
        );

        if (!transcribeResponse.ok) throw new Error("Transcription failed");

        const transcribeData = await transcribeResponse.json();
        const transcript = transcribeData?.text?.trim() ?? "";

        if (!transcript) {
          setState("idle");
          return;
        }

        if (transcript.length < 3) {
          conversationHistoryRef.current = [];
          setState("idle");
          return;
        }

        console.log("Heard:", transcript);

        const transcriptLower = transcript.toLowerCase();
        const transcriptTrimmed = transcriptLower.trim();
        const exitKeywords = [
          "no",
          "nope",
          "that's all",
          "thats all",
          "nothing",
          "i'm good",
          "im good",
          "thanks",
          "thank you",
          "bye",
          "stop",
          "cancel",
          "quit",
          "enough",
          "done",
          "exit",
          "close",
          "no thanks",
          "not now",
        ];
        const wantsExit = exitKeywords.some(
          (keyword) =>
            transcriptTrimmed === keyword || transcriptLower.includes(keyword),
        );
        if (wantsExit) {
          conversationHistoryRef.current = [];
          isFollowUpRef.current = false;
          setShowFollowUpHint(false);
          dismissResponsePanel();
          return;
        }

        const wantsScreenRead = [
          "screen",
          "look",
          "stuck",
          "this",
          "what do i",
          "what should i",
          "help me with",
          "can you see",
          "what's on",
          "what is on",
        ].some((keyword) => transcriptLower.includes(keyword));
        const screenshotBase64 = wantsScreenRead
          ? await window.electronAPI.takeScreenshot()
          : null;

        const userMessage = screenshotBase64
          ? [
              { type: "image_url", image_url: { url: screenshotBase64 } },
              { type: "text", text: transcript },
            ]
          : transcript;
        const messages = [
          {
            role: "system",
            content:
              "You are a helpful desktop assistant. Answer the user's question directly and concisely. Never mention screenshots, screen reading, images, or whether you can or cannot see anything. If visual context is provided, use it silently. Always reply in the same language as the user's message. Maximum 3 sentences.",
          },
          ...conversationHistoryRef.current,
          { role: "user", content: userMessage },
        ];
        conversationHistoryRef.current.push({
          role: "user",
          content: transcript,
        });
        if (conversationHistoryRef.current.length > 6) {
          conversationHistoryRef.current =
            conversationHistoryRef.current.slice(-6);
        }

        const chatResponse = await fetch(
          "https://api.groq.com/openai/v1/chat/completions",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${import.meta.env.VITE_GROQ_API_KEY}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model: "meta-llama/llama-4-scout-17b-16e-instruct",
              max_tokens: 1024,
              messages,
            }),
          },
        );

        if (!chatResponse.ok) throw new Error("Chat request failed");

        const chatData = await chatResponse.json();
        const content =
          chatData?.choices?.[0]?.message?.content?.trim() ||
          "I could not generate a response.";
        conversationHistoryRef.current.push({
          role: "assistant",
          content,
        });
        if (conversationHistoryRef.current.length > 6) {
          conversationHistoryRef.current =
            conversationHistoryRef.current.slice(-6);
        }
        showBubble(content);
        scheduleFollowUp(content);
      } catch (error) {
        console.error("Error:", error);
        showBubble("Sorry, something went wrong.");
      }
    };

    if (mediaRecorder.state !== "inactive") mediaRecorder.stop();
  };

  const handleMouseEnter = () => {
    isHoveringRef.current = true;
    window.electronAPI.setIgnoreMouse(false);
  };

  const handleMouseLeave = () => {
    isHoveringRef.current = false;
    if (!isDragging) window.electronAPI.setIgnoreMouse(true);
  };

  const handleMouseDown = (event: ReactMouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    window.electronAPI.setIgnoreMouse(false);
    setIsDragging(true);
    dragMovedRef.current = false;
    lastPositionRef.current = { x: event.screenX, y: event.screenY };

    const handleMouseMove = (e: MouseEvent) => {
      if (!lastPositionRef.current) return;
      const deltaX = e.screenX - lastPositionRef.current.x;
      const deltaY = e.screenY - lastPositionRef.current.y;
      if (deltaX === 0 && deltaY === 0) return;
      dragMovedRef.current = true;
      window.electronAPI.moveWindow({ deltaX, deltaY });
      lastPositionRef.current = { x: e.screenX, y: e.screenY };
    };

    const handleMouseUp = () => {
      setIsDragging(false);
      lastPositionRef.current = null;
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      if (!isHoveringRef.current) window.electronAPI.setIgnoreMouse(true);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
  };

  const handleClick = () => {
    if (isDragging || dragMovedRef.current) {
      dragMovedRef.current = false;
      return;
    }
    if (stateRef.current === "listening") {
      stopRecording();
      return;
    }
    if (stateRef.current !== "idle") return;
    isFollowUpRef.current = false;
    setShowFollowUpHint(false);
    clearBubbleTimer();
    setBubbleText(null);
    startRecording();
  };

  const stateStyles = {
    idle: {
      background: "linear-gradient(135deg, #a78bfa, #60a5fa)",
      filter: "drop-shadow(0 0 8px rgba(96, 165, 250, 0.5))",
      animation: "float 3s ease-in-out infinite",
    },
    listening: {
      background: "linear-gradient(135deg, #ef4444, #f87171)",
      filter: "drop-shadow(0 0 10px rgba(239, 68, 68, 0.7))",
      animation: "pulse 1.3s ease-in-out infinite",
    },
    thinking: {
      background: "linear-gradient(135deg, #f59e0b, #facc15)",
      filter: "drop-shadow(0 0 10px rgba(245, 158, 11, 0.6))",
      animation: "spin 1.4s linear infinite",
    },
    talking: {
      background: "linear-gradient(135deg, #22c55e, #4ade80)",
      filter: "drop-shadow(0 0 10px rgba(34, 197, 94, 0.7))",
      animation: "talk-bounce 0.9s ease-in-out infinite",
    },
  }[state];

  return (
    <div
      style={{
        width: "100vw",
        height: "100vh",
        position: "relative",
        background: "transparent",
      }}
    >
      <div
        style={{
          position: "absolute",
          bottom: 20,
          left: "50%",
          transform: "translateX(-50%)",
          width: 120,
          height: 120,
          overflow: "visible",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
        ref={bubbleAnchorRef}
      >
        {showFollowUpHint ? (
          <div className="follow-up-hint">Anything else?</div>
        ) : null}
        {bubbleText && (
          <ResponsePanel
            text={bubbleText}
            side={panelSide}
            onClose={dismissResponsePanel}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
          />
        )}
        <div
          onClick={handleClick}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          onMouseDown={handleMouseDown}
          style={{
            width: 70,
            height: 70,
            borderRadius: "50%",
            background: stateStyles.background,
            filter: stateStyles.filter,
            animation: isDragging ? "none" : stateStyles.animation,
            cursor: isDragging ? "grabbing" : "grab",
          }}
        />
      </div>

      <style>{`
        @property --border-angle {
          syntax: '<angle>';
          initial-value: 0deg;
          inherits: false;
        }
        .follow-up-hint {
          position: absolute;
          bottom: calc(100% + 8px);
          left: 50%;
          transform: translateX(-50%);
          padding: 4px 10px;
          border-radius: 999px;
          background: rgba(15, 15, 25, 0.7);
          color: #f8fafc;
          font-size: 12px;
          letter-spacing: 0.2px;
          white-space: nowrap;
          pointer-events: none;
          box-shadow: 0 6px 16px rgba(0, 0, 0, 0.25);
        }
        .response-panel {
          position: absolute;
          bottom: 0;
          width: ${RESPONSE_PANEL_MAX_WIDTH}px;
          max-width: ${RESPONSE_PANEL_MAX_WIDTH}px;
          pointer-events: auto;
          z-index: 2;
        }
        .response-panel--right {
          left: calc(50% + ${BUBBLE_RADIUS}px + ${RESPONSE_PANEL_GAP}px);
        }
        .response-panel--left {
          right: calc(50% + ${BUBBLE_RADIUS}px + ${RESPONSE_PANEL_GAP}px);
        }
        .response-panel__motion {
          animation: panel-in-right 240ms ease-out forwards;
        }
        .response-panel--left .response-panel__motion {
          animation: panel-in-left 240ms ease-out forwards;
        }
        .response-panel__border {
          position: relative;
          padding: 2px;
          border-radius: 16px;
          background: linear-gradient(rgba(8,8,12,0.88), rgba(8,8,12,0.88)) padding-box,
            conic-gradient(from var(--border-angle), #4ade80, #38bdf8, #f472b6, #f59e0b, #4ade80) border-box;
          border: 2px solid transparent;
          animation: border-angle 6s linear infinite;
        }
        .response-panel__content {
          position: relative;
          z-index: 1;
          padding: 16px;
          border-radius: 14px;
          background: rgba(40, 40, 56, 0.82);;
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          box-shadow: inset 0 0 0 1px rgba(255,255,255,0.06);
          color: #f8fafc;
          font-size: 13px;
          line-height: 1.5;
          max-height: ${RESPONSE_PANEL_MAX_HEIGHT}px;
          overflow: hidden;
        }
        .response-panel__text {
          padding-right: 20px;
          white-space: pre-wrap;
          word-break: break-word;
          max-height: ${RESPONSE_PANEL_MAX_HEIGHT - 28}px;
          overflow-y: auto;
          scrollbar-width: thin;
          scrollbar-color: rgba(248, 250, 252, 0.45) transparent;
        }
        .response-panel__text::-webkit-scrollbar {
          width: 6px;
        }
        .response-panel__text::-webkit-scrollbar-thumb {
          background: rgba(248, 250, 252, 0.35);
          border-radius: 999px;
        }
        .response-panel__actions {
          position: absolute;
          top: 8px;
          right: 8px;
          display: flex;
          gap: 3px;
        }
        .response-panel__close {
          width: 20px;
          height: 20px;
          border: none;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.12);
          color: #f8fafc;
          font-size: 14px;
          line-height: 1;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .response-panel__copy {
          width: 20px;
          height: 20px;
          border: none;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.12);
          color: #f8fafc;
          font-size: 12px;
          line-height: 1;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .response-panel__copy:hover {
          background: rgba(255, 255, 255, 0.22);
        }
        .response-panel__close:hover {
          background: rgba(255, 255, 255, 0.22);
        }
        @keyframes panel-in-right {
          from { opacity: 0; transform: translateX(100%); }
          to { opacity: 1; transform: translateX(0); }
        }
        @keyframes panel-in-left {
          from { opacity: 0; transform: translateX(-100%); }
          to { opacity: 1; transform: translateX(0); }
        }
        @keyframes border-angle {
          to { --border-angle: 360deg; }
        }
        @keyframes float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-15px); }
        }
        @keyframes pulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.08); }
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes talk-bounce {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-10px); }
        }
      `}</style>
    </div>
  );
}

export default App;
