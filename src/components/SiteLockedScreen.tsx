import {useState} from 'react';
import {KeyRound, Lock, Mail} from 'lucide-react';
import {buildGmailComposeUrl, type SiteLockConfig} from '../data/siteContent';
import {KhatamMedallion} from './IslamicPattern';

interface SiteLockedScreenProps {
  publicName: string;
  publicEmail: string;
  siteLock: SiteLockConfig;
  onUnlocked: () => void;
}

export function SiteLockedScreen({
  publicName,
  publicEmail,
  siteLock,
  onUnlocked,
}: SiteLockedScreenProps) {
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcode) {
      setError('Please enter the access passcode.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/site-unlock', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({passcode}),
      });
      const rawText = await res.text().catch(() => '');
      let data: {ok?: boolean; error?: string} = {};
      if (rawText) {
        try {
          data = JSON.parse(rawText) as {ok?: boolean; error?: string};
        } catch {
          data = {};
        }
      }
      if (!res.ok || !data.ok) {
        setError(
          data.error ||
            (res.ok
              ? 'Unable to verify access passcode.'
              : `Incorrect passcode or server error (HTTP ${res.status}).`),
        );
        return;
      }
      setPasscode('');
      onUnlocked();
    } catch {
      setError('Unable to verify access passcode right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative z-20 min-h-screen flex flex-col items-center justify-center px-6 py-12">
      <div className="w-full max-w-xl luxury-surface rounded-3xl p-8 sm:p-12 text-center space-y-6">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-accent/10 border border-accent/35 text-accent mx-auto">
          <KhatamMedallion className="w-8 h-8 animate-gold-pulse" />
        </div>

        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.22em] text-accent">
            <Lock className="w-3.5 h-3.5" />
            <span>{publicName}</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--text-page)] [text-wrap:balance]">
            {siteLock.title}
          </h1>
          <p className="text-sm sm:text-base text-zinc-400 leading-relaxed max-w-md mx-auto">
            {siteLock.message}
          </p>
        </div>

        {siteLock.hasPasscode && (
          <form
            onSubmit={handleUnlock}
            className="pt-4 border-t border-white/10 max-w-sm mx-auto space-y-3 text-left"
          >
            <label
              htmlFor="visitor-unlock-pass"
              className="flex items-center gap-1.5 text-xs font-medium text-zinc-300"
            >
              <KeyRound className="w-3.5 h-3.5 text-accent" />
              <span>Have an access passcode?</span>
            </label>
            <div className="flex gap-2">
              <input
                id="visitor-unlock-pass"
                type="password"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Enter passcode"
                className="flex-1 min-w-0 px-3.5 py-2.5 text-sm bg-[#080808] border border-accent/30 rounded-xl text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
              />
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2.5 text-xs font-semibold rounded-xl gold-button cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                {submitting ? 'Checking...' : 'Unlock'}
              </button>
            </div>
            {error && <p className="text-xs text-red-400">{error}</p>}
          </form>
        )}

        {publicEmail && (
          <div className="pt-4 border-t border-white/10 flex items-center justify-center text-xs text-zinc-400">
            <a
              href={buildGmailComposeUrl({to: publicEmail})}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 hover:text-accent transition-colors"
            >
              <Mail className="w-3.5 h-3.5 text-accent" />
              <span dir="ltr">{publicEmail}</span>
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
