export interface Account {
  id: string;
  name: string;
  handle: string;
  bio: string;
  interests: string[];
  color: string;
  createdAt: number;
}

export interface NearbyPerson {
  id: string;
  name: string;
  handle: string;
  bio: string;
  interests: string[];
  color: string;
  distance: number;
  angle: number;
  radius: number;
  seenAt: number;
}

export type MessageKind = 'text' | 'image' | 'audio';

export interface Message {
  id: string;
  from: 'me' | 'them';
  kind: MessageKind;
  text?: string;
  media?: string;
  duration?: number;
  createdAt: number;
  status?: 'sending' | 'sent' | 'failed';
}

export interface Conversation {
  id: string;
  personId: string;
  messages: Message[];
  unread: number;
  lastActivity: number;
}

export interface IncomingRequest {
  id: string;
  personId: string;
  createdAt: number;
}

export interface OutgoingRequest {
  id: string;
  personId: string;
  createdAt: number;
}

export type NotificationKind = 'request' | 'accepted' | 'message';

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  personId?: string;
  title: string;
  body: string;
  createdAt: number;
  read: boolean;
}

export interface AppState {
  version: 2;
  account: Account;
  bluetoothOn: boolean;
  /** Phones seen on the radar or met over Bluetooth, keyed by their Bluetooth address. */
  people: Record<string, NearbyPerson>;
  requestsIn: IncomingRequest[];
  requestsOut: OutgoingRequest[];
  conversations: Conversation[];
  notifications: AppNotification[];
  createdAt: number;
}

export type Tab = 'radar' | 'chats' | 'requests' | 'profile';

export type ToastIcon = 'check' | 'user' | 'message' | 'info';

export interface ToastItem {
  id: string;
  text: string;
  icon: ToastIcon;
}

export interface NewMessagePayload {
  kind: MessageKind;
  text?: string;
  media?: string;
  duration?: number;
}
