import { Bell, Check, CheckCheck, MessageCircle, UserPlus, X } from 'lucide-react';
import type { AppNotification } from '../types';
import { formatRelative } from '../utils';

interface NotificationsSheetProps {
  notifications: AppNotification[];
  onClose: () => void;
  onMarkAllRead: () => void;
  onPick: (notification: AppNotification) => void;
}

export function NotificationsSheet({ notifications, onClose, onMarkAllRead, onPick }: NotificationsSheetProps) {
  const unread = notifications.filter((notification) => !notification.read).length;
  const ordered = [...notifications].sort((a, b) => b.createdAt - a.createdAt);

  return (
    <div className="sheet-layer sheet-layer-top">
      <button type="button" className="sheet-backdrop" aria-label="Close notifications" onClick={onClose} />
      <section className="sheet notif-sheet" role="dialog" aria-modal="true" aria-label="Notifications">
        <span className="sheet-grip" />
        <div className="notif-head">
          <div>
            <h3>
              Notifications<span className="coral">.</span>
            </h3>
            <p>{unread > 0 ? `${unread} unread` : 'You are all caught up'}</p>
          </div>
          <div className="notif-head-actions">
            {unread > 0 && (
              <button type="button" className="text-btn" onClick={onMarkAllRead}>
                <CheckCheck size={15} /> Mark all read
              </button>
            )}
            <button type="button" className="icon-btn" aria-label="Close notifications" onClick={onClose}>
              <X size={18} />
            </button>
          </div>
        </div>

        {ordered.length === 0 ? (
          <div className="notif-empty">
            <span>
              <Bell size={22} />
            </span>
            <strong>Nothing yet</strong>
            <p>New requests and messages will show up here.</p>
          </div>
        ) : (
          <div className="notif-list">
            {ordered.map((notification) => (
              <button
                key={notification.id}
                type="button"
                className={`notif-item notif-${notification.kind} ${notification.read ? '' : 'unread'}`}
                onClick={() => onPick(notification)}
              >
                <span className="notif-icon">
                  {notification.kind === 'request' && <UserPlus size={17} />}
                  {notification.kind === 'accepted' && <Check size={18} strokeWidth={2.8} />}
                  {notification.kind === 'message' && <MessageCircle size={17} />}
                </span>
                <span className="notif-body">
                  <strong>{notification.title}</strong>
                  <span>{notification.body}</span>
                </span>
                <span className="notif-meta">
                  <time>{formatRelative(notification.createdAt)}</time>
                  {!notification.read && <i className="notif-unread-dot" />}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
