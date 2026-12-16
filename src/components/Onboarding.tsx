import { useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Bluetooth, Check, Radar, WifiOff } from 'lucide-react';
import { AVATAR_COLORS, INTERESTS } from '../data';
import { cleanHandle } from '../utils';
import { Avatar } from './Avatar';

export interface AccountDraft {
  name: string;
  handle: string;
  bio: string;
  interests: string[];
  color: string;
}

interface OnboardingProps {
  onCreate: (draft: AccountDraft) => void;
}

export function Onboarding({ onCreate }: OnboardingProps) {
  const [step, setStep] = useState<'welcome' | 'profile'>('welcome');
  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [bio, setBio] = useState('');
  const [interests, setInterests] = useState<string[]>([]);
  const [color, setColor] = useState(AVATAR_COLORS[0].value);

  function toggleInterest(interest: string) {
    setInterests((current) => {
      if (current.includes(interest)) return current.filter((item) => item !== interest);
      if (current.length >= 4) return current;
      return [...current, interest];
    });
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const cleanName = name.trim();
    const cleanUserHandle = cleanHandle(handle);
    if (!cleanName || !cleanUserHandle) return;
    onCreate({ name: cleanName, handle: cleanUserHandle, bio: bio.trim(), interests, color });
  }

  const canSubmit = name.trim().length >= 2 && cleanHandle(handle).length >= 2;

  if (step === 'welcome') {
    return (
      <div className="welcome">
        <div className="welcome-brand">
          <span className="wordmark wordmark-light">
            blip<span>.</span>
          </span>
          <span className="welcome-tag">Nearby chat</span>
        </div>

        <div className="welcome-copy">
          <p className="eyebrow eyebrow-lime">NO INTERNET. NO WI-FI. JUST PEOPLE.</p>
          <h1>
            Good people.
            <br />
            <em>Just around the corner.</em>
          </h1>
          <p>See who is nearby on your radar, send a wave, and chat for free — even with zero signal.</p>
        </div>

        <div className="welcome-orbit" aria-hidden="true">
          <div className="orbit-ring orbit-ring-1" />
          <div className="orbit-ring orbit-ring-2" />
          <div className="orbit-ring orbit-ring-3" />
          <div className="orbit-sweep" />
          <div className="orbit-center">
            <Radar size={26} strokeWidth={2.2} />
          </div>
          <div className="orbit-person orbit-person-1">
            <Avatar name="Maya Chen" color="#ff8a6a" size={42} ring />
            <span>Maya · 12m</span>
          </div>
          <div className="orbit-person orbit-person-2">
            <Avatar name="Priya Nair" color="#c3aef7" size={36} ring />
            <span>Priya · 38m</span>
          </div>
          <div className="orbit-person orbit-person-3">
            <Avatar name="Jonas Weber" color="#84c9ea" size={34} ring />
            <span>Jonas · 24m</span>
          </div>
        </div>

        <div className="welcome-bottom">
          <button type="button" className="btn btn-lime btn-lg btn-block" onClick={() => setStep('profile')}>
            Create your account
            <ArrowRight size={19} />
          </button>
          <div className="welcome-meta">
            <span>
              <Bluetooth size={13} /> Works over Bluetooth
            </span>
            <span>
              <WifiOff size={13} /> No Wi-Fi needed
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="signup">
      <header className="signup-head">
        <button type="button" className="icon-btn" aria-label="Go back" onClick={() => setStep('welcome')}>
          <ArrowLeft size={20} />
        </button>
        <span className="wordmark">
          blip<span>.</span>
        </span>
        <span className="step-label">2 / 2</span>
      </header>

      <div className="signup-scroll">
        <p className="eyebrow">STEP 2 OF 2</p>
        <h2 className="page-title">
          Make your blip<span className="coral">.</span>
        </h2>
        <p className="page-sub">This is what nearby people will see.</p>

        <form className="signup-form" onSubmit={handleSubmit}>
          <div className="avatar-picker">
            <Avatar name={name.trim() || 'You'} color={color} size={86} ring className="avatar-me" />
            <div className="avatar-picker-side">
              <span className="field-label">Pick your colour</span>
              <div className="swatches" role="group" aria-label="Avatar colour">
                {AVATAR_COLORS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className={`swatch ${color === option.value ? 'selected' : ''}`}
                    style={{ background: option.value }}
                    aria-label={option.label}
                    aria-pressed={color === option.value}
                    onClick={() => setColor(option.value)}
                  >
                    {color === option.value && <Check size={14} strokeWidth={3} />}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <label className="field">
            <span className="field-label">Display name</span>
            <input
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Aria Sen"
              maxLength={28}
              autoComplete="name"
              autoFocus
              required
            />
          </label>

          <label className="field">
            <span className="field-label">Handle</span>
            <div className="input-prefix">
              <span>@</span>
              <input
                type="text"
                value={handle}
                onChange={(event) => setHandle(cleanHandle(event.target.value))}
                placeholder="aria.s"
                maxLength={18}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                required
              />
            </div>
          </label>

          <label className="field">
            <span className="field-label">
              Short bio <span className="optional">optional</span>
            </span>
            <textarea
              value={bio}
              onChange={(event) => setBio(event.target.value)}
              placeholder="What makes you you?"
              rows={2}
              maxLength={100}
            />
          </label>

          <fieldset className="interests-field">
            <legend className="field-label">
              Things you love <span className="optional">pick up to 4</span>
            </legend>
            <div className="chip-grid">
              {INTERESTS.map((interest) => {
                const active = interests.includes(interest);
                const full = !active && interests.length >= 4;
                return (
                  <button
                    key={interest}
                    type="button"
                    className={`chip ${active ? 'active' : ''}`}
                    aria-pressed={active}
                    disabled={full}
                    onClick={() => toggleInterest(interest)}
                  >
                    {interest}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <button type="submit" className="btn btn-primary btn-lg btn-block signup-submit" disabled={!canSubmit}>
            Start exploring
            <ArrowRight size={19} />
          </button>
          <p className="signup-note">Be kind, and meet new people in public places.</p>
        </form>
      </div>
    </div>
  );
}
