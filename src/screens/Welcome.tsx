import { useState } from 'react';
import { useApp } from '../lib/app';
import { supabase } from '../lib/supabase';
import { Logo } from '../components/Icons';
import { Label } from '../components/ui';
import { useUsernameCheck } from './useUsernameCheck';

/** Nalog koji još nema izabrano ime (automatsko „korisnik1a2b3c4d“). */
export const needsSetup = (username?: string | null) => !!username && /^korisnik[0-9a-f]{8}$/.test(username);

function suggest(email: string | undefined) {
  const base = (email ?? '').split('@')[0].toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9._]/g, '').slice(0, 20);
  return base.length >= 3 ? base : '';
}

/** Prvi ulazak: ime i korisničko ime, pa pravo u aplikaciju. */
export default function Welcome() {
  const { t, me, session, refreshMe, toast } = useApp();
  const meta = session?.user.user_metadata ?? {};
  const [name, setName] = useState<string>(me?.display_name || meta.full_name || meta.name || '');
  const [username, setUsername] = useState(suggest(session?.user.email));
  const [busy, setBusy] = useState(false);
  const check = useUsernameCheck(username);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!me || busy || check.state !== 'free') return;
    setBusy(true);
    const { error } = await supabase.from('profiles').update({ display_name: name.trim().slice(0, 40), username }).eq('id', me.id);
    setBusy(false);
    if (error) return toast(error.code === '23505' ? t.hTaken : t.error);
    await refreshMe();
  };

  return (
    <div className="screen auth">
      <div className="auth-hero">
        <div className="row gap8"><Logo size={40} /><span className="wordmark big">hejo</span></div>
        <h1 className="h1">{t.setupHi}</h1>
        <p className="muted">{t.setupSub}</p>
      </div>
      <form className="card form" onSubmit={save}>
        <div className="field">
          <Label htmlFor="w-name">{t.name}</Label>
          <input id="w-name" className="input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} autoComplete="name" />
        </div>
        <div className="field">
          <Label htmlFor="w-user">{t.username}</Label>
          <div className={'input at ' + check.cls}>
            <span aria-hidden="true">@</span>
            <input id="w-user" value={username} maxLength={20} placeholder={t.usernamePh} autoCapitalize="none" autoComplete="username" spellCheck={false}
              onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s/g, ''))} />
          </div>
          <span role="status" className={'hint ' + check.cls}>{check.msg(t)}</span>
        </div>
        <button className="btn primary wide" type="submit" disabled={busy || check.state !== 'free'}>{busy ? t.saving : t.letsGo}</button>
        <p className="muted small m0">{t.setupLater}</p>
      </form>
    </div>
  );
}
