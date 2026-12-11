import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { promptText } from '../lib/prompts';
import { useApp } from '../lib/app';
import { IMAGE_ACCEPT, isImageFile, preparePhotoSet, type PhotoSet } from '../lib/image';
import { uploadPhotoSet } from '../lib/upload';
import { supabase } from '../lib/supabase';
import { IconCamera, IconClose, IconImage } from '../components/Icons';
import { Label, Segmented } from '../components/ui';

interface Picked { id: string; set: PhotoSet | null; url: string | null }

export default function NewPost() {
  const { me, t, toast, lang } = useApp();
  const [params] = useSearchParams();
  const topic = params.get('tema') !== null ? promptText(Number(params.get('tema')) || 0, lang) : null;
  const nav = useNavigate();
  const [text, setText] = useState('');
  const [picked, setPicked] = useState<Picked[]>([]);
  const [audience, setAudience] = useState<'friends' | 'everyone'>('friends');
  const [dur, setDur] = useState<'always' | '24h'>('always');
  const [busy, setBusy] = useState(false);

  useEffect(() => () => picked.forEach((p) => p.url && URL.revokeObjectURL(p.url)), []); // eslint-disable-line react-hooks/exhaustive-deps

  // Slika se obradi odmah po izboru: pregled radi i za HEIC, a greška se vidi pre objave.
  const onFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).filter(isImageFile).slice(0, 4 - picked.length);
    e.target.value = '';
    for (const file of files) {
      const id = crypto.randomUUID();
      setPicked((p) => [...p, { id, set: null, url: null }]);
      preparePhotoSet(file)
        .then((set) => setPicked((p) => p.map((x) => (x.id === id ? { ...x, set, url: URL.createObjectURL(set.s) } : x))))
        .catch(() => {
          setPicked((p) => p.filter((x) => x.id !== id));
          toast(t.photoError);
        });
    }
  };
  const processing = picked.some((p) => !p.set);
  const canPost = (text.trim() || picked.length) && !busy && !processing;

  const publish = async () => {
    if (!me || !canPost) return;
    setBusy(true);
    try {
      const paths = await Promise.all(picked.map((p) => uploadPhotoSet('posts', me.id, p.set!)));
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
        <button className="btn primary" disabled={!canPost} onClick={publish}>{busy ? t.publishing : processing ? t.processing : t.publish}</button>
      </header>
      <div className="scroll">
        <div className="card pad16 col gap8">
          {topic && <span className="topic-chip">{t.topicOfDay} · {topic}</span>}
          <Label htmlFor="nova">{t.whatsNew}</Label>
          <textarea id="nova" className="bare" rows={5} maxLength={2000} value={text} placeholder={topic ? topic + '…' : t.draftPh} onChange={(e) => setText(e.target.value)} />
          {picked.length > 0 && (
            <div className="thumbs">
              {picked.map((p) => (
                <div key={p.id} className="thumb">
                  {p.url ? <img src={p.url} alt="" /> : <span className="thumb-wait" aria-label={t.processing} />}
                  <button aria-label={t.removePhoto} onClick={() => setPicked((xs) => xs.filter((x) => x.id !== p.id))}><IconClose size={12} /></button>
                </div>
              ))}
            </div>
          )}
          <div className="row between top-line">
            <label htmlFor="foto" className="btn soft"><IconImage size={18} />{t.addPhotos}</label>
            <input id="foto" type="file" accept={IMAGE_ACCEPT} multiple className="sr" onChange={onFiles} disabled={picked.length >= 4} />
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
