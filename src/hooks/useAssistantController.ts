import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";
import {
  RESPONSE_FULLY_VISIBLE_MS,
  RESPONSE_TYPING_CHAR_MS,
  WINDOW_COLLAPSED_WIDTH,
  WINDOW_EXPANDED_WIDTH,
  WINDOW_HEIGHT,
} from "../constants/assistant";
import type { CharacterState, PanelSide } from "../types/assistant";
import { speakText } from "../utils/speech";

type ConversationEntry = { role: "user" | "assistant"; content: string };

export function useAssistantController() {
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
  const conversationHistoryRef = useRef<ConversationEntry[]>([]);
  const followUpTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hoverReleaseTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const mouseIgnoreStateRef = useRef<boolean | null>(null);
  const isDraggingRef = useRef(false);
  const isFollowUpRef = useRef(false);
  const stateRef = useRef<CharacterState>("idle");
  const [panelSide, setPanelSide] = useState<PanelSide>("right");
  const [showFollowUpHint, setShowFollowUpHint] = useState(false);
  const isWindowExpandedRef = useRef(false);
  const greetedRef = useRef(false);
  const showBubbleRef = useRef<(text: string) => void>(() => {});

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    isDraggingRef.current = isDragging;
  }, [isDragging]);

  const clearHoverReleaseTimer = useCallback(() => {
    if (hoverReleaseTimeoutRef.current) {
      clearTimeout(hoverReleaseTimeoutRef.current);
      hoverReleaseTimeoutRef.current = null;
    }
  }, []);

  const setMouseIgnore = useCallback((ignore: boolean) => {
    if (mouseIgnoreStateRef.current === ignore) return;
    mouseIgnoreStateRef.current = ignore;
    window.electronAPI.setIgnoreMouse(ignore);
  }, []);

  const scheduleMouseIgnore = useCallback(
    (ignore: boolean, delayMs = 0) => {
      clearHoverReleaseTimer();
      if (delayMs <= 0) {
        setMouseIgnore(ignore);
        return;
      }
      hoverReleaseTimeoutRef.current = setTimeout(() => {
        hoverReleaseTimeoutRef.current = null;
        setMouseIgnore(ignore);
      }, delayMs);
    },
    [clearHoverReleaseTimer, setMouseIgnore],
  );

  useEffect(() => {
    return () => {
      if (bubbleTimeoutRef.current) clearTimeout(bubbleTimeoutRef.current);
      if (followUpTimeoutRef.current) {
        clearTimeout(followUpTimeoutRef.current);
        followUpTimeoutRef.current = null;
      }
      clearHoverReleaseTimer();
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
  }, [clearHoverReleaseTimer]);

  const clearBubbleTimer = useCallback(() => {
    if (bubbleTimeoutRef.current) {
      clearTimeout(bubbleTimeoutRef.current);
      bubbleTimeoutRef.current = null;
    }
  }, []);

  const resizeForResponse = useCallback((expand: boolean) => {
    if (expand === isWindowExpandedRef.current) return;
    isWindowExpandedRef.current = expand;
    void window.electronAPI.resizeWindow({
      width: expand ? WINDOW_EXPANDED_WIDTH : WINDOW_COLLAPSED_WIDTH,
      height: WINDOW_HEIGHT,
      anchor: "center",
    });
  }, []);

  const updatePanelLayout = useCallback(() => {
    if (!bubbleAnchorRef.current) return;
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
    setPanelSide(rightScreenSpace >= leftScreenSpace ? "right" : "left");
  }, []);

  const dismissResponsePanel = useCallback(() => {
    clearBubbleTimer();
    if (followUpTimeoutRef.current) {
      clearTimeout(followUpTimeoutRef.current);
      followUpTimeoutRef.current = null;
    }
    window.speechSynthesis.cancel();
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
    if (greetedRef.current) return;
    greetedRef.current = true;
    const greetingTimeout = setTimeout(() => {
      const greetingText =
        "Hey! Good to see you. What are we working on today?";
      showBubbleRef.current(greetingText);
      speakText(greetingText);
    }, 1500);
    return () => clearTimeout(greetingTimeout);
  }, []);

  useEffect(() => {
    if (!bubbleText) {
      resizeForResponse(false);
      return;
    }
    updatePanelLayout();
    const handleResize = () => updatePanelLayout();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [bubbleText, resizeForResponse, updatePanelLayout]);

  const startRecording = async () => {
    console.info("[audio] Recording requested");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      console.info("[audio] Microphone stream acquired");
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];
      setShowFollowUpHint(isFollowUpRef.current);

      if (vadIntervalRef.current) {
        clearInterval(vadIntervalRef.current);
        vadIntervalRef.current = null;
      }
      let createdAudioContext = false;
      if (
        !audioContextRef.current ||
        audioContextRef.current.state === "closed"
      ) {
        audioContextRef.current = new AudioContext();
        createdAudioContext = true;
      }
      const audioContext = audioContextRef.current;
      if (!audioContext) throw new Error("AudioContext not available");
      if (createdAudioContext) {
        console.info("[audio] AudioContext ready");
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
        for (let i = 0; i < dataArray.length; i += 1) sum += dataArray[i];
        const average = sum / dataArray.length;
        const now = Date.now();

        if (average > 30) {
          if (!speechDetectedRef.current) {
            console.info("[audio] VAD speech detected");
          }
          speechDetectedRef.current = true;
          lastSpeechTimeRef.current = now;
        }
        if (!speechDetectedRef.current && now - recordingStart > 4000) {
          console.info("[audio] VAD timeout: no speech detected");
          stopRecording();
          return;
        }
        if (
          speechDetectedRef.current &&
          now - lastSpeechTimeRef.current > 3000
        ) {
          console.info("[audio] VAD timeout: silence detected");
          stopRecording();
        }
      }, 250);

      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      mediaRecorder.ondataavailable = (event: BlobEvent) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };
      mediaRecorder.onstart = () => {
        console.info("[audio] MediaRecorder started");
        setState("listening");
      };
      mediaRecorder.start(250);
    } catch (error) {
      console.error("Failed to start recording:", error);
      showBubble("Microphone access denied.");
      speakText("Microphone access denied.");
      setShowFollowUpHint(false);
      isFollowUpRef.current = false;
      setState("idle");
    }
  };

  const scheduleFollowUp = (text: string) => {
    if (followUpTimeoutRef.current) clearTimeout(followUpTimeoutRef.current);
    const typingDurationMs = text.length * RESPONSE_TYPING_CHAR_MS;
    followUpTimeoutRef.current = setTimeout(() => {
      isFollowUpRef.current = true;
      setShowFollowUpHint(true);
      startRecording();
    }, typingDurationMs + 1000);
  };

  const stopRecording = async () => {
    console.info("[audio] Recording stop requested");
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
      console.info("[audio] Recording stopped", { bytes: audioBlob.size });

      if (audioBlob.size === 0) {
        if (wasFollowUp) {
          console.info("[audio] Follow-up ended with silence");
          conversationHistoryRef.current = [];
          isFollowUpRef.current = false;
          dismissResponsePanel();
          return;
        }
        setState("thinking");
        try {
          console.info("[ipc] Screenshot requested for proactive suggestion");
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
          console.info("[ai] Proactive response received");
          conversationHistoryRef.current.push({ role: "assistant", content });
          if (conversationHistoryRef.current.length > 6)
            conversationHistoryRef.current =
              conversationHistoryRef.current.slice(-6);
          showBubble(content);
          speakText(content, () => scheduleFollowUp(content));
        } catch (error) {
          console.error("Error:", error);
          showBubble("Sorry, something went wrong.");
          speakText("Sorry, something went wrong.");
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
        console.info("[audio] Transcription received", {
          length: transcript.length,
        });

        if (!transcript || transcript.length < 3) {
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

        if (wantsScreenRead) {
          console.info("[ipc] Screenshot requested for visual query");
        }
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
        if (conversationHistoryRef.current.length > 6)
          conversationHistoryRef.current =
            conversationHistoryRef.current.slice(-6);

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
        console.info("[ai] Chat response received");

        conversationHistoryRef.current.push({ role: "assistant", content });
        if (conversationHistoryRef.current.length > 6)
          conversationHistoryRef.current =
            conversationHistoryRef.current.slice(-6);

        showBubble(content);
        speakText(content, () => scheduleFollowUp(content));
      } catch (error) {
        console.error("Error:", error);
        showBubble("Sorry, something went wrong.");
        speakText("Sorry, something went wrong.");
      }
    };

    if (mediaRecorder.state !== "inactive") mediaRecorder.stop();
  };

  const handleMouseEnter = () => {
    isHoveringRef.current = true;
    scheduleMouseIgnore(false);
  };

  const handleMouseLeave = () => {
    isHoveringRef.current = false;
    if (!isDraggingRef.current) {
      scheduleMouseIgnore(true, 140);
    }
  };

  const handleMouseDown = (event: ReactMouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    scheduleMouseIgnore(false);
    setIsDragging(true);
    dragMovedRef.current = false;
    lastPositionRef.current = { x: event.screenX, y: event.screenY };
    isDraggingRef.current = true;

    let frameId: number | null = null;
    let pendingDeltaX = 0;
    let pendingDeltaY = 0;

    const flushMove = () => {
      frameId = null;
      if (pendingDeltaX === 0 && pendingDeltaY === 0) return;
      window.electronAPI.moveWindow({
        deltaX: pendingDeltaX,
        deltaY: pendingDeltaY,
      });
      pendingDeltaX = 0;
      pendingDeltaY = 0;
      updatePanelLayout();
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (!lastPositionRef.current) return;
      const deltaX = e.screenX - lastPositionRef.current.x;
      const deltaY = e.screenY - lastPositionRef.current.y;
      if (deltaX === 0 && deltaY === 0) return;
      dragMovedRef.current = true;
      pendingDeltaX += deltaX;
      pendingDeltaY += deltaY;
      if (frameId === null) {
        frameId = window.requestAnimationFrame(flushMove);
      }
      lastPositionRef.current = { x: e.screenX, y: e.screenY };
    };

    const handleMouseUp = () => {
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId);
        frameId = null;
      }
      flushMove();
      setIsDragging(false);
      isDraggingRef.current = false;
      lastPositionRef.current = null;
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      if (!isHoveringRef.current) {
        scheduleMouseIgnore(true, 140);
      }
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
    const promptText = "How can I help you?";
    showBubble(promptText);
    speakText(promptText, () => startRecording());
  };

  return {
    bubbleAnchorRef,
    bubbleText,
    dismissResponsePanel,
    handleClick,
    handleMouseDown,
    handleMouseEnter,
    handleMouseLeave,
    isDragging,
    panelSide,
    showFollowUpHint,
    state,
  };
}
