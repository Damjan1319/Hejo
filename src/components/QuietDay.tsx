import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { displayName, useApp } from '../lib/app';
import { promptIndex, promptText } from '../lib/prompts';
import type { Post } from '../lib/types';
import { Avatar } from './ui';

/** Kad danas još niko nije ništa objavio: pozdrav, tema dana i ko se javljao ranije. */
export function QuietDay({ earlier, onEarlier, onFind }: { earlier: Post[] | null; onEarlier: () => void; onFind: () => void }) {
  const { t, lang } = useApp();
  const nav = useNavigate();
  const [hop, setHop] = useState(0);
  const h = new Date().getHours();
  const title = h < 5 ? t.quietNight : h < 12 ? t.quietMorning : h < 18 ? t.quietAfternoon : t.quietEvening;
  const idx = promptIndex();

  // Jedinstveni autori ranijih objava, najviše tri lica.
  const people = earlier ? [...new Map(earlier.filter((p) => p.author).map((p) => [p.author!.id, p.author!])).values()] : [];
  const shown = people.slice(0, 3);
  const rest = people.length - shown.length;

  return (
    <section className="quiet card">
      <button className={'quiet-art' + (hop % 2 ? ' hop-a' : hop ? ' hop-b' : '')} onClick={() => setHop((x) => x + 1)} aria-label={t.sayHejo}>
        <span className="q1" /><span className="q2" /><span className="q3" />
        {hop > 0 && <span className="quiet-hi" key={hop}>{t.hejoBubble}</span>}
      </button>
      <h2 className="quiet-title">{title}</h2>
      <p className="muted m0">{t.quietSub}</p>

      <div className="topic">
        <span className="topic-label">{t.topicOfDay}</span>
        <span className="topic-text">{promptText(idx, lang)}</span>
        <button className="btn primary" onClick={() => nav(`/nova?tema=${idx}`)}>{t.postOnTopic}</button>
      </div>

      {people.length > 0 ? (
        <button className="quiet-earlier" onClick={onEarlier}>
          <span className="stack">{shown.map((p) => <Avatar key={p.id} p={p} size={30} />)}</span>
          <span className="col min0 grow">
            <span className="strong small ellipsis">{shown.map((p) => displayName(p)).join(', ')}{rest > 0 ? ` ${t.andMore.replace('{n}', String(rest))}` : ''}</span>
            <span className="muted small">{t.postedEarlier}</span>
          </span>
          <span className="small strong accent">{t.see}</span>
        </button>
      ) : earlier && (
        <button className="quiet-earlier" onClick={onFind}>
          <span className="col grow"><span className="strong small">{t.findYourPeople}</span><span className="muted small">{t.findYourPeopleSub}</span></span>
          <span className="small strong accent">{t.search}</span>
        </button>
      )}
    </section>
  );
}
