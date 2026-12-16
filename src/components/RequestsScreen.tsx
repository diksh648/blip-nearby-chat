import { Check, Clock, Inbox, Radar, UserPlus, X } from 'lucide-react';
import type { IncomingRequest, NearbyPerson, OutgoingRequest } from '../types';
import { firstNameOf, formatRelative } from '../utils';
import { Avatar } from './Avatar';

interface RequestsScreenProps {
  requestsIn: IncomingRequest[];
  requestsOut: OutgoingRequest[];
  people: Record<string, NearbyPerson>;
  onAccept: (requestId: string) => void;
  onDecline: (requestId: string) => void;
  onGoRadar: () => void;
}

export function RequestsScreen({
  requestsIn,
  requestsOut,
  people,
  onAccept,
  onDecline,
  onGoRadar,
}: RequestsScreenProps) {
  const incoming = [...requestsIn].sort((a, b) => b.createdAt - a.createdAt);
  const outgoing = [...requestsOut].sort((a, b) => b.createdAt - a.createdAt);
  const empty = incoming.length === 0 && outgoing.length === 0;

  return (
    <div className="screen-scroll requests-screen">
      <div className="page-head">
        <p className="eyebrow">CONNECTIONS</p>
        <h2 className="page-title">
          Requests<span className="coral">.</span>
        </h2>
        <p className="page-sub">
          {incoming.length > 0
            ? 'Someone nearby wants to chat. Accept to start talking.'
            : 'Requests you send and receive show up here.'}
        </p>
      </div>

      {empty ? (
        <div className="empty-state">
          <div className="empty-art" aria-hidden="true">
            <span className="empty-bubble empty-bubble-1">
              <UserPlus size={22} />
            </span>
            <span className="empty-bubble empty-bubble-2">
              <Inbox size={20} />
            </span>
          </div>
          <h3>
            No requests yet<span className="coral">.</span>
          </h3>
          <p>Find someone on the radar and send a request. They will get a notification.</p>
          <button type="button" className="btn btn-primary" onClick={onGoRadar}>
            <Radar size={17} /> Open radar
          </button>
        </div>
      ) : (
        <>
          <div className="section-heading">
            <h3>Received</h3>
            <span className="count-pill">{incoming.length}</span>
          </div>

          {incoming.length === 0 ? (
            <p className="section-empty">No new requests right now.</p>
          ) : (
            <div className="request-list">
              {incoming.map((request) => {
                const person = people[request.personId];
                if (!person) return null;
                return (
                  <article key={request.id} className="request-card">
                    <div className="request-top">
                      <Avatar name={person.name} color={person.color} size={52} ring />
                      <div className="request-person">
                        <strong>{person.name}</strong>
                        <span>
                          {person.handle ? `@${person.handle} · ` : ''}about {person.distance} m away
                        </span>
                      </div>
                      <time>{formatRelative(request.createdAt)}</time>
                    </div>
                    <p className="request-text">
                      <strong>{firstNameOf(person.name)}</strong> wants to chat with you.
                    </p>
                    <div className="request-actions">
                      <button
                        type="button"
                        className="btn btn-primary btn-grow"
                        onClick={() => onAccept(request.id)}
                      >
                        <Check size={18} /> Accept
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => onDecline(request.id)}
                        aria-label={`Decline request from ${person.name}`}
                      >
                        <X size={18} /> Decline
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <div className="section-heading section-heading-spaced">
            <h3>Sent</h3>
            <span className="count-pill">{outgoing.length}</span>
          </div>

          {outgoing.length === 0 ? (
            <p className="section-empty">You have no pending sent requests.</p>
          ) : (
            <div className="sent-list">
              {outgoing.map((request) => {
                const person = people[request.personId];
                if (!person) return null;
                return (
                  <div key={request.id} className="sent-row">
                    <Avatar name={person.name} color={person.color} size={44} ring />
                    <div className="sent-info">
                      <strong>{person.name}</strong>
                      <span>Waiting for {firstNameOf(person.name)} to accept…</span>
                    </div>
                    <span className="sent-status">
                      <Clock size={14} />
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
