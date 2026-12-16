import type { Conversation, Message, NearbyPerson } from './types';

let counter = 0;

export function uid(prefix: string): string {
  counter += 1;
  return `${prefix}_${Date.now().toString(36)}_${counter.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function firstNameOf(name: string): string {
  return name.trim().split(/\s+/)[0] || 'there';
}

export function cleanHandle(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9._]/g, '').slice(0, 18);
}

export function formatClock(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
}

export function formatRelative(timestamp: number, now = Date.now()): string {
  const seconds = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (seconds < 45) return 'now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 1) return 'now';
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d`;
  return new Date(timestamp).toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function formatDuration(totalSeconds: number): string {
  const safe = Number.isFinite(totalSeconds) ? Math.max(0, Math.round(totalSeconds)) : 0;
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

export function previewOf(message: Message | undefined, isMine: boolean): string {
  if (!message) return 'Say hi 👋';
  let body: string;
  if (message.kind === 'image') body = '📷 Photo';
  else if (message.kind === 'audio') body = '🎤 Voice message';
  else body = message.text ?? '';
  return isMine ? `You: ${body}` : body;
}

export function sortedConversations(conversations: Conversation[]): Conversation[] {
  return [...conversations].sort((a, b) => b.lastActivity - a.lastActivity);
}

export function personFor(conversation: Conversation, people: Record<string, NearbyPerson>): NearbyPerson | undefined {
  return people[conversation.personId];
}

export function hashOf(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) hash = (hash * 31 + value.charCodeAt(i)) % 9973;
  return hash;
}

/** Stable avatar colour for a phone, so the same person keeps the same colour. */
export function colorForId(id: string, palette: string[]): string {
  return palette[hashOf(id) % palette.length];
}

export function angleForId(id: string): number {
  return (hashOf(id) * 137) % 360 - 180;
}

export function radiusForId(id: string): number {
  return 0.35 + (hashOf(`r:${id}`) % 50) / 100;
}

export function barHeights(seed: string): number[] {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) % 9973;
  return Array.from({ length: 27 }, (_, index) => {
    hash = (hash * 73 + index * 17 + 11) % 9973;
    return 24 + (hash % 72);
  });
}
