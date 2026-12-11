import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../lib/app';
import { supabase } from '../lib/supabase';
import { Logo } from '../components/Icons';
import { Label, Segmented } from '../components/ui';
import { useUsernameCheck } from './useUsernameCheck';

export default function Auth() {
  const { t, lang, setLang, toast } = useApp();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState<string | null>(null);
  const check = useUsernameCheck(username, mode === 'signup');
  const nav = useNavigate();

  useEffect(() => setInfo(null), [mode]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (mode === 'signup' && check.state !== 'free') return;
    setBusy(true);
    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) toast(error.message);
      else nav('/', { replace: true });
    } else {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { username, display_name: name.trim(), lang }, emailRedirectTo: window.location.origin + import.meta.env.BASE_URL }
      });
      if (error) toast(error.message);
      else if (!data.session) setInfo(t.checkEmail);
      else nav('/profil', { replace: true });
    }
    setBusy(false);
  };

  const reset = async () => {
    if (!email.trim()) return toast(t.enterEmailFirst);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin + import.meta.env.BASE_URL });
    toast(error ? error.message : t.resetSent);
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
      <form className="card form" onSubmit={submit}>
        {mode === 'signup' && (
          <>
            <div className="field">
              <Label htmlFor="a-name">{t.name} <span className="opt">({t.optional})</span></Label>
              <input id="a-name" className="input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} autoComplete="name" />
            </div>
            <div className="field">
              <Label htmlFor="a-user">{t.username}</Label>
              <div className={'input at ' + check.cls}>
                <span aria-hidden="true">@</span>
                <input id="a-user" value={username} maxLength={20} placeholder={t.usernamePh} autoCapitalize="none" autoComplete="username" spellCheck={false}
                  onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s/g, ''))} />
              </div>
              <span role="status" className={'hint ' + check.cls}>{check.msg(t)}</span>
            </div>
          </>
        )}
        <div className="field">
          <Label htmlFor="a-email">{t.email}</Label>
          <input id="a-email" className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </div>
        <div className="field">
          <Label htmlFor="a-pass">{t.password}</Label>
          <input id="a-pass" className="input" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
          {mode === 'signup' && <span className="hint">{t.passwordHint}</span>}
        </div>
        {info && <p className="notice" role="status">{info}</p>}
        <button className="btn primary wide" type="submit" disabled={busy || (mode === 'signup' && check.state !== 'free')}>
          {mode === 'login' ? t.login : t.signup}
        </button>
        {mode === 'login' && <button type="button" className="linkish muted small" onClick={reset}>{t.forgot}</button>}
        {mode === 'signup' && <p className="muted small">{t.agree}</p>}
      </form>
      <button className="linkish center strong" onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}>
        {mode === 'login' ? t.noAccount : t.haveAccount}
      </button>
    </div>
  );
}
