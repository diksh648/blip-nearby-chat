import { Bluetooth, Check, LogOut, RotateCcw, WifiOff } from 'lucide-react';
import type { Account } from '../types';
import { Avatar } from './Avatar';

interface ProfileScreenProps {
  account: Account;
  bluetoothOn: boolean;
  supported: boolean;
  conversationCount: number;
  onToggleBluetooth: () => void;
  onSignOut: () => void;
  onStartOver: () => void;
}

export function ProfileScreen({
  account,
  bluetoothOn,
  supported,
  conversationCount,
  onToggleBluetooth,
  onSignOut,
  onStartOver,
}: ProfileScreenProps) {
  return (
    <div className="screen-scroll profile-screen">
      <div className="page-head">
        <p className="eyebrow">YOUR PROFILE</p>
        <h2 className="page-title">
          That&apos;s you<span className="coral">.</span>
        </h2>
      </div>

      <section className="profile-card">
        <Avatar name={account.name} color={account.color} size={88} ring />
        <h3>{account.name}</h3>
        <p className="person-handle">@{account.handle}</p>
        {account.bio ? (
          <p className="profile-bio">{account.bio}</p>
        ) : (
          <p className="profile-bio muted">No bio yet. Your neighbours will still see your name and interests.</p>
        )}
        <div className="profile-tags">
          {account.interests.length > 0 ? (
            account.interests.map((interest) => (
              <span key={interest} className="tag tag-shared">
                {interest}
              </span>
            ))
          ) : (
            <span className="muted">No interests picked yet.</span>
          )}
        </div>
      </section>

      <div className="stat-row">
        <div className="stat">
          <strong>{conversationCount}</strong>
          <span>{conversationCount === 1 ? 'Chat' : 'Chats'}</span>
        </div>
        <div className="stat">
          <strong>{account.interests.length}</strong>
          <span>Interests</span>
        </div>
        <div className="stat">
          <strong>
            10<small>m</small>
          </strong>
          <span>Bluetooth range</span>
        </div>
      </div>

      <section className="settings-card" aria-label="Settings">
        <div className="setting-row">
          <span className="setting-icon">
            <Bluetooth size={18} />
          </span>
          <span className="setting-text">
            <strong>Bluetooth</strong>
            <small>
              {!supported
                ? 'Needs the Android app'
                : bluetoothOn
                  ? 'Visible and scanning nearby'
                  : 'Hidden from nearby people'}
            </small>
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={bluetoothOn && supported}
            aria-label="Bluetooth"
            className={`switch ${bluetoothOn && supported ? 'on' : ''}`}
            disabled={!supported}
            onClick={onToggleBluetooth}
          >
            <span />
          </button>
        </div>
        <div className="setting-row">
          <span className="setting-icon">
            <WifiOff size={18} />
          </span>
          <span className="setting-text">
            <strong>Offline ready</strong>
            <small>Chats stay on this phone. No account server needed.</small>
          </span>
          <span className="setting-ok" aria-label="Works offline">
            <Check size={16} strokeWidth={2.8} />
          </span>
        </div>
      </section>

      <p className="profile-note">
        {supported
          ? 'Blip uses your phone’s real Bluetooth to find other Blip phones nearby. A phone shows up only when it has Blip open with Bluetooth on.'
          : 'Bluetooth nearby chat works only in the Android app. This browser cannot find real phones.'}
      </p>

      <div className="profile-actions">
        <button type="button" className="btn btn-ghost btn-block" onClick={onStartOver}>
          <RotateCcw size={17} /> Delete account and start over
        </button>
        <button type="button" className="btn btn-ghost btn-block btn-danger" onClick={onSignOut}>
          <LogOut size={17} /> Sign out
        </button>
      </div>
    </div>
  );
}
