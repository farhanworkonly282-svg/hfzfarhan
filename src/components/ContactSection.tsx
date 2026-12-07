import {useState} from 'react';
import {AlertCircle, ArrowUpRight, Check, Copy, Mail, MapPin, Send} from 'lucide-react';
import {motion, useReducedMotion} from 'motion/react';
import {SITE_INFO, buildGmailComposeUrl} from '../data/siteContent';
import {useLanguage} from '../i18n/LanguageContext';
import {ParticleTitle} from './ParticleTitle';

type SubmitState =
  | {status: 'idle'}
  | {status: 'sending'}
  | {status: 'sent'}
  | {status: 'fallback'; reason: string}
  | {status: 'error'; message: string};

export function ContactSection({
  publicEmailOverride,
  locationOverride,
}: {
  publicEmailOverride?: string;
  locationOverride?: string;
}) {
  const {t} = useLanguage();
  const prefersReducedMotion = useReducedMotion();
  const [copied, setCopied] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitState, setSubmitState] = useState<SubmitState>({status: 'idle'});
  const activeEmail = publicEmailOverride || SITE_INFO.email;

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(activeEmail);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();
    const trimmedSubject = subject.trim();
    const trimmedMessage = message.trim();

    if (trimmedName.length < 2) {
      setSubmitState({status: 'error', message: t.contact.errName});
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      setSubmitState({status: 'error', message: t.contact.errEmail});
      return;
    }
    if (trimmedSubject.length < 2) {
      setSubmitState({status: 'error', message: t.contact.errSubject});
      return;
    }
    if (trimmedMessage.length < 10) {
      setSubmitState({status: 'error', message: t.contact.errMessage});
      return;
    }

    setSubmitState({status: 'sending'});

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          fullName: trimmedName,
          email: trimmedEmail,
          subject: trimmedSubject,
          message: trimmedMessage,
        }),
      });

      const rawText = await response.text().catch(() => '');
      let data: {delivered?: boolean; configured?: boolean; error?: string} = {};
      if (rawText) {
        try {
          data = JSON.parse(rawText) as {
            delivered?: boolean;
            configured?: boolean;
            error?: string;
          };
        } catch {
          data = {};
        }
      }

      if (response.ok && data.delivered) {
        setSubmitState({status: 'sent'});
        setFullName('');
        setEmail('');
        setSubject('');
        setMessage('');
        return;
      }

      if (data.configured === false) {
        setSubmitState({
          status: 'fallback',
          reason:
            data.error ||
            'Direct server email delivery is not configured yet. Please send your message using your email client below.',
        });
        return;
      }

      setSubmitState({
        status: 'error',
        message: data.error || 'Unable to deliver your message right now. Please try emailing directly.',
      });
    } catch {
      setSubmitState({
        status: 'fallback',
        reason:
          'Could not reach the mail server. You can deliver your message immediately using your email app below.',
      });
    }
  };

  const gmailComposeHref = buildGmailComposeUrl({
    to: activeEmail,
    subject: subject.trim() || `Message from ${fullName.trim() || 'Website Visitor'}`,
    body: `Name: ${fullName.trim()}\nEmail: ${email.trim()}\n\n${message.trim()}`,
  });
  const directGmailHref = buildGmailComposeUrl({to: activeEmail});

  return (
    <section
      id="contact"
      className="relative py-20 sm:py-28 border-b border-white/10"
    >
      <div className="max-w-7xl mx-auto px-6 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Left Column: Open Editorial Typography */}
          <motion.div
            initial={prefersReducedMotion ? false : {opacity: 0, y: 18}}
            whileInView={{opacity: 1, y: 0}}
            viewport={{once: true, margin: '-80px'}}
            transition={{duration: 0.5, ease: [0.16, 1, 0.3, 1]}}
            className="lg:col-span-5 space-y-7"
          >
            <div>
              <ParticleTitle text="GET IN TOUCH" maxWidth={440} />
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F5F2EA] [text-wrap:balance]">
                {t.contact.heading}
              </h2>
              <p className="mt-3 text-sm sm:text-base leading-relaxed text-zinc-400">
                {t.contact.description}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href={directGmailHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-full gold-button whitespace-nowrap shrink-0"
              >
                <span>{t.contact.writeEmail}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>

              <button
                type="button"
                onClick={handleCopyEmail}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-[#F5F2EA] bg-white/[0.04] border border-white/15 hover:border-accent rounded-full transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-accent" />
                    <span>{t.contact.emailCopied}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-accent" />
                    <span>{t.contact.copyAddress}</span>
                  </>
                )}
              </button>
            </div>

            <div className="pt-6 border-t border-white/10 space-y-4">
              <a
                href={directGmailHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 text-sm text-zinc-300 hover:text-accent transition-colors"
              >
                <span className="w-9 h-9 rounded-full bg-white/[0.03] border border-white/10 flex items-center justify-center text-accent shrink-0">
                  <Mail className="w-4 h-4" />
                </span>
                <span dir="ltr">{activeEmail}</span>
              </a>

              <div className="flex items-center gap-3 text-sm text-zinc-400">
                <span className="w-9 h-9 rounded-full bg-white/[0.03] border border-white/10 flex items-center justify-center text-zinc-400 shrink-0">
                  <MapPin className="w-4 h-4" />
                </span>
                <span>{locationOverride || t.hero.location}</span>
              </div>
            </div>
          </motion.div>

          {/* Right Column: Dark Glass Contact Form */}
          <motion.div
            initial={prefersReducedMotion ? false : {opacity: 0, y: 18}}
            whileInView={{opacity: 1, y: 0}}
            viewport={{once: true, margin: '-80px'}}
            transition={{duration: 0.5, delay: 0.08, ease: [0.16, 1, 0.3, 1]}}
            className="lg:col-span-7 luxury-surface rounded-2xl p-7 sm:p-9"
          >
            {submitState.status === 'sent' ? (
              <div className="py-10 space-y-4">
                <div className="inline-flex items-center gap-2 text-sm font-semibold text-accent">
                  <Check className="w-4 h-4" />
                  <span>{t.contact.deliveredTitle}</span>
                </div>
                <p className="text-base text-[#F5F2EA] leading-relaxed">
                  {t.contact.deliveredMessage}
                </p>
                <button
                  type="button"
                  onClick={() => setSubmitState({status: 'idle'})}
                  className="px-5 py-2.5 text-xs font-medium text-[#F5F2EA] bg-white/[0.04] border border-white/15 hover:border-accent rounded-full transition-colors cursor-pointer"
                >
                  {t.contact.sendAnother}
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label
                      htmlFor="contact-fullname"
                      className="block text-xs font-medium text-zinc-300 mb-1.5"
                    >
                      {t.contact.fullNameLabel}
                    </label>
                    <input
                      id="contact-fullname"
                      name="fullName"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder={t.contact.fullNamePlaceholder}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#050505] border border-white/12 rounded-xl text-[#F5F2EA] placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-accent"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="contact-email"
                      className="block text-xs font-medium text-zinc-300 mb-1.5"
                    >
                      {t.contact.emailLabel}
                    </label>
                    <input
                      id="contact-email"
                      name="email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={t.contact.emailPlaceholder}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#050505] border border-white/12 rounded-xl text-[#F5F2EA] placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-accent"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="contact-subject"
                    className="block text-xs font-medium text-zinc-300 mb-1.5"
                  >
                    {t.contact.subjectLabel}
                  </label>
                  <input
                    id="contact-subject"
                    name="subject"
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder={t.contact.subjectPlaceholder}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#050505] border border-white/12 rounded-xl text-[#F5F2EA] placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-accent"
                  />
                </div>

                <div>
                  <label
                    htmlFor="contact-message"
                    className="block text-xs font-medium text-zinc-300 mb-1.5"
                  >
                    {t.contact.messageLabel}
                  </label>
                  <textarea
                    id="contact-message"
                    name="message"
                    rows={5}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder={t.contact.messagePlaceholder}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#050505] border border-white/12 rounded-xl text-[#F5F2EA] placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-accent resize-y"
                  />
                </div>

                {submitState.status === 'error' && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 text-xs text-red-400 bg-red-950/30 border border-red-500/30 rounded-lg p-3"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{submitState.message}</span>
                  </div>
                )}

                {submitState.status === 'fallback' && (
                  <div
                    role="status"
                    className="space-y-3 text-xs text-[#F5F2EA] bg-[#0B0B0B] border border-accent/35 rounded-xl p-4"
                  >
                    <div className="flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                      <span className="text-zinc-300">{submitState.reason}</span>
                    </div>
                    <a
                      href={gmailComposeHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-full gold-button whitespace-nowrap"
                    >
                      <span>{t.contact.openPrefilledEmail}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}

                <div className="flex items-center justify-between gap-4 pt-2 border-t border-white/10">
                  <span className="font-mono text-[11px] text-zinc-500">
                    {t.contact.allFieldsRequired}
                  </span>

                  <button
                    type="submit"
                    disabled={submitState.status === 'sending'}
                    className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold rounded-full gold-button transition-transform duration-150 hover:-translate-y-0.5 disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <span>
                      {submitState.status === 'sending'
                        ? t.contact.sendingButton
                        : t.contact.sendButton}
                    </span>
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </div>
      </div>
    </section>
  );
}
