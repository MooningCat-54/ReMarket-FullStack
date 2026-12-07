import React from 'react';
import { Link } from 'react-router-dom';
import type { Conversation } from '../../services/api';
import { usePublicProfile } from '../Profile/usePublicProfile';
import { formatMessageDate, getConversationDisplayName } from './messageDisplay';

interface Props {
  conversations: Conversation[];
  selectedConversationId: number | null;
  loading: boolean;
  starting: boolean;
  error: string | null;
  onSelect: (id: number) => void;
}

const ConversationItem: React.FC<{
  conversation: Conversation;
  selected: boolean;
  onSelect: (id: number) => void;
}> = ({ conversation, selected, onSelect }) => {
  const { profile } = usePublicProfile(conversation.other_user_id);
  const displayName = getConversationDisplayName(
    conversation.other_user_name,
    profile?.full_name,
    profile?.username,
    'Kullanıcı',
  );

  return (
    <button
      className={`messages-conversation${selected ? ' messages-conversation--active' : ''}`}
      type="button"
      onClick={() => onSelect(conversation.id)}
    >
      <span className="messages-conversation__avatar" aria-hidden="true">{displayName.slice(0, 1).toLocaleUpperCase('tr-TR')}</span>
      <span className="messages-conversation__body">
        <span className="messages-conversation__topline"><strong>{displayName}</strong><time>{formatMessageDate(conversation.updated_at)}</time></span>
        <span className="messages-conversation__product">
          {conversation.request_title
            ? `Alım talebi: ${conversation.request_title}`
            : conversation.product_title || (conversation.product_id ? `İlan #${conversation.product_id}` : 'Genel konuşma')}
        </span>
        <span className="messages-conversation__preview">{conversation.last_message || 'Henüz mesaj yok'}</span>
      </span>
      {conversation.unread_count > 0 && <span className="messages-conversation__unread" aria-label={`${conversation.unread_count} okunmamış mesaj`}>{conversation.unread_count}</span>}
    </button>
  );
};

export const ConversationSidebar: React.FC<Props> = ({
  conversations, selectedConversationId, loading, starting, error, onSelect,
}) => (
  <aside className={`messages-panel__sidebar${selectedConversationId ? ' messages-panel__sidebar--mobile-hidden' : ''}`}>
    <div className="messages-panel__sidebar-heading"><h2>Gelen kutusu</h2><span>{conversations.length}</span></div>
    {error && <p className="messages-panel__error" role="alert">{error}</p>}
    <div className="messages-panel__conversation-list">
      {loading || starting ? (
        <p className="messages-panel__empty">Konuşmalar yükleniyor...</p>
      ) : conversations.length === 0 ? (
        <div className="messages-panel__empty"><strong>Henüz konuşman yok</strong><p>Bir ilandan satıcıya mesaj göndererek konuşma başlatabilirsin.</p><Link to="/marketplace">İlanları keşfet <span aria-hidden="true">→</span></Link></div>
      ) : conversations.map((conversation) => (
        <ConversationItem
          key={conversation.id}
          conversation={conversation}
          selected={conversation.id === selectedConversationId}
          onSelect={onSelect}
        />
      ))}
    </div>
  </aside>
);
