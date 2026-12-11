import { useEffect } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useApp } from './lib/app';
import { isConfigured, supabase, usesSecretKey } from './lib/supabase';
import { IconChat, IconFeed, IconPlus, IconUser } from './components/Icons';
import { Spinner, Toast } from './components/ui';
import Auth from './screens/Auth';
import Feed from './screens/Feed';
import NewPost from './screens/NewPost';
import ProfileScreen from './screens/Profile';
import EditProfile from './screens/EditProfile';
import Settings from './screens/Settings';
import Chats from './screens/Chats';
import NewGroup from './screens/NewGroup';
import Thread from './screens/Thread';
import Notifications from './screens/Notifications';
import ChatSplit from './screens/ChatSplit';
import Welcome, { needsSetup } from './screens/Welcome';
import { FeedAside, Sidebar } from './components/Sidebar';
import { useDesktop } from './hooks/useDesktop';

function TabBar() {
  const { t, unreadChats } = useApp();
  return (
    <nav className="tabbar" aria-label="Meni">
      <NavLink to="/" end className="tab"><IconFeed size={22} /><span>{t.feed}</span></NavLink>
      <NavLink to="/poruke" className="tab">
        <IconChat size={22} />
        {unreadChats > 0 && <span className="tab-badge" aria-label={`${unreadChats}`}>{unreadChats}</span>}
        <span>{t.messages}</span>
      </NavLink>
      <NavLink to="/nova" className="tab-plus" aria-label={t.newPost}><IconPlus size={22} /></NavLink>
      <NavLink to="/profil" end className="tab"><IconUser size={22} /><span>{t.profile}</span></NavLink>
    </nav>
  );
}

function OpenDm() {
  const { userId } = useParams();
  const nav = useNavigate();
  const { t, toast } = useApp();
  useEffect(() => {
    supabase.rpc('get_or_create_dm', { other: userId }).then(({ data, error }) => {
      if (error || !data) { toast(error?.message?.includes('cannot_message') ? t.cannotMessage : t.error); nav(-1); return; }
      nav(`/poruke/${data}`, { replace: true });
    });
  }, [userId]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Spinner />;
}

export default function App() {
  const { session, ready, me, t } = useApp();
  const loc = useLocation();
  const desktop = useDesktop();

  if (!isConfigured) {
    return (
      <div className="screen center-screen">
        <h1 className="h1">{t.setupTitle}</h1>
        <p className="muted">{usesSecretKey ? t.secretKeyText : t.setupText}</p>
      </div>
    );
  }
  if (!ready) return <div className="screen"><Spinner /></div>;
  if (!session) return <><Auth /><Toast /></>;
  if (!me) return <div className="screen"><Spinner /></div>;
  if (needsSetup(me.username)) return <><Welcome /><Toast /></>;

  const withTabs = !desktop && ['/', '/poruke', '/profil'].includes(loc.pathname);
  const chatArea = desktop && /^\/poruke(\/(?!nova-grupa)[^/]+)?$/.test(loc.pathname);
  return (
    <div className={'app' + (desktop ? ' desktop' : '')}>
      {desktop && <Sidebar />}
      <main className={'screen' + (withTabs ? ' with-tabs' : '') + (chatArea ? ' wide' : '')}>
        <Routes>
          <Route path="/" element={<Feed />} />
          <Route path="/nova" element={<NewPost />} />
          <Route path="/poruke" element={desktop ? <ChatSplit /> : <Chats />} />
          <Route path="/poruke/nova-grupa" element={<NewGroup />} />
          <Route path="/poruke/:id" element={desktop ? <ChatSplit /> : <Thread />} />
          <Route path="/dm/:userId" element={<OpenDm />} />
          <Route path="/obavestenja" element={<Notifications />} />
          <Route path="/profil" element={<ProfileScreen own />} />
          <Route path="/profil/uredi" element={<EditProfile />} />
          <Route path="/podesavanja" element={<Settings />} />
          <Route path="/u/:username" element={<ProfileScreen />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      {desktop && loc.pathname === '/' && <FeedAside />}
      {withTabs && <TabBar />}
      <Toast />
    </div>
  );
}
