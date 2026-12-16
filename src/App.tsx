import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bell,
  Check,
  Info,
  MessageCircle,
  Radar,
  UserPlus,
  UserRound,
  WifiOff,
  type LucideIcon,
} from 'lucide-react';
import {
  BluetoothChat,
  isRealBluetoothAvailable,
  type BluetoothFrame,
  type BluetoothStateEvent,
  type DiscoveredPhone,
} from './bluetooth';
import { ChatView } from './components/ChatView';
import { ChatsScreen } from './components/ChatsScreen';
import { NotificationsSheet } from './components/NotificationsSheet';
import { Onboarding, type AccountDraft } from './components/Onboarding';
import { PersonSheet, RadarScreen, relationFor } from './components/RadarScreen';
import { ProfileScreen } from './components/ProfileScreen';
import { RequestsScreen } from './components/RequestsScreen';
import { AVATAR_COLORS } from './data';
import type {
  Account,
  AppNotification,
  AppState,
  Message,
  MessageKind,
  NearbyPerson,
  NewMessagePayload,
  Tab,
  ToastIcon,
  ToastItem,
} from './types';
import { angleForId, colorForId, firstNameOf, radiusForId, uid } from './utils';

const STORAGE_KEY = 'blip.state.v2';
const NEARBY_TTL = 32_000;
const PALETTE = AVATAR_COLORS.map((color) => color.value);

function errorText(error: unknown, fallback: string): string {
  if (error && typeof error === 'object' && 'message' in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === 'string' && message.trim()) return message;
  }
  return fallback;
}

function personFromFrame(frame: BluetoothFrame, existing?: NearbyPerson): NearbyPerson {
  const id = frame.fromMac;
  return {
    id,
    name: frame.name?.trim() || existing?.name || 'Nearby phone',
    handle: frame.handle || existing?.handle || '',
    bio: frame.bio || existing?.bio || '',
    interests: Array.isArray(frame.interests) ? frame.interests.slice(0, 6) : existing?.interests ?? [],
    color: frame.color || existing?.color || colorForId(id, PALETTE),
    distance: existing?.distance ?? 10,
    angle: existing?.angle ?? angleForId(id),
    radius: existing?.radius ?? radiusForId(id),
    seenAt: existing?.seenAt ?? Date.now(),
  };
}

function loadState(): AppState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AppState> | null;
    if (!parsed || parsed.version !== 2 || !parsed.account || typeof parsed.account.name !== 'string') {
      return null;
    }
    return {
      version: 2,
      account: parsed.account,
      bluetoothOn: parsed.bluetoothOn ?? true,
      people: parsed.people ?? {},
      requestsIn: parsed.requestsIn ?? [],
      requestsOut: parsed.requestsOut ?? [],
      conversations: parsed.conversations ?? [],
      notifications: parsed.notifications ?? [],
      createdAt: parsed.createdAt ?? Date.now(),
    };
  } catch {
    return null;
  }
}

function AppHeader({
  unread,
  isOnline,
  onBell,
}: {
  unread: number;
  isOnline: boolean;
  onBell: () => void;
}) {
  return (
    <header className="app-header">
      <span className="wordmark">
        blip<span>.</span>
      </span>
      <div className="app-header-actions">
        {!isOnline && (
          <span className="offline-pill">
            <WifiOff size={12} /> Offline
          </span>
        )}
        <button
          type="button"
          className="icon-btn bell-btn"
          aria-label={`Notifications${unread > 0 ? `, ${unread} unread` : ''}`}
          onClick={onBell}
        >
          <Bell size={19} />
          {unread > 0 && <span className="bell-badge">{unread > 9 ? '9+' : unread}</span>}
        </button>
      </div>
    </header>
  );
}

interface NavTab {
  id: Tab;
  label: string;
  icon: LucideIcon;
  badge: number;
}

function BottomNav({
  active,
  chatBadge,
  requestBadge,
  onChange,
}: {
  active: Tab;
  chatBadge: number;
  requestBadge: number;
  onChange: (tab: Tab) => void;
}) {
  const tabs: NavTab[] = [
    { id: 'radar', label: 'Radar', icon: Radar, badge: 0 },
    { id: 'chats', label: 'Chats', icon: MessageCircle, badge: chatBadge },
    { id: 'requests', label: 'Requests', icon: UserPlus, badge: requestBadge },
    { id: 'profile', label: 'Profile', icon: UserRound, badge: 0 },
  ];

  return (
    <nav className="bottom-nav" aria-label="Main navigation">
      {tabs.map(({ id, label, icon: Icon, badge }) => (
        <button
          key={id}
          type="button"
          className={`nav-item ${active === id ? 'active' : ''}`}
          aria-current={active === id ? 'page' : undefined}
          onClick={() => onChange(id)}
        >
          <span className="nav-icon">
            <Icon size={20} strokeWidth={2.1} />
            {badge > 0 && <span className="nav-badge">{badge > 9 ? '9+' : badge}</span>}
          </span>
          <span className="nav-label">{label}</span>
        </button>
      ))}
    </nav>
  );
}

const TOAST_ICONS: Record<ToastIcon, LucideIcon> = {
  check: Check,
  user: UserPlus,
  message: MessageCircle,
  info: Info,
};

export default function App() {
  const native = isRealBluetoothAvailable;
  const [state, setState] = useState<AppState | null>(() => loadState());
  const stateRef = useRef<AppState | null>(state);
  stateRef.current = state;

  const [tab, setTab] = useState<Tab>('radar');
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const activeChatRef = useRef<string | null>(null);
  activeChatRef.current = activeChatId;
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [isOnline, setIsOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  // Last time each nearby phone answered a Bluetooth scan. Not saved to the phone.
  const [nearbySeen, setNearbySeen] = useState<Record<string, number>>({});

  const toastSeq = useRef(0);
  const warnedStorageRef = useRef(false);
  const signedIn = state !== null;

  const commit = useCallback((next: AppState | null) => {
    stateRef.current = next;
    setState(next);
  }, []);

  const pushToast = useCallback((text: string, icon: ToastIcon = 'info') => {
    toastSeq.current += 1;
    const id = `toast_${Date.now()}_${toastSeq.current}`;
    setToasts((current) => [...current.slice(-2), { id, text, icon }]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id));
    }, 3800);
  }, []);

  // Save every change to the phone. The app keeps working offline after the first load.
  useEffect(() => {
    document.title = state ? `Blip — ${state.account.name}` : 'Blip — People nearby, even offline';
    if (!state) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      warnedStorageRef.current = false;
    } catch {
      if (!warnedStorageRef.current) {
        warnedStorageRef.current = true;
        pushToast('Phone storage is full. New media may not be saved.', 'info');
      }
    }
  }, [state, pushToast]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      pushToast('Back online. Blip works either way.', 'info');
    };
    const handleOffline = () => {
      setIsOnline(false);
      pushToast('No internet? No problem. Blip keeps working.', 'info');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [pushToast]);

  const setMessageStatus = useCallback(
    (conversationId: string, messageId: string, status: Message['status']) => {
      const s = stateRef.current;
      if (!s) return;
      commit({
        ...s,
        conversations: s.conversations.map((conversation) =>
          conversation.id === conversationId
            ? {
                ...conversation,
                messages: conversation.messages.map((message) =>
                  message.id === messageId ? { ...message, status } : message,
                ),
              }
            : conversation,
        ),
      });
    },
    [commit],
  );

  // A real nearby phone answered a Bluetooth scan.
  const onDeviceFound = useCallback(
    (device: DiscoveredPhone) => {
      const s = stateRef.current;
      if (!s || !s.bluetoothOn) return;
      const now = Date.now();
      const existing = s.people[device.mac];
      const person: NearbyPerson = {
        id: device.mac,
        name: device.name?.trim() || existing?.name || 'Nearby phone',
        handle: existing?.handle ?? '',
        bio: existing?.bio ?? '',
        interests: existing?.interests ?? [],
        color: existing?.color ?? colorForId(device.mac, PALETTE),
        distance: Math.round(device.distance),
        angle: existing?.angle ?? angleForId(device.mac),
        radius: existing?.radius ?? radiusForId(device.mac),
        seenAt: now,
      };
      setNearbySeen((current) => ({ ...current, [device.mac]: now }));
      if (!existing || Math.abs(existing.distance - person.distance) >= 2) {
        commit({ ...s, people: { ...s.people, [device.mac]: person } });
      }
    },
    [commit],
  );

  // A real frame arrived from another phone over Bluetooth.
  const onFrame = useCallback(
    (frame: BluetoothFrame) => {
      const s = stateRef.current;
      if (!s) return;
      const mac = frame.fromMac;
      if (!mac) return;
      const now = Date.now();
      const existing = s.people[mac];
      const person = personFromFrame(frame, existing);
      const people = { ...s.people, [mac]: person };

      if (frame.type === 'request') {
        const already =
          s.requestsIn.some((item) => item.personId === mac) ||
          s.requestsOut.some((item) => item.personId === mac) ||
          s.conversations.some((item) => item.personId === mac);
        if (already) {
          commit({ ...s, people });
          return;
        }
        const createdAt = frame.createdAt && frame.createdAt > 0 ? frame.createdAt : now;
        commit({
          ...s,
          people,
          requestsIn: [...s.requestsIn, { id: uid('r'), personId: mac, createdAt }],
          notifications: [
            {
              id: uid('n'),
              kind: 'request',
              personId: mac,
              title: 'New request',
              body: `${person.name} wants to chat with you.`,
              createdAt,
              read: false,
            },
            ...s.notifications,
          ],
        });
        pushToast(`${person.name} wants to chat`, 'user');
        return;
      }

      if (frame.type === 'accept') {
        const hadRequest = s.requestsOut.some((item) => item.personId === mac);
        let conversations = s.conversations;
        let conversation = conversations.find((item) => item.personId === mac);
        if (!conversation) {
          if (!hadRequest) {
            commit({ ...s, people });
            return;
          }
          conversation = { id: uid('c'), personId: mac, messages: [], unread: 0, lastActivity: now };
          conversations = [conversation, ...conversations];
        }
        commit({
          ...s,
          people,
          requestsOut: s.requestsOut.filter((item) => item.personId !== mac),
          conversations,
          notifications: [
            {
              id: uid('n'),
              kind: 'accepted',
              personId: mac,
              title: 'Request accepted',
              body: `${person.name} accepted your request. Say hi!`,
              createdAt: now,
              read: false,
            },
            ...s.notifications,
          ],
        });
        if (hadRequest) pushToast(`${person.name} accepted your request`, 'check');
        return;
      }

      if (frame.type === 'decline') {
        if (!s.requestsOut.some((item) => item.personId === mac)) return;
        commit({ ...s, people, requestsOut: s.requestsOut.filter((item) => item.personId !== mac) });
        pushToast(`${person.name} declined your request.`, 'info');
        return;
      }

      if (frame.type === 'message') {
        const kind: MessageKind = frame.kind === 'image' || frame.kind === 'audio' ? frame.kind : 'text';
        if (kind !== 'text' && !frame.media) return;
        const createdAt = frame.createdAt && frame.createdAt > 0 ? frame.createdAt : now;
        let conversations = s.conversations;
        let conversation = conversations.find((item) => item.personId === mac);
        if (!conversation) {
          conversation = { id: uid('c'), personId: mac, messages: [], unread: 0, lastActivity: createdAt };
          conversations = [conversation, ...conversations];
        }
        const message: Message = {
          id: frame.id || uid('m'),
          from: 'them',
          kind,
          text: kind === 'text' ? frame.text ?? '' : undefined,
          media: frame.media,
          duration: frame.duration,
          createdAt,
          status: 'sent',
        };
        const conversationId = conversation.id;
        const isOpen = activeChatRef.current === conversationId;
        const updated = conversations.map((item) =>
          item.id === conversationId
            ? {
                ...item,
                messages: [...item.messages, message],
                unread: isOpen ? 0 : item.unread + 1,
                lastActivity: createdAt,
              }
            : item,
        );
        const preview = kind === 'image' ? '📷 Photo' : kind === 'audio' ? '🎤 Voice message' : message.text ?? '';
        commit({
          ...s,
          people,
          conversations: updated,
          notifications: [
            {
              id: uid('n'),
              kind: 'message',
              personId: mac,
              title: person.name,
              body: preview,
              createdAt,
              read: isOpen,
            },
            ...s.notifications,
          ],
        });
        if (!isOpen) pushToast(`New message from ${person.name}`, 'message');
      }
    },
    [commit, pushToast],
  );

  const startRadar = useCallback(() => {
    const s = stateRef.current;
    if (!native || !s || !s.bluetoothOn) return;
    BluetoothChat.startRadar({
      name: s.account.name,
      handle: s.account.handle,
      bio: s.account.bio,
      interests: s.account.interests,
      color: s.account.color,
    }).catch((error: unknown) => {
      pushToast(errorText(error, 'Could not start Bluetooth scanning.'), 'info');
    });
  }, [native, pushToast]);

  const onBluetoothState = useCallback(
    (event: BluetoothStateEvent) => {
      if (event.on) {
        const s = stateRef.current;
        if (s && s.bluetoothOn) startRadar();
      } else {
        setNearbySeen({});
        pushToast('Bluetooth is off. Turn it on to find people.', 'info');
      }
    },
    [pushToast, startRadar],
  );

  // Start real Bluetooth scanning when the user is signed in and Bluetooth is on.
  useEffect(() => {
    if (!native || !state?.account || !state.bluetoothOn) return;
    let cancelled = false;
    const handles: { remove: () => Promise<void> }[] = [];
    Promise.all([
      BluetoothChat.addListener('device', onDeviceFound),
      BluetoothChat.addListener('frame', onFrame),
      BluetoothChat.addListener('bluetoothState', onBluetoothState),
    ])
      .then((added) => {
        if (cancelled) {
          added.forEach((item) => {
            item.remove().catch(() => {});
          });
          return;
        }
        handles.push(...added);
        startRadar();
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      handles.forEach((item) => {
        item.remove().catch(() => {});
      });
      BluetoothChat.stopRadar().catch(() => {});
      setNearbySeen({});
    };
  }, [native, state?.account, state?.bluetoothOn, onDeviceFound, onFrame, onBluetoothState, startRadar]);

  // Drop phones that we have not seen for a while.
  useEffect(() => {
    if (!signedIn) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      setNearbySeen((current) => {
        let changed = false;
        const next: Record<string, number> = {};
        for (const [mac, seenAt] of Object.entries(current)) {
          if (now - seenAt <= NEARBY_TTL) next[mac] = seenAt;
          else changed = true;
        }
        return changed ? next : current;
      });
    }, 4000);
    return () => window.clearInterval(timer);
  }, [signedIn]);

  const createAccount = useCallback(
    (draft: AccountDraft) => {
      const now = Date.now();
      const account: Account = { ...draft, id: uid('u'), createdAt: now };
      const seeded: AppState = {
        version: 2,
        account,
        bluetoothOn: true,
        people: {},
        requestsIn: [],
        requestsOut: [],
        conversations: [],
        notifications: [],
        createdAt: now,
      };
      warnedStorageRef.current = false;
      commit(seeded);
      setTab('radar');
      setActiveChatId(null);
      activeChatRef.current = null;
      setSelectedPersonId(null);
      setNotificationsOpen(false);
      pushToast(`Welcome, ${firstNameOf(account.name)}!`, 'info');
    },
    [commit, pushToast],
  );

  const resetAll = useCallback(() => {
    commit(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Storage can be unavailable in private mode. The app still works for this session.
    }
    setTab('radar');
    setActiveChatId(null);
    activeChatRef.current = null;
    setSelectedPersonId(null);
    setNotificationsOpen(false);
    setToasts([]);
    setNearbySeen({});
  }, [commit]);

  const toggleBluetooth = useCallback(() => {
    const s = stateRef.current;
    if (!s) return;
    const bluetoothOn = !s.bluetoothOn;
    commit({ ...s, bluetoothOn });
    if (bluetoothOn) {
      pushToast('Bluetooth on. Looking for people nearby…', 'info');
    } else {
      setSelectedPersonId(null);
      setNearbySeen({});
      pushToast('Bluetooth off. You are hidden from nearby people.', 'info');
    }
  }, [commit, pushToast]);

  const openPerson = useCallback((personId: string) => {
    if (!stateRef.current?.bluetoothOn) return;
    setSelectedPersonId(personId);
  }, []);

  const openChat = useCallback(
    (conversationId: string) => {
      const s = stateRef.current;
      if (!s) return;
      const conversation = s.conversations.find((item) => item.id === conversationId);
      if (!conversation) return;
      if (conversation.unread > 0) {
        commit({
          ...s,
          conversations: s.conversations.map((item) =>
            item.id === conversationId ? { ...item, unread: 0 } : item,
          ),
        });
      }
      setActiveChatId(conversationId);
      activeChatRef.current = conversationId;
      setSelectedPersonId(null);
      setNotificationsOpen(false);
      setTab('chats');
    },
    [commit],
  );

  const sendRequest = useCallback(
    (personId: string) => {
      const s = stateRef.current;
      if (!s || !s.bluetoothOn) return;
      const person = s.people[personId];
      if (!person) return;
      const existing = relationFor(personId, s.requestsIn, s.requestsOut, s.conversations);
      if (existing.relation !== 'none') {
        setSelectedPersonId(null);
        if (existing.relation === 'chat' && existing.conversationId) openChat(existing.conversationId);
        return;
      }
      if (!native) {
        pushToast('Bluetooth chat works only in the Android app.', 'info');
        return;
      }
      const requestId = uid('or');
      commit({
        ...s,
        requestsOut: [...s.requestsOut, { id: requestId, personId, createdAt: Date.now() }],
      });
      setSelectedPersonId(null);
      pushToast(`Sending request to ${person.name}…`, 'user');
      BluetoothChat.sendRequest({ mac: personId })
        .then(() => pushToast(`Request sent to ${person.name}`, 'user'))
        .catch((error: unknown) => {
          const current = stateRef.current;
          if (current) {
            commit({ ...current, requestsOut: current.requestsOut.filter((item) => item.id !== requestId) });
          }
          pushToast(errorText(error, 'Could not reach that phone. Move closer and try again.'), 'info');
        });
    },
    [commit, native, openChat, pushToast],
  );

  const acceptRequest = useCallback(
    (requestId: string) => {
      const s = stateRef.current;
      if (!s) return;
      const request = s.requestsIn.find((item) => item.id === requestId);
      if (!request) return;
      const person = s.people[request.personId];
      if (!person) return;
      if (!native) {
        pushToast('Bluetooth chat works only in the Android app.', 'info');
        return;
      }
      BluetoothChat.acceptRequest({ mac: request.personId })
        .then(() => {
          const current = stateRef.current;
          if (!current) return;
          if (!current.requestsIn.some((item) => item.id === requestId)) return;
          const now = Date.now();
          let conversations = [...current.conversations];
          let conversation = conversations.find((item) => item.personId === request.personId);
          if (!conversation) {
            conversation = { id: uid('c'), personId: request.personId, messages: [], unread: 0, lastActivity: now };
            conversations = [conversation, ...conversations];
          }
          const relatedIds = new Set(
            current.requestsIn.filter((item) => item.personId === request.personId).map((item) => item.id),
          );
          const notifications = current.notifications.map((notification) =>
            notification.kind === 'request' && notification.personId === request.personId
              ? { ...notification, read: true }
              : notification,
          );
          commit({
            ...current,
            requestsIn: current.requestsIn.filter((item) => !relatedIds.has(item.id)),
            conversations,
            notifications,
          });
          setTab('chats');
          setActiveChatId(conversation.id);
          activeChatRef.current = conversation.id;
          setNotificationsOpen(false);
          setSelectedPersonId(null);
          pushToast(`You and ${person.name} can chat now`, 'check');
        })
        .catch((error: unknown) => {
          pushToast(errorText(error, 'Could not reach that phone. Move closer and try again.'), 'info');
        });
    },
    [commit, native, pushToast],
  );

  const declineRequest = useCallback(
    (requestId: string) => {
      const s = stateRef.current;
      if (!s) return;
      const request = s.requestsIn.find((item) => item.id === requestId);
      if (!request) return;
      if (native) {
        BluetoothChat.declineRequest({ mac: request.personId }).catch(() => {});
      }
      commit({
        ...s,
        requestsIn: s.requestsIn.filter((item) => item.id !== requestId),
        notifications: s.notifications.map((notification) =>
          notification.kind === 'request' && notification.personId === request.personId
            ? { ...notification, read: true }
            : notification,
        ),
      });
      setSelectedPersonId(null);
      pushToast('Request declined.', 'info');
    },
    [commit, native, pushToast],
  );

  const sendMessage = useCallback(
    (conversationId: string, payload: NewMessagePayload) => {
      const s = stateRef.current;
      if (!s) return;
      const conversation = s.conversations.find((item) => item.id === conversationId);
      if (!conversation) return;
      const mac = conversation.personId;
      const person = s.people[mac];
      const now = Date.now();
      const message: Message = {
        id: uid('m'),
        from: 'me',
        kind: payload.kind,
        text: payload.text,
        media: payload.media,
        duration: payload.duration,
        createdAt: now,
        status: 'sending',
      };
      commit({
        ...s,
        conversations: s.conversations.map((item) =>
          item.id === conversationId
            ? { ...item, messages: [...item.messages, message], unread: 0, lastActivity: now }
            : item,
        ),
      });
      if (!native) {
        setMessageStatus(conversationId, message.id, 'failed');
        return;
      }
      BluetoothChat.sendMessage({
        mac,
        id: message.id,
        kind: payload.kind,
        text: payload.text,
        media: payload.media,
        duration: payload.duration,
        createdAt: now,
      })
        .then(() => setMessageStatus(conversationId, message.id, 'sent'))
        .catch((error: unknown) => {
          setMessageStatus(conversationId, message.id, 'failed');
          pushToast(
            errorText(error, `${person?.name ?? 'That phone'} did not get the message. Move closer and try again.`),
            'info',
          );
        });
    },
    [commit, native, pushToast, setMessageStatus],
  );

  const pickNotification = useCallback(
    (notification: AppNotification) => {
      const s = stateRef.current;
      if (!s) return;
      const updated: AppState = {
        ...s,
        notifications: s.notifications.map((item) =>
          item.id === notification.id ? { ...item, read: true } : item,
        ),
      };
      commit(updated);
      setNotificationsOpen(false);

      if (notification.kind === 'request') {
        setTab('requests');
        return;
      }
      if (notification.personId) {
        const conversation = updated.conversations.find((item) => item.personId === notification.personId);
        if (conversation) openChat(conversation.id);
        else setTab('requests');
      }
    },
    [commit, openChat],
  );

  const markAllRead = useCallback(() => {
    const s = stateRef.current;
    if (!s) return;
    commit({ ...s, notifications: s.notifications.map((notification) => ({ ...notification, read: true })) });
  }, [commit]);

  const changeTab = useCallback((nextTab: Tab) => {
    setTab(nextTab);
    setSelectedPersonId(null);
    setNotificationsOpen(false);
  }, []);

  const closeChat = useCallback(() => {
    setActiveChatId(null);
    activeChatRef.current = null;
  }, []);

  const nearbyPeople = state
    ? Object.keys(nearbySeen)
        .map((mac) => state.people[mac])
        .filter((person): person is NearbyPerson => Boolean(person))
        .sort((a, b) => a.distance - b.distance)
    : [];

  const activeConversation =
    state && activeChatId ? state.conversations.find((item) => item.id === activeChatId) ?? null : null;
  const activePerson = activeConversation && state ? state.people[activeConversation.personId] ?? null : null;

  const selectedPerson = state && selectedPersonId ? state.people[selectedPersonId] ?? null : null;
  const selectedInfo =
    state && selectedPerson
      ? relationFor(selectedPerson.id, state.requestsIn, state.requestsOut, state.conversations)
      : null;

  const unreadNotifications = state ? state.notifications.filter((item) => !item.read).length : 0;
  const unreadChats = state ? state.conversations.reduce((sum, item) => sum + item.unread, 0) : 0;

  return (
    <div className="stage">
      <aside className="stage-copy">
        <span className="stage-mark">
          blip<span>.</span>
        </span>
        <p className="stage-kicker">
          <i /> OFFLINE-FIRST NEARBY CHAT
        </p>
        <h1>
          People nearby.
          <br />
          <em>Even offline.</em>
        </h1>
        <p className="stage-desc">
          See who is around you on a radar, send a request, and chat with text, photos, and voice notes. No internet
          or Wi-Fi needed.
        </p>
        <div className="stage-chips">
          <span>
            <i /> Radar discovery
          </span>
          <span>
            <i /> Private requests
          </span>
          <span>
            <i /> Photo + voice chat
          </span>
        </div>
        <p className="stage-note">
          Real Bluetooth chat works in the Android app. A web browser cannot find nearby phones.
        </p>
      </aside>

      <div className="phone-shell">
        <div className="phone-screen">
          {!state ? (
            <Onboarding onCreate={createAccount} />
          ) : activeConversation && activePerson ? (
            <ChatView
              key={activeConversation.id}
              conversation={activeConversation}
              person={activePerson}
              onBack={closeChat}
              onSend={(payload) => sendMessage(activeConversation.id, payload)}
              onNotify={pushToast}
            />
          ) : (
            <>
              <AppHeader
                unread={unreadNotifications}
                isOnline={isOnline}
                onBell={() => setNotificationsOpen(true)}
              />
              <main className="screen-body" key={tab}>
                {tab === 'radar' && (
                  <RadarScreen
                    account={state.account}
                    supported={native}
                    bluetoothOn={state.bluetoothOn}
                    people={nearbyPeople}
                    requestsIn={state.requestsIn}
                    requestsOut={state.requestsOut}
                    conversations={state.conversations}
                    onToggleBluetooth={toggleBluetooth}
                    onOpenPerson={openPerson}
                    onOpenRequests={() => changeTab('requests')}
                  />
                )}
                {tab === 'chats' && (
                  <ChatsScreen
                    conversations={state.conversations}
                    people={state.people}
                    onOpenChat={openChat}
                    onGoRadar={() => changeTab('radar')}
                  />
                )}
                {tab === 'requests' && (
                  <RequestsScreen
                    requestsIn={state.requestsIn}
                    requestsOut={state.requestsOut}
                    people={state.people}
                    onAccept={acceptRequest}
                    onDecline={declineRequest}
                    onGoRadar={() => changeTab('radar')}
                  />
                )}
                {tab === 'profile' && (
                  <ProfileScreen
                    account={state.account}
                    bluetoothOn={state.bluetoothOn}
                    supported={native}
                    conversationCount={state.conversations.length}
                    onToggleBluetooth={toggleBluetooth}
                    onSignOut={resetAll}
                    onStartOver={resetAll}
                  />
                )}
              </main>
              <BottomNav
                active={tab}
                chatBadge={unreadChats}
                requestBadge={state.requestsIn.length}
                onChange={changeTab}
              />
            </>
          )}

          {state && selectedPerson && selectedInfo && state.bluetoothOn && (
            <PersonSheet
              person={selectedPerson}
              account={state.account}
              relation={selectedInfo.relation}
              requestId={selectedInfo.requestId}
              conversationId={selectedInfo.conversationId}
              onClose={() => setSelectedPersonId(null)}
              onSendRequest={sendRequest}
              onAccept={acceptRequest}
              onDecline={declineRequest}
              onOpenChat={openChat}
            />
          )}

          {state && notificationsOpen && (
            <NotificationsSheet
              notifications={state.notifications}
              onClose={() => setNotificationsOpen(false)}
              onMarkAllRead={markAllRead}
              onPick={pickNotification}
            />
          )}

          {toasts.length > 0 && (
            <div className="toasts" aria-live="polite">
              {toasts.map((toast) => {
                const ToastGlyph = TOAST_ICONS[toast.icon];
                return (
                  <div key={toast.id} className="toast">
                    <span className="toast-icon">
                      <ToastGlyph size={15} strokeWidth={2.6} />
                    </span>
                    <span>{toast.text}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
