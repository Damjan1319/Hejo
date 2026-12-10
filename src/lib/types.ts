export interface Profile {
  id: string;
  username: string;
  display_name: string;
  bio: string;
  city: string;
  avatar_url: string | null;
  cover_url: string | null;
  lang: 'sr' | 'en';
  dm_policy: 'everyone' | 'friends_of_friends' | 'friends';
  is_private: boolean;
  show_like_counts: boolean;
  hide_politics: boolean;
  created_at: string;
}

export type MiniProfile = Pick<Profile, 'id' | 'username' | 'display_name' | 'avatar_url'>;

export interface Post {
  id: string;
  author_id: string;
  body: string;
  photos: string[];
  audience: 'friends' | 'everyone';
  expires_at: string | null;
  created_at: string;
  author?: MiniProfile;
  like_count: number;
  liked: boolean;
  comment_count: number;
}

export interface Comment {
  id: string;
  post_id: string;
  author_id: string;
  body: string;
  created_at: string;
  author?: MiniProfile;
}

export interface ConversationRow {
  id: string;
  is_group: boolean;
  name: string;
  status: string;
  background: string | null;
  last_message_at: string;
  unread: number;
  member_count: number;
  other_id: string | null;
  last_kind: 'text' | 'image' | 'poll' | null;
  last_body: string | null;
  last_sender: string | null;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string | null;
  kind: 'text' | 'image' | 'poll';
  body: string;
  image_path: string | null;
  poll: { question: string; options: string[] } | null;
  created_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  actor_id: string | null;
  type: 'like' | 'comment' | 'invite' | 'follow';
  post_id: string | null;
  comment_id: string | null;
  conversation_id: string | null;
  read: boolean;
  created_at: string;
}
