import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../lib/app';
import { IMAGE_ACCEPT, prepareImage, randomName } from '../lib/image';
import { uploadOne } from '../lib/upload';
import { publicUrl, supabase } from '../lib/supabase';
import { IconCamera, IconImage } from '../components/Icons';
import { Avatar, Label } from '../components/ui';
import { useUsernameCheck } from './useUsernameCheck';

export default function EditProfile() {
  const { me, t, toast, refreshMe } = useApp();
  const nav = useNavigate();
  const [name, setName] = useState(me?.display_name ?? '');
  const [username, setUsername] = useState(me?.username ?? '');
  const [bio, setBio] = useState(me?.bio ?? '');
  const [city, setCity] = useState(me?.city ?? '');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState<'avatar' | 'cover' | null>(null);
  const check = useUsernameCheck(username, true, me?.username);
  if (!me) return null;

  const upload = async (kind: 'avatar' | 'cover', e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(kind);
    try {
      const blob = await prepareImage(file, kind === 'avatar' ? 512 : 2048, kind === 'avatar' ? 0.85 : 0.88);
      const bucket = kind === 'avatar' ? 'avatars' : 'covers';
      const path = `${me.id}/${randomName()}`;
      await uploadOne(bucket, path, blob);
      const old = kind === 'avatar' ? me.avatar_url : me.cover_url;
      await supabase.from('profiles').update(kind === 'avatar' ? { avatar_url: path } : { cover_url: path }).eq('id', me.id);
      if (old) await supabase.storage.from(bucket).remove([old]);
      await refreshMe();
    } catch (err) {
      toast(String(err).includes('image') || String(err).includes('decode') ? t.photoError : t.error);
    }
    setUploading(null);
  };

  const removeCover = async () => {
    if (!me.cover_url) return;
    await supabase.from('profiles').update({ cover_url: null }).eq('id', me.id);
    await supabase.storage.from('covers').remove([me.cover_url]);
    await refreshMe();
  };

  const save = async () => {
    if (!check.ok || busy) return;
    setBusy(true);
    const { error } = await supabase.from('profiles').update({
      display_name: name.trim(), username, bio: bio.trim(), city: city.trim()
    }).eq('id', me.id);
    setBusy(false);
    if (error) return toast(error.code === '23505' ? t.hTaken : t.error);
    await refreshMe();
    nav('/profil', { replace: true });
  };

  const cover = publicUrl('covers', me.cover_url);

  return (
    <>
      <header className="bar">
        <button className="linkish muted" onClick={() => nav(-1)}>{t.cancel}</button>
        <h1 className="bar-title center">{t.editProfile}</h1>
        <button className="btn primary" disabled={!check.ok || busy} onClick={save}>{busy ? t.saving : t.save}</button>
      </header>
      <div className="scroll no-tabs">
        <div className="col center-items gap12">
          <Avatar p={me} size={96} radius={28} />
          <label htmlFor="profilna" className="btn outline"><IconCamera size={16} />{uploading === 'avatar' ? t.loading : me.avatar_url ? t.changeAvatar : t.addAvatar}</label>
          <input id="profilna" type="file" accept={IMAGE_ACCEPT} className="sr" onChange={(e) => upload('avatar', e)} />
        </div>

        <div className="field">
          <span className="label">{t.cover}</span>
          <div className="cover-preview">
            {cover ? <img src={cover} alt={t.cover} /> : <><span className="c1" /><span className="c2" /></>}
          </div>
          <div className="row gap8">
            <label htmlFor="naslovna" className="btn outline grow"><IconImage size={16} />{uploading === 'cover' ? t.loading : cover ? t.changeCover : t.addCover}</label>
            <input id="naslovna" type="file" accept={IMAGE_ACCEPT} className="sr" onChange={(e) => upload('cover', e)} />
            {cover && <button className="btn outline" onClick={removeCover}>{t.remove}</button>}
          </div>
        </div>

        <div className="field">
          <Label htmlFor="e-ime">{t.name}</Label>
          <input id="e-ime" className="input" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="field">
          <Label htmlFor="e-user">{t.username}</Label>
          <div className={'input at ' + check.cls}>
            <span aria-hidden="true">@</span>
            <input id="e-user" value={username} maxLength={20} placeholder={t.usernamePh} autoCapitalize="none" spellCheck={false}
              onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s/g, ''))} />
          </div>
          <span role="status" className={'hint ' + check.cls}>{check.msg(t)}</span>
        </div>
        <div className="field">
          <div className="row between"><Label htmlFor="e-bio">{t.bio} <span className="opt">({t.optional})</span></Label><span className="muted small">{bio.length}/150</span></div>
          <textarea id="e-bio" className="input" rows={4} maxLength={150} value={bio} placeholder={t.bioPh} onChange={(e) => setBio(e.target.value)} />
        </div>
        <div className="field">
          <Label htmlFor="e-grad">{t.city} <span className="opt">({t.optional})</span></Label>
          <input id="e-grad" className="input" maxLength={40} value={city} placeholder={t.cityPh} onChange={(e) => setCity(e.target.value)} />
        </div>
      </div>
    </>
  );
}
