import { MessageCircle, Radar } from 'lucide-react';
import type { Conversation, NearbyPerson } from '../types';
import { formatRelative, previewOf, sortedConversations } from '../utils';
import { Avatar } from './Avatar';

interface ChatsScreenProps {
  conversations: Conversation[];
  people: Record<string, NearbyPerson>;
  onOpenChat: (conversationId: string) => void;
  onGoRadar: () => void;
}

export function ChatsScreen({ conversations, people, onOpenChat, onGoRadar }: ChatsScreenProps) {
  const ordered = sortedConversations(conversations);
  const totalUnread = conversations.reduce((sum, conversation) => sum + conversation.unread, 0);

  return (
    <div className="screen-scroll chats-screen">
      <div className="page-head">
        <p className="eyebrow">YOUR PEOPLE</p>
        <h2 className="page-title">
          Messages<span className="coral">.</span>
        </h2>
        <p className="page-sub">
          {ordered.length > 0
            ? `${ordered.length} ${ordered.length === 1 ? 'phone' : 'phones'} · ${totalUnread} unread`
            : 'Your nearby conversations will live here.'}
        </p>
      </div>

      {ordered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-art" aria-hidden="true">
            <span className="empty-bubble empty-bubble-1">
              <MessageCircle size={22} />
            </span>
            <span className="empty-bubble empty-bubble-2">
              <Radar size={20} />
            </span>
          </div>
          <h3>
            No chats yet<span className="coral">.</span>
          </h3>
          <p>Send a request from the radar. When someone accepts, they show up right here.</p>
          <button type="button" className="btn btn-primary" onClick={onGoRadar}>
            <Radar size={17} /> Find people nearby
          </button>
        </div>
      ) : (
        <div className="chat-list">
          {ordered.map((conversation) => {
            const person = people[conversation.personId];
            if (!person) return null;
            const last = conversation.messages[conversation.messages.length - 1];
            const mine = last?.from === 'me';
            return (
              <button
                key={conversation.id}
                type="button"
                className={`chat-row ${conversation.unread > 0 ? 'has-unread' : ''}`}
                onClick={() => onOpenChat(conversation.id)}
              >
                <span className="chat-avatar">
                  <Avatar name={person.name} color={person.color} size={54} ring />
                  <span className="online-dot" />
                </span>
                <span className="chat-row-body">
                  <span className="chat-row-top">
                    <strong>{person.name}</strong>
                    <time>{formatRelative(conversation.lastActivity)}</time>
                  </span>
                  <span className="chat-row-bottom">
                    <span className="chat-preview">{previewOf(last, mine)}</span>
                    {conversation.unread > 0 && <span className="unread-pill">{conversation.unread}</span>}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
