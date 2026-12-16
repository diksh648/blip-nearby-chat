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
import { ChatView } from './components/ChatView';
import { ChatsScreen } from './components/ChatsScreen';
import { NotificationsSheet } from './components/NotificationsSheet';
import { Onboarding, type AccountDraft } from './components/Onboarding';
import { PersonSheet, RadarScreen, relationFor } from './components/RadarScreen';
import { ProfileScreen } from './components/ProfileScreen';
import { RequestsScreen } from './components/RequestsScreen';
import { PEOPLE, PERSON_MAP, REPLIES } from './data';
import type {
  Account,
  AppNotification,
  AppState,
  Conversation,
  Message,
  NewMessagePayload,
  PendingReply,
  Tab,
  ToastIcon,
  ToastItem,
} from './types';
import { firstNameOf, uid } from './utils';

const STORAGE_KEY = 'blip.state.v1';

function loadState(): AppState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AppState> | null;
    if (!parsed || parsed.version !== 1 || !parsed.account || typeof parsed.account.name !== 'string') {
      return null;
    }
    return {
      version: 1,
      account: parsed.account,
      bluetoothOn: parsed.bluetoothOn ?? true,
      requestsIn: parsed.requestsIn ?? [],
      requestsOut: parsed.requestsOut ?? [],
      conversations: parsed.conversations ?? [],
      notifications: parsed.notifications ?? [],
      pendingReplies: parsed.pendingReplies ?? [],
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

  // Simulated nearby phones accept requests and answer messages after a short delay.
  useEffect(() => {
    if (!signedIn) return;

    const timer = window.setInterval(() => {
      const s = stateRef.current;
      if (!s) return;
      const now = Date.now();
      let next = s;
      const alerts: { text: string; icon: ToastIcon }[] = [];
      const myFirst = firstNameOf(s.account.name);

      if (next.requestsOut.some((request) => request.acceptAt <= now)) {
        const due = next.requestsOut.filter((request) => request.acceptAt <= now);
        let conversations = [...next.conversations];
        let notifications = [...next.notifications];

        for (const request of due) {
          const person = PERSON_MAP[request.personId];
          if (!person) continue;
          const createdAt = Date.now();
          const openChatId = activeChatRef.current;
          const existing = conversations.find((conversation) => conversation.personId === request.personId);

          if (existing) {
            const message: Message = {
              id: uid('m'),
              from: 'them',
              kind: 'text',
              text: `Hey ${myFirst}! Thanks for the request 👋`,
              createdAt,
            };
            conversations = conversations.map((conversation) =>
              conversation.id === existing.id
                ? {
                    ...conversation,
                    messages: [...conversation.messages, message],
                    unread: conversation.id === openChatId ? 0 : conversation.unread + 1,
                    lastActivity: createdAt,
                  }
                : conversation,
            );
          } else {
            const greeting: Message = {
              id: uid('m'),
              from: 'them',
              kind: 'text',
              text: person.greeting.replace('{name}', myFirst),
              createdAt,
            };
            const newConversation: Conversation = {
              id: uid('c'),
              personId: request.personId,
              messages: [greeting],
              unread: 1,
              lastActivity: createdAt,
            };
            conversations = [newConversation, ...conversations];
          }

          notifications = [
            {
              id: uid('n'),
              kind: 'accepted',
              personId: request.personId,
              title: 'Request accepted',
              body: `${person.name} accepted your request. Say hi!`,
              createdAt,
              read: false,
            },
            ...notifications,
          ];
          alerts.push({ text: `${person.name} accepted your request`, icon: 'check' });
        }

        next = {
          ...next,
          conversations,
          notifications,
          requestsOut: next.requestsOut.filter((request) => request.acceptAt > now),
        };
      }

      if (next.pendingReplies.some((reply) => reply.dueAt <= now)) {
        const dueReplies = next.pendingReplies.filter((reply) => reply.dueAt <= now);
        let conversations = [...next.conversations];
        let notifications = [...next.notifications];

        for (const reply of dueReplies) {
          const conversation = conversations.find((item) => item.id === reply.conversationId);
          if (!conversation) continue;
          const person = PERSON_MAP[conversation.personId];
          if (!person) continue;
          const createdAt = Date.now();
          const message: Message = {
            id: uid('m'),
            from: 'them',
            kind: 'text',
            text: reply.text,
            createdAt,
          };
          const isOpen = activeChatRef.current === conversation.id;

          conversations = conversations.map((item) =>
            item.id === conversation.id
              ? {
                  ...item,
                  messages: [...item.messages, message],
                  unread: isOpen ? 0 : item.unread + 1,
                  lastActivity: createdAt,
                }
              : item,
          );
          notifications = [
            {
              id: uid('n'),
              kind: 'message',
              personId: conversation.personId,
              title: person.name,
              body: reply.text,
              createdAt,
              read: isOpen,
            },
            ...notifications,
          ];
          if (!isOpen) alerts.push({ text: `New message from ${person.name}`, icon: 'message' });
        }

        next = {
          ...next,
          conversations,
          notifications,
          pendingReplies: next.pendingReplies.filter((reply) => reply.dueAt > now),
        };
      }

      if (next !== s) commit(next);
      alerts.forEach((alert) => pushToast(alert.text, alert.icon));
    }, 600);

    return () => window.clearInterval(timer);
  }, [signedIn, commit, pushToast]);

  const createAccount = useCallback(
    (draft: AccountDraft) => {
      const now = Date.now();
      const account: Account = { ...draft, id: uid('u'), createdAt: now };
      const maya = PEOPLE[0];
      const seeded: AppState = {
        version: 1,
        account,
        bluetoothOn: true,
        requestsIn: [{ id: uid('r'), personId: maya.id, createdAt: now - 45_000 }],
        requestsOut: [],
        conversations: [],
        notifications: [
          {
            id: uid('n'),
            kind: 'request',
            personId: maya.id,
            title: 'New request',
            body: `${maya.name} wants to chat with you.`,
            createdAt: now - 45_000,
            read: false,
          },
        ],
        pendingReplies: [],
        createdAt: now,
      };
      warnedStorageRef.current = false;
      commit(seeded);
      setTab('radar');
      setActiveChatId(null);
      activeChatRef.current = null;
      setSelectedPersonId(null);
      setNotificationsOpen(false);
      pushToast(`Welcome, ${firstNameOf(account.name)}! Tap someone on the radar to say hi.`, 'info');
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
      const person = PERSON_MAP[personId];
      if (!person) return;
      const existing = relationFor(personId, s.requestsIn, s.requestsOut, s.conversations);
      if (existing.relation !== 'none') {
        setSelectedPersonId(null);
        if (existing.relation === 'chat' && existing.conversationId) openChat(existing.conversationId);
        return;
      }
      const now = Date.now();
      commit({
        ...s,
        requestsOut: [
          ...s.requestsOut,
          { id: uid('or'), personId, createdAt: now, acceptAt: now + 2400 },
        ],
      });
      setSelectedPersonId(null);
      pushToast(`Request sent to ${person.name}`, 'user');
    },
    [commit, openChat, pushToast],
  );

  const acceptRequest = useCallback(
    (requestId: string) => {
      const s = stateRef.current;
      if (!s) return;
      const request = s.requestsIn.find((item) => item.id === requestId);
      if (!request) return;
      const person = PERSON_MAP[request.personId];
      if (!person) return;

      const now = Date.now();
      let conversations = [...s.conversations];
      let conversation = conversations.find((item) => item.personId === request.personId);
      if (!conversation) {
        conversation = {
          id: uid('c'),
          personId: request.personId,
          messages: [],
          unread: 0,
          lastActivity: now,
        };
        conversations = [conversation, ...conversations];
      }

      const relatedIds = new Set(
        s.requestsIn.filter((item) => item.personId === request.personId).map((item) => item.id),
      );
      const notifications = s.notifications.map((notification) =>
        notification.kind === 'request' && notification.personId === request.personId
          ? { ...notification, read: true }
          : notification,
      );

      commit({
        ...s,
        requestsIn: s.requestsIn.filter((item) => !relatedIds.has(item.id)),
        conversations,
        notifications,
      });
      setTab('chats');
      setActiveChatId(conversation.id);
      activeChatRef.current = conversation.id;
      setNotificationsOpen(false);
      setSelectedPersonId(null);
      pushToast(`You and ${person.name} can chat now`, 'check');
    },
    [commit, pushToast],
  );

  const declineRequest = useCallback(
    (requestId: string) => {
      const s = stateRef.current;
      if (!s) return;
      const request = s.requestsIn.find((item) => item.id === requestId);
      if (!request) return;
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
    [commit, pushToast],
  );

  const sendMessage = useCallback(
    (conversationId: string, payload: NewMessagePayload) => {
      const s = stateRef.current;
      if (!s) return;
      const conversation = s.conversations.find((item) => item.id === conversationId);
      if (!conversation) return;

      const now = Date.now();
      const mineCount = conversation.messages.filter((message) => message.from === 'me').length;
      const waitingCount = s.pendingReplies.filter((reply) => reply.conversationId === conversationId).length;
      const options = REPLIES[payload.kind];
      const replyText = options[(mineCount + waitingCount) % options.length];

      const message: Message = {
        id: uid('m'),
        from: 'me',
        kind: payload.kind,
        text: payload.text,
        media: payload.media,
        duration: payload.duration,
        createdAt: now,
      };
      const reply: PendingReply = {
        id: uid('pr'),
        conversationId,
        dueAt: now + 1500 + Math.random() * 500,
        text: replyText,
      };

      commit({
        ...s,
        conversations: s.conversations.map((item) =>
          item.id === conversationId
            ? { ...item, messages: [...item.messages, message], unread: 0, lastActivity: now }
            : item,
        ),
        pendingReplies: [...s.pendingReplies, reply],
      });
    },
    [commit],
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

  const activeConversation =
    state && activeChatId ? state.conversations.find((item) => item.id === activeChatId) ?? null : null;
  const activePerson = activeConversation ? PERSON_MAP[activeConversation.personId] ?? null : null;
  const isTyping =
    state && activeConversation
      ? state.pendingReplies.some((reply) => reply.conversationId === activeConversation.id)
      : false;

  const selectedPerson = selectedPersonId ? PERSON_MAP[selectedPersonId] ?? null : null;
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
        <p className="stage-note">Interactive preview. Nearby phones are simulated in this browser.</p>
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
              isTyping={isTyping}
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
                    bluetoothOn={state.bluetoothOn}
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
                    onOpenChat={openChat}
                    onGoRadar={() => changeTab('radar')}
                  />
                )}
                {tab === 'requests' && (
                  <RequestsScreen
                    requestsIn={state.requestsIn}
                    requestsOut={state.requestsOut}
                    onAccept={acceptRequest}
                    onDecline={declineRequest}
                    onGoRadar={() => changeTab('radar')}
                  />
                )}
                {tab === 'profile' && (
                  <ProfileScreen
                    account={state.account}
                    bluetoothOn={state.bluetoothOn}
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
