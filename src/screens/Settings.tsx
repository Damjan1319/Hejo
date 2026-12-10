import { useNavigate } from 'react-router-dom';
import { useApp } from '../lib/app';
import type { Lang } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import type { Profile } from '../lib/types';
import { BackHeader, Segmented, Toggle } from '../components/ui';
import { IconCamera } from '../components/Icons';

export default function Settings() {
  const { me, t, setLang, refreshMe, toast } = useApp();
  const nav = useNavigate();
  if (!me) return null;
  const logout = async () => { nav('/', { replace: true }); await supabase.auth.signOut(); };

  const set = async (patch: Partial<Profile>) => {
    const { error } = await supabase.from('profiles').update(patch).eq('id', me.id);
    if (error) toast(t.error);
    await refreshMe();
  };
  const changeLang = (l: Lang) => { setLang(l); set({ lang: l }); };

  const deleteAccount = async () => {
    const typed = window.prompt(t.deleteConfirm);
    if (typed?.trim().toUpperCase() !== t.deleteWord) return;
    const { error } = await supabase.rpc('delete_my_account');
    if (error) return toast(t.error);
    await logout();
  };

  return (
    <>
      <BackHeader title={t.settings} />
      <div className="scroll no-tabs">
        <div className="col gap8">
          <span className="label">{t.language}</span>
          <Segmented value={me.lang} options={[['sr', 'Srpski'], ['en', 'English']]} onChange={changeLang} label={t.language} />
        </div>
        <div className="col gap8">
          <span className="label">{t.whoMsg}</span>
          <Segmented value={me.dm_policy} options={[['everyone', t.everyone], ['friends_of_friends', t.acq], ['friends', t.friends]]}
            onChange={(v) => set({ dm_policy: v })} label={t.whoMsg} />
        </div>
        <div className="card toggles">
          <Toggle on={me.is_private} label={t.privAcc} desc={t.privDesc} onChange={(v) => set({ is_private: v })} />
          <Toggle on={me.show_like_counts} label={t.showLikes} desc={t.likesDesc} onChange={(v) => set({ show_like_counts: v })} />
        </div>
        <div className="note"><IconCamera size={18} /><p>{t.rules}</p></div>
        <button className="btn outline wide" onClick={logout}>{t.logout}</button>
        <button className="btn danger-text wide" onClick={deleteAccount}>{t.deleteAccount}</button>
      </div>
    </>
  );
}
