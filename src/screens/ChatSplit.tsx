import { useParams } from 'react-router-dom';
import { useApp } from '../lib/app';
import { IconChat } from '../components/Icons';
import Chats from './Chats';
import Thread from './Thread';

/** Na računaru: lista razgovora levo, otvoren razgovor desno. */
export default function ChatSplit() {
  const { id } = useParams();
  const { t } = useApp();
  return (
    <div className="split">
      <div className="split-list"><Chats /></div>
      <div className="split-main">
        {id ? <Thread key={id} embedded /> : (
          <div className="split-empty">
            <IconChat size={40} />
            <p className="muted">{t.pickChat}</p>
          </div>
        )}
      </div>
    </div>
  );
}
