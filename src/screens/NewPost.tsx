import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../lib/app';
import { prepareImage, randomName } from '../lib/image';
import { supabase } from '../lib/supabase';
import { IconCamera, IconClose, IconImage } from '../components/Icons';
import { Label, Segmented } from '../components/ui';

interface Picked { file: File; url: string }

export default function NewPost() {
  const { me, t, toast } = useApp();
  const nav = useNavigate();
  const [text, setText] = useState('');
  const [picked, setPicked] = useState<Picked[]>([]);
  const [audience, setAudience] = useState<'friends' | 'everyone'>('friends');
  const [dur, setDur] = useState<'always' | '24h'>('always');
  const [busy, setBusy] = useState(false);

  useEffect(() => () => picked.forEach((p) => URL.revokeObjectURL(p.url)), []); // eslint-disable-line react-hooks/exhaustive-deps

  const onFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith('image/'));
    e.target.value = '';
    setPicked((p) => [...p, ...files.map((file) => ({ file, url: URL.createObjectURL(file) }))].slice(0, 4));
  };
  const canPost = (text.trim() || picked.length) && !busy;

  const publish = async () => {
    if (!me || !canPost) return;
    setBusy(true);
    try {
      const paths: string[] = [];
      for (const p of picked) {
        const blob = await prepareImage(p.file);
        const path = `${me.id}/${randomName()}`;
        const { error } = await supabase.storage.from('posts').upload(path, blob, { contentType: 'image/jpeg' });
        if (error) throw error;
        paths.push(path);
      }
      const { error } = await supabase.from('posts').insert({
        author_id: me.id,
        body: text.trim(),
        photos: paths,
        audience,
        expires_at: dur === '24h' ? new Date(Date.now() + 86400_000).toISOString() : null
      });
      if (error) throw error;
      nav('/', { replace: true });
    } catch {
      toast(t.error);
      setBusy(false);
    }
  };

  return (
    <>
      <header className="bar">
        <button className="linkish muted" onClick={() => nav(-1)}>{t.cancel}</button>
        <h1 className="bar-title center">{t.newPost}</h1>
        <button className="btn primary" disabled={!canPost} onClick={publish}>{busy ? t.publishing : t.publish}</button>
      </header>
      <div className="scroll">
        <div className="card pad16 col gap8">
          <Label htmlFor="nova">{t.whatsNew}</Label>
          <textarea id="nova" className="bare" rows={5} maxLength={2000} value={text} placeholder={t.draftPh} onChange={(e) => setText(e.target.value)} />
          {picked.length > 0 && (
            <div className="thumbs">
              {picked.map((p, i) => (
                <div key={p.url} className="thumb">
                  <img src={p.url} alt="" />
                  <button aria-label={t.removePhoto} onClick={() => setPicked((xs) => xs.filter((_, j) => j !== i))}><IconClose size={12} /></button>
                </div>
              ))}
            </div>
          )}
          <div className="row between top-line">
            <label htmlFor="foto" className="btn soft"><IconImage size={18} />{t.addPhotos}</label>
            <input id="foto" type="file" accept="image/*" multiple className="sr" onChange={onFiles} disabled={picked.length >= 4} />
            <span className="muted small">{picked.length}/4</span>
          </div>
        </div>
        <div className="note"><IconCamera size={18} /><p>{t.onlyReal}</p></div>
        <div className="col gap8">
          <span className="label">{t.whoSees}</span>
          <Segmented value={audience} options={[['friends', t.friends], ['everyone', t.everyone]]} onChange={setAudience} label={t.whoSees} />
        </div>
        <div className="col gap8">
          <span className="label">{t.duration}</span>
          <Segmented value={dur} options={[['24h', t.h24], ['always', t.always]]} onChange={setDur} label={t.duration} />
          <p className="muted small">{t.durNote}</p>
        </div>
      </div>
    </>
  );
}
