import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
} from 'react';
import {
  Bluetooth,
  ChevronLeft,
  Image as ImageIcon,
  LoaderCircle,
  Mic,
  Pause,
  Play,
  Send,
  X,
} from 'lucide-react';
import type { Conversation, Message, NearbyPerson, NewMessagePayload, ToastIcon } from '../types';
import { barHeights, firstNameOf, formatClock, formatDuration } from '../utils';
import { Avatar } from './Avatar';

interface ChatViewProps {
  conversation: Conversation;
  person: NearbyPerson;
  isTyping: boolean;
  onBack: () => void;
  onSend: (payload: NewMessagePayload) => void;
  onNotify: (text: string, icon?: ToastIcon) => void;
}

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read file'));
    };
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(blob);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Could not open image'));
    image.src = src;
  });
}

async function optimizeImage(file: File): Promise<string> {
  const raw = await readAsDataUrl(file);
  const image = await loadImage(raw);
  const maxSide = 1000;
  const width = image.naturalWidth || 1;
  const height = image.naturalHeight || 1;
  const scale = Math.min(1, maxSide / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext('2d');
  if (!context) return raw;
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const compressed = canvas.toDataURL('image/jpeg', 0.76);
  return compressed.length < raw.length ? compressed : raw;
}

function AudioPlayer({ src, duration, messageId }: { src: string; duration: number; messageId: string }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const bars = useMemo(() => barHeights(messageId), [messageId]);

  useEffect(() => {
    const audio = new Audio(src);
    audio.preload = 'metadata';
    audioRef.current = audio;

    const handleTime = () => {
      const total = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : duration;
      if (total > 0) setProgress(Math.min(1, audio.currentTime / total));
    };
    const handleEnded = () => {
      setPlaying(false);
      setProgress(0);
    };
    const handlePause = () => setPlaying(false);

    audio.addEventListener('timeupdate', handleTime);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('pause', handlePause);
    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', handleTime);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('pause', handlePause);
      audioRef.current = null;
    };
  }, [src, duration]);

  async function toggle() {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      return;
    }
    try {
      await audio.play();
      setPlaying(true);
    } catch {
      setPlaying(false);
    }
  }

  return (
    <div className="audio-msg">
      <button
        type="button"
        className="audio-play"
        onClick={toggle}
        aria-label={playing ? 'Pause voice message' : 'Play voice message'}
      >
        {playing ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
      </button>
      <div className="audio-wave" aria-hidden="true">
        {bars.map((bar, index) => (
          <i
            key={index}
            className={index / bars.length <= progress ? 'on' : ''}
            style={{ height: `${Math.round(bar * 0.36)}px` }}
          />
        ))}
      </div>
      <span className="audio-duration">{formatDuration(duration)}</span>
    </div>
  );
}

function MessageBubble({ message }: { message: Message }) {
  const mine = message.from === 'me';
  const hasMedia = message.kind !== 'text';
  return (
    <div className={`message-row ${mine ? 'mine' : 'theirs'}`}>
      <div className={`message ${mine ? 'mine' : 'theirs'} ${hasMedia ? 'has-media' : ''}`}>
        {message.kind === 'image' && message.media && (
          <img className="message-image" src={message.media} alt="Shared photo" />
        )}
        {message.kind === 'audio' && message.media && (
          <AudioPlayer src={message.media} duration={message.duration ?? 0} messageId={message.id} />
        )}
        {message.kind === 'text' && <p className="message-text">{message.text}</p>}
        <span className="message-time">{formatClock(message.createdAt)}</span>
      </div>
    </div>
  );
}

export function ChatView({ conversation, person, isTyping, onBack, onSend, onNotify }: ChatViewProps) {
  const [draft, setDraft] = useState('');
  const [busyImage, setBusyImage] = useState(false);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const textInputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const mountedRef = useRef(true);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const discardRef = useRef(false);
  const recordStartRef = useRef(0);
  const timerRef = useRef<number | null>(null);

  const first = firstNameOf(person.name);
  const messageCount = conversation.messages.length;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: messageCount > 1 ? 'smooth' : 'auto', block: 'end' });
  }, [messageCount, isTyping]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      discardRef.current = true;
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      const recorder = mediaRecorderRef.current;
      if (recorder && recorder.state !== 'inactive') recorder.stop();
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  function submitText() {
    const text = draft.trim();
    if (!text) return;
    onSend({ kind: 'text', text });
    setDraft('');
    textInputRef.current?.focus();
  }

  function handleDraftKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submitText();
    }
  }

  async function handleImagePick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('Please pick an image file.', 'info');
      return;
    }
    setBusyImage(true);
    try {
      const dataUrl = await optimizeImage(file);
      onSend({ kind: 'image', media: dataUrl });
    } catch {
      onNotify('Could not add that photo. Try another one.', 'info');
    } finally {
      setBusyImage(false);
    }
  }

  async function startRecording() {
    if (recording) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      onNotify('Voice recording is not supported in this browser.', 'info');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mountedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];
      const mimeType = candidates.find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];
      discardRef.current = false;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };

      recorder.onstop = () => {
        if (timerRef.current !== null) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        streamRef.current?.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        mediaRecorderRef.current = null;
        if (discardRef.current || !mountedRef.current) return;
        setRecording(false);

        const chunks = chunksRef.current;
        if (chunks.length === 0) {
          onNotify('The voice note was empty. Try again.', 'info');
          return;
        }
        const seconds = Math.max(0.4, (Date.now() - recordStartRef.current) / 1000);
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onload = () => {
          if (mountedRef.current && typeof reader.result === 'string') {
            onSend({ kind: 'audio', media: reader.result, duration: seconds });
          }
        };
        reader.onerror = () => {
          if (mountedRef.current) onNotify('Could not save the voice message.', 'info');
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recordStartRef.current = Date.now();
      setElapsed(0);
      setRecording(true);
      recorder.start();

      timerRef.current = window.setInterval(() => {
        const seconds = (Date.now() - recordStartRef.current) / 1000;
        setElapsed(seconds);
        if (seconds >= 60 && mediaRecorderRef.current?.state === 'recording') {
          mediaRecorderRef.current.stop();
        }
      }, 200);
    } catch {
      onNotify('Allow microphone access to record a voice note.', 'info');
    }
  }

  function finishRecording(discard: boolean) {
    discardRef.current = discard;
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setRecording(false);
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    } else {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }

  function pickIcebreaker(text: string) {
    setDraft(text);
    textInputRef.current?.focus();
  }

  return (
    <div className="chat-view">
      <header className="chat-header">
        <button type="button" className="icon-btn" aria-label="Back to messages" onClick={onBack}>
          <ChevronLeft size={23} />
        </button>
        <Avatar name={person.name} color={person.color} size={40} ring />
        <div className="chat-head-info">
          <strong>{person.name}</strong>
          <span>
            <i className="live-dot" /> Nearby · {person.distance} m
          </span>
        </div>
        <span className="chat-head-badge" role="img" aria-label="Nearby Bluetooth chat">
          <Bluetooth size={16} strokeWidth={2.5} />
        </span>
      </header>

      <div className="chat-messages" aria-live="polite">
        {messageCount === 0 ? (
          <div className="chat-intro">
            <Avatar name={person.name} color={person.color} size={68} ring />
            <h3>
              You&apos;re connected<span className="coral">.</span>
            </h3>
            <p>
              Say hi to {first}. Send a message, a photo, or a voice note — it all works right here.
            </p>
            <div className="icebreakers">
              {[`Hey ${first} 👋`, 'What are you up to?', 'Any good coffee nearby?'].map((text) => (
                <button key={text} type="button" className="chip" onClick={() => pickIcebreaker(text)}>
                  {text}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="date-pill">Today · Nearby chat</div>
        )}

        {conversation.messages.map((message) => (
          <MessageBubble key={message.id} message={message} />
        ))}

        {isTyping && (
          <div className="message-row theirs">
            <div className="message theirs typing-bubble" aria-label={`${first} is typing`}>
              <span className="typing-dots" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
            </div>
          </div>
        )}
        <div ref={endRef} className="chat-end" />
      </div>

      {recording ? (
        <footer className="composer composer-recording">
          <button
            type="button"
            className="composer-tool composer-cancel"
            aria-label="Cancel recording"
            onClick={() => finishRecording(true)}
          >
            <X size={19} />
          </button>
          <div className="rec-body">
            <span className="rec-dot" />
            <span className="rec-time">{formatDuration(elapsed)}</span>
            <span className="rec-wave" aria-hidden="true">
              {Array.from({ length: 18 }).map((_, index) => (
                <i key={index} style={{ animationDelay: `${(index % 6) * 0.09}s` }} />
              ))}
            </span>
            <span className="rec-label">Recording</span>
          </div>
          <button
            type="button"
            className="send-btn"
            aria-label="Send voice message"
            onClick={() => finishRecording(false)}
          >
            <Send size={18} />
          </button>
        </footer>
      ) : (
        <footer className="composer">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="visually-hidden"
            onChange={handleImagePick}
            tabIndex={-1}
          />
          <button
            type="button"
            className="composer-tool"
            aria-label="Send a photo"
            disabled={busyImage}
            onClick={() => fileInputRef.current?.click()}
          >
            {busyImage ? <LoaderCircle size={20} className="spin" /> : <ImageIcon size={20} />}
          </button>
          <div className="composer-field">
            <input
              ref={textInputRef}
              type="text"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={handleDraftKey}
              placeholder={`Message ${first}…`}
              aria-label="Message"
              maxLength={1000}
              autoComplete="off"
            />
            <button
              type="button"
              className="field-mic"
              aria-label="Record a voice message"
              onClick={startRecording}
            >
              <Mic size={19} />
            </button>
          </div>
          <button
            type="button"
            className="send-btn"
            aria-label="Send message"
            disabled={!draft.trim()}
            onClick={submitText}
          >
            <Send size={18} />
          </button>
        </footer>
      )}
    </div>
  );
}
