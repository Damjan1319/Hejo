// Prijava kodom iz emaila i preko Google-a – za kasnije. Trenutno se koristi Auth.tsx (email i lozinka).
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../lib/app';
import { supabase } from '../lib/supabase';
import { Logo } from '../components/Icons';
import { Label, Segmented } from '../components/ui';

const redirectTo = () => window.location.origin + import.meta.env.BASE_URL;

/** Ulaz je isti za nove i postojeće: email → kod iz poruke → unutra. Ili preko Google naloga. */
export default function Auth() {
  const { t, lang, setLang, toast } = useApp();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const id = window.setTimeout(() => setWait(wait - 1), 1000);
    return () => window.clearTimeout(id);
  }, [wait]);

  useEffect(() => { if (step === 'code') codeRef.current?.focus(); }, [step]);

  const sendCode = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const addr = email.trim().toLowerCase();
    if (busy || !addr) return;
    setBusy(true);
    const { error } = await supabase.auth.signInWithOtp({
      email: addr,
      options: { shouldCreateUser: true, data: { lang }, emailRedirectTo: redirectTo() }
    });
    setBusy(false);
    if (error) return toast(/rate|seconds|limit/i.test(error.message) ? t.codeTooSoon : error.message);
    setEmail(addr);
    setCode('');
    setStep('code');
    setWait(60);
  };

  const verify = async (e?: React.FormEvent, value = code) => {
    e?.preventDefault();
    if (busy || value.length < 6) return;
    setBusy(true);
    const { error } = await supabase.auth.verifyOtp({ email, token: value, type: 'email' });
    setBusy(false);
    if (error) { setCode(''); toast(t.codeWrong); }
    // Kad prođe, AppProvider dobije sesiju i sam otvori aplikaciju.
  };

  const google = async () => {
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: redirectTo() } });
    if (error) toast(/not enabled|provider/i.test(error.message) ? t.googleOff : error.message);
  };

  return (
    <div className="screen auth">
      <div className="auth-lang">
        <Segmented value={lang} options={[['sr', 'Srpski'], ['en', 'English']]} onChange={setLang} label={t.language} />
      </div>
      <div className="auth-hero">
        <div className="row gap8"><Logo size={40} /><span className="wordmark big">hejo</span></div>
        <h1 className="h1">{t.welcome}</h1>
        <p className="muted">{t.welcomeSub}</p>
      </div>

      {step === 'email' ? (
        <div className="card form">
          <button type="button" className="btn outline wide google" onClick={google}>
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
            {t.withGoogle}
          </button>
          <div className="or"><span>{t.or}</span></div>
          <form className="col gap12" onSubmit={sendCode}>
            <div className="field">
              <Label htmlFor="a-email">{t.email}</Label>
              <input id="a-email" className="input" type="email" required value={email} placeholder="ime@gmail.com"
                onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" />
            </div>
            <button className="btn primary wide" type="submit" disabled={busy || !email.trim()}>{busy ? t.loading : t.sendCode}</button>
            <p className="muted small m0">{t.codeExplain}</p>
          </form>
          <p className="muted small m0">{t.agree}</p>
        </div>
      ) : (
        <form className="card form" onSubmit={verify}>
          <p className="m0">{t.codeSentTo} <strong>{email}</strong></p>
          <div className="field">
            <Label htmlFor="a-code">{t.codeLabel}</Label>
            <input id="a-code" ref={codeRef} className="input code" value={code} inputMode="numeric" autoComplete="one-time-code" maxLength={10}
              placeholder="••••••"
              onChange={(e) => {
                const v = e.target.value.replace(/\D/g, '').slice(0, 10);
                setCode(v);
              }} />
            <span className="hint">{t.codeHint}</span>
          </div>
          <button className="btn primary wide" type="submit" disabled={busy || code.length < 6}>{busy ? t.loading : t.enter}</button>
          <div className="row between">
            <button type="button" className="linkish muted small" onClick={() => setStep('email')}>{t.otherEmail}</button>
            <button type="button" className="linkish small strong" disabled={wait > 0 || busy} onClick={() => sendCode()}>
              {wait > 0 ? `${t.resend} (${wait})` : t.resend}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
