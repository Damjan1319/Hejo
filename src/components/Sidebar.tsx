import { NavLink } from 'react-router-dom';
import { displayName, useApp } from '../lib/app';
import { IconBell, IconChat, IconFeed, IconGear, IconPlus, IconUser, Logo } from './Icons';
import { Avatar } from './ui';

/** Meni sa leve strane na računaru (umesto donje trake na telefonu). */
export function Sidebar() {
  const { t, me, unreadChats, unreadNotifs } = useApp();
  return (
    <aside className="sidebar" aria-label="Meni">
      <NavLink to="/" className="side-brand"><Logo size={34} /><span className="wordmark">hejo</span></NavLink>
      <nav className="side-nav">
        <NavLink to="/" end className="side-link"><IconFeed size={22} /><span>{t.feed}</span></NavLink>
        <NavLink to="/poruke" className="side-link">
          <IconChat size={22} /><span>{t.messages}</span>
          {unreadChats > 0 && <span className="count">{unreadChats}</span>}
        </NavLink>
        <NavLink to="/obavestenja" className="side-link">
          <IconBell size={22} /><span>{t.notifications}</span>
          {unreadNotifs > 0 && <span className="count">{unreadNotifs}</span>}
        </NavLink>
        <NavLink to="/profil" end className="side-link"><IconUser size={22} /><span>{t.profile}</span></NavLink>
        <NavLink to="/podesavanja" className="side-link"><IconGear size={22} /><span>{t.settings}</span></NavLink>
      </nav>
      <NavLink to="/nova" className="btn primary side-post"><IconPlus size={18} />{t.newPost}</NavLink>
      <NavLink to="/profil" className="side-me">
        <Avatar p={me} size={40} />
        <span className="col min0"><span className="strong ellipsis">{displayName(me)}</span><span className="muted small ellipsis">@{me?.username}</span></span>
      </NavLink>
    </aside>
  );
}

/** Desna kolona na Feed-u: kratko podsećanje šta je Hejo. */
export function FeedAside() {
  const { t } = useApp();
  return (
    <aside className="feed-aside">
      <div className="card pad16 col gap14">
        <div className="row gap8"><Logo size={26} /><span className="strong">{t.asideTitle}</span></div>
        {([[t.f1t, t.f1d, 'var(--accent)'], [t.f2t, t.f2d, 'var(--tomato)'], [t.f3t, t.f3d, 'var(--saffron)']] as const).map(([h, d, c]) => (
          <div key={h} className="feat">
            <span className="feat-dot" style={{ background: c }} />
            <div className="col gap2"><span className="strong">{h}</span><span className="muted small">{d}</span></div>
          </div>
        ))}
      </div>
      <p className="muted small">© {new Date().getFullYear()} Hejo · DScode</p>
    </aside>
  );
}
