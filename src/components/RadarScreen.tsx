import {
  Bluetooth,
  BluetoothOff,
  Check,
  ChevronRight,
  Clock,
  MessageCircle,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import type { Account, Conversation, IncomingRequest, NearbyPerson, OutgoingRequest } from '../types';
import { firstNameOf } from '../utils';
import { Avatar } from './Avatar';

export type PersonRelation = 'none' | 'incoming' | 'pending' | 'chat';

export function relationFor(
  personId: string,
  requestsIn: IncomingRequest[],
  requestsOut: OutgoingRequest[],
  conversations: Conversation[],
): { relation: PersonRelation; requestId?: string; conversationId?: string } {
  const incoming = requestsIn.find((request) => request.personId === personId);
  if (incoming) return { relation: 'incoming', requestId: incoming.id };
  const outgoing = requestsOut.find((request) => request.personId === personId);
  if (outgoing) return { relation: 'pending', requestId: outgoing.id };
  const conversation = conversations.find((item) => item.personId === personId);
  if (conversation) return { relation: 'chat', conversationId: conversation.id };
  return { relation: 'none' };
}

interface RadarArtProps {
  account: Account;
  supported: boolean;
  bluetoothOn: boolean;
  people: NearbyPerson[];
  getRelation: (personId: string) => PersonRelation;
  onPick: (personId: string) => void;
}

export function RadarArt({ account, supported, bluetoothOn, people, getRelation, onPick }: RadarArtProps) {
  if (!supported) {
    return (
      <div className="radar radar-disabled" aria-label="Bluetooth radar needs the Android app">
        <div className="radar-off">
          <span className="radar-off-icon">
            <BluetoothOff size={26} />
          </span>
          <strong>Bluetooth is on your phone</strong>
          <p>A web browser cannot see nearby phones.</p>
          <span className="radar-off-note">Install the Blip Android app on both phones.</span>
        </div>
      </div>
    );
  }

  if (!bluetoothOn) {
    return (
      <div className="radar radar-disabled" aria-label="Radar paused because Bluetooth is off">
        <div className="radar-off">
          <span className="radar-off-icon">
            <BluetoothOff size={26} />
          </span>
          <strong>Bluetooth is off</strong>
          <p>Turn it on to see who is nearby.</p>
          <span className="radar-off-note">You are hidden while it is off.</span>
        </div>
      </div>
    );
  }

  return (
    <div className="radar" role="group" aria-label="Radar showing people near you">
      <div className="radar-ring radar-ring-1" />
      <div className="radar-ring radar-ring-2" />
      <div className="radar-ring radar-ring-3" />
      <div className="radar-axis radar-axis-h" />
      <div className="radar-axis radar-axis-v" />
      <div className="radar-sweep" />
      <span className="radar-label radar-label-tl">SCANNING</span>
      <span className="radar-label radar-label-br">~10 m</span>

      <div className="radar-me">
        <div className="radar-me-avatar">
          <Avatar name={account.name} color={account.color} size={54} />
        </div>
        <span className="radar-me-tag">You</span>
      </div>

      {people.map((person) => {
        const angle = (person.angle * Math.PI) / 180;
        const left = 50 + Math.cos(angle) * person.radius * 42;
        const top = 50 + Math.sin(angle) * person.radius * 42;
        const relation = getRelation(person.id);
        return (
          <button
            key={person.id}
            type="button"
            className={`blip blip-${relation}`}
            style={{ left: `${left}%`, top: `${top}%` }}
            onClick={() => onPick(person.id)}
            aria-label={`${person.name}, about ${person.distance} meters away${relation === 'incoming' ? ', wants to chat' : ''}`}
          >
            <span className="blip-avatar">
              <Avatar name={person.name} color={person.color} size={40} ring />
              {relation === 'incoming' && <span className="blip-dot blip-dot-incoming" />}
              {relation === 'pending' && <span className="blip-dot blip-dot-pending" />}
              {relation === 'chat' && <span className="blip-dot blip-dot-chat" />}
            </span>
            <span className="blip-label">
              {firstNameOf(person.name)} · {person.distance}m
            </span>
          </button>
        );
      })}
    </div>
  );
}

interface RadarScreenProps {
  account: Account;
  supported: boolean;
  bluetoothOn: boolean;
  people: NearbyPerson[];
  requestsIn: IncomingRequest[];
  requestsOut: OutgoingRequest[];
  conversations: Conversation[];
  onToggleBluetooth: () => void;
  onOpenPerson: (personId: string) => void;
  onOpenRequests: () => void;
}

const RELATION_LABEL: Record<PersonRelation, string> = {
  none: '',
  incoming: 'Wants to chat',
  pending: 'Requested',
  chat: 'Chatting',
};

export function RadarScreen({
  account,
  supported,
  bluetoothOn,
  people,
  requestsIn,
  requestsOut,
  conversations,
  onToggleBluetooth,
  onOpenPerson,
  onOpenRequests,
}: RadarScreenProps) {
  const getRelation = (personId: string) => relationFor(personId, requestsIn, requestsOut, conversations).relation;
  const incomingCount = requestsIn.length;

  let subText: string;
  if (!supported) {
    subText = 'Bluetooth nearby chat works in the Android app. Open Blip on two Android phones near each other.';
  } else if (!bluetoothOn) {
    subText = 'Bluetooth is off. Turn it on to start finding people.';
  } else if (people.length === 0) {
    subText = 'Looking for nearby Blip phones. Ask the other person to open Blip and turn Bluetooth on.';
  } else {
    subText = `${people.length} ${people.length === 1 ? 'phone is' : 'phones are'} nearby. Tap someone to say hi.`;
  }

  return (
    <div className="screen-scroll radar-screen">
      <div className="radar-heading">
        <div>
          <p className="eyebrow">NEARBY NOW</p>
          <h2 className="page-title">
            Hey, {firstNameOf(account.name)}
            <span className="coral">.</span>
          </h2>
        </div>
        <button
          type="button"
          className={`bt-toggle ${bluetoothOn && supported ? 'on' : ''}`}
          onClick={onToggleBluetooth}
          disabled={!supported}
          aria-pressed={bluetoothOn && supported}
          aria-label={bluetoothOn ? 'Turn Bluetooth off' : 'Turn Bluetooth on'}
        >
          <Bluetooth size={15} strokeWidth={2.5} />
          {bluetoothOn && supported ? 'On' : 'Off'}
        </button>
      </div>
      <p className="page-sub radar-sub">{subText}</p>

      <RadarArt
        account={account}
        supported={supported}
        bluetoothOn={bluetoothOn}
        people={people}
        getRelation={getRelation}
        onPick={onOpenPerson}
      />

      <div className="radar-legend">
        {supported && bluetoothOn ? (
          <span className="legend-scan">
            <i className="live-dot" /> Scanning nearby
          </span>
        ) : (
          <span className="legend-scan legend-off">Not scanning</span>
        )}
        <span>Bluetooth range</span>
      </div>

      {supported && bluetoothOn && (
        <p style={{ margin: '-6px 0 14px', fontSize: 11.5, lineHeight: 1.45, textAlign: 'center', opacity: 0.7 }}>
          If Android asks to make your phone visible, tap Allow. Keep this screen open.
        </p>
      )}

      {incomingCount > 0 && (
        <button type="button" className="incoming-banner" onClick={onOpenRequests}>
          <span className="incoming-banner-icon">
            <UserPlus size={17} />
          </span>
          <span>
            <strong>
              {incomingCount === 1
                ? `${incomingCount} person wants to chat`
                : `${incomingCount} people want to chat`}
            </strong>
            <small>Open requests to accept</small>
          </span>
          <ChevronRight size={18} />
        </button>
      )}

      <div className="section-heading">
        <h3>People around you</h3>
        <span className="count-pill">{supported && bluetoothOn ? people.length : 0}</span>
      </div>

      {!supported ? (
        <div className="people-empty">
          <BluetoothOff size={20} />
          <p>No nearby phones in a browser. Use the Blip Android app for real Bluetooth chat.</p>
        </div>
      ) : !bluetoothOn ? (
        <div className="people-empty">
          <BluetoothOff size={20} />
          <p>No one to show while Bluetooth is off.</p>
        </div>
      ) : people.length === 0 ? (
        <div className="people-empty">
          <Bluetooth size={20} />
          <p>No one found yet. Both phones need Blip open, Bluetooth on, and to be within about 10 m.</p>
        </div>
      ) : (
        <div className="people-list">
          {people.map((person) => {
            const relation = getRelation(person.id);
            const shared = person.interests.filter((interest) => account.interests.includes(interest));
            const tags = shared.length > 0 ? shared.slice(0, 2) : person.interests.slice(0, 2);
            return (
              <button
                key={person.id}
                type="button"
                className={`person-card ${relation !== 'none' ? `has-${relation}` : ''}`}
                onClick={() => onOpenPerson(person.id)}
              >
                <Avatar name={person.name} color={person.color} size={50} ring />
                <span className="person-info">
                  <span className="person-top">
                    <strong>{person.name}</strong>
                    {relation !== 'none' && (
                      <span className={`relation-chip relation-${relation}`}>{RELATION_LABEL[relation]}</span>
                    )}
                  </span>
                  <span className="person-line">
                    {person.handle ? `@${person.handle} · ` : ''}about {person.distance} m away
                  </span>
                  {tags.length > 0 && (
                    <span className="person-tags">
                      {tags.map((tag) => (
                        <span key={tag} className={`mini-tag ${shared.includes(tag) ? 'shared' : ''}`}>
                          {tag}
                        </span>
                      ))}
                      {shared.length > 0 && <span className="shared-hint">shared</span>}
                    </span>
                  )}
                </span>
                <ChevronRight size={17} className="person-chevron" />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface PersonSheetProps {
  person: NearbyPerson;
  account: Account;
  relation: PersonRelation;
  onClose: () => void;
  onSendRequest: (personId: string) => void;
  onAccept: (requestId: string) => void;
  onDecline: (requestId: string) => void;
  onOpenChat: (conversationId: string) => void;
  requestId?: string;
  conversationId?: string;
}

export function PersonSheet({
  person,
  account,
  relation,
  requestId,
  conversationId,
  onClose,
  onSendRequest,
  onAccept,
  onDecline,
  onOpenChat,
}: PersonSheetProps) {
  const shared = person.interests.filter((interest) => account.interests.includes(interest));
  const known = person.handle.length > 0 || person.bio.length > 0 || person.interests.length > 0;

  return (
    <div className="sheet-layer">
      <button type="button" className="sheet-backdrop" aria-label="Close profile" onClick={onClose} />
      <section className="sheet person-sheet" role="dialog" aria-modal="true" aria-label={`${person.name} profile`}>
        <span className="sheet-grip" />
        <button type="button" className="icon-btn sheet-close" aria-label="Close profile" onClick={onClose}>
          <X size={18} />
        </button>

        <div className="person-sheet-top">
          <Avatar name={person.name} color={person.color} size={76} ring />
          <div>
            <h3>
              {person.name}
              <span className="coral">.</span>
            </h3>
            {person.handle && <p className="person-handle">@{person.handle}</p>}
            <span className="distance-pill">
              <Bluetooth size={12} strokeWidth={2.6} /> about {person.distance} m away
            </span>
          </div>
        </div>

        {person.bio && <p className="person-sheet-bio">{person.bio}</p>}
        {!known && (
          <p className="person-sheet-bio">
            You found this phone over Bluetooth. Send a request to see their profile and start chatting.
          </p>
        )}

        {person.interests.length > 0 && (
          <div className="person-sheet-tags">
            {person.interests.map((interest) => (
              <span key={interest} className={`tag ${shared.includes(interest) ? 'tag-shared' : ''}`}>
                {interest}
              </span>
            ))}
          </div>
        )}

        {shared.length > 0 && (
          <p className="shared-note">
            <Sparkles size={14} /> You both like {shared.join(' & ')}
          </p>
        )}

        <div className="sheet-actions">
          {relation === 'chat' && (
            <>
              <button
                type="button"
                className="btn btn-primary btn-lg btn-block"
                onClick={() => conversationId && onOpenChat(conversationId)}
              >
                <MessageCircle size={18} /> Open chat
              </button>
              <p className="sheet-hint">You are already connected. Say hi!</p>
            </>
          )}

          {relation === 'incoming' && (
            <>
              <button
                type="button"
                className="btn btn-primary btn-lg btn-block"
                onClick={() => requestId && onAccept(requestId)}
              >
                <Check size={19} /> Accept request
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-block"
                onClick={() => requestId && onDecline(requestId)}
              >
                Decline
              </button>
            </>
          )}

          {relation === 'pending' && (
            <>
              <button type="button" className="btn btn-waiting btn-lg btn-block" disabled>
                <Clock size={18} /> Request sent
              </button>
              <p className="sheet-hint">We will notify you as soon as they answer.</p>
            </>
          )}

          {relation === 'none' && (
            <>
              <button
                type="button"
                className="btn btn-primary btn-lg btn-block"
                onClick={() => onSendRequest(person.id)}
              >
                <UserPlus size={19} /> Send request
              </button>
              <p className="sheet-hint">They get a notification. Chat opens when they accept.</p>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
