import React, { type RefObject } from 'react';
import { Link } from 'react-router-dom';
import type { Conversation, Message } from '../../services/api';
import { usePublicProfile } from '../Profile/usePublicProfile';
import { formatMessageDate, getConversationDisplayName } from './messageDisplay';

interface Props {
  selectedConversationId: number | null;
  conversation: Conversation | null;
  messages: Message[];
  userId: number;
  loading: boolean;
  error: string | null;
  sendError: string | null;
  messageText: string;
  sending: boolean;
  messagesEndRef: RefObject<HTMLDivElement | null>;
  onTextChange: (value: string) => void;
  onSend: (event: React.FormEvent<HTMLFormElement>) => void;
  onBack: () => void;
  onRefresh: () => void;
}

export const ConversationThread: React.FC<Props> = ({
  selectedConversationId, conversation, messages, userId, loading, error, sendError,
  messageText, sending, messagesEndRef, onTextChange, onSend, onBack, onRefresh,
}) => {
  const { profile } = usePublicProfile(conversation?.other_user_id ?? null);
  const otherUserName = getConversationDisplayName(
    conversation?.other_user_name,
    profile?.full_name,
    profile?.username,
    'Konuşma',
  );

  return (
  <section className={`messages-thread${selectedConversationId ? ' messages-thread--mobile-active' : ''}`} aria-label="Konuşma">
    {selectedConversationId ? (
      <>
        <header className="messages-thread__header">
          <button className="messages-thread__back" type="button" onClick={onBack} aria-label="Gelen kutusuna dön">←</button>
          <span className="messages-thread__avatar" aria-hidden="true">{otherUserName.slice(0, 1).toLocaleUpperCase('tr-TR')}</span>
          <div className="messages-thread__identity">
            <strong>{otherUserName}</strong>
            {conversation && (conversation.product_id || conversation.product_title) && (
              <Link to={conversation.product_id ? `/product/${conversation.product_id}` : '/marketplace'}>{conversation.product_title || `İlan #${conversation.product_id}`}</Link>
            )}
          </div>
        </header>
        <div className="messages-thread__body" aria-live="polite">
          {loading ? <p className="messages-thread__state">Mesajlar yükleniyor...</p> : error ? (
            <div className="messages-thread__state messages-thread__state--error" role="alert"><p>{error}</p><button type="button" onClick={onRefresh}>Tekrar dene</button></div>
          ) : messages.length === 0 ? (
            <div className="messages-thread__welcome"><span aria-hidden="true">✉</span><strong>Konuşmayı başlat</strong><p>İlanla ilgili sorunu veya teklif detaylarını yazabilirsin.</p></div>
          ) : messages.map((message) => (
            <article className={`messages-bubble${message.sender_id === userId ? ' messages-bubble--own' : ''}`} key={message.id}>
              <p>{message.content}</p><time>{formatMessageDate(message.created_at)}</time>
            </article>
          ))}
          <div ref={messagesEndRef} />
        </div>
        <form className="messages-composer" onSubmit={onSend}>
          {sendError && <p className="messages-composer__error" role="alert">{sendError}</p>}
          <label className="messages-composer__field"><span className="sr-only">Mesaj yaz</span><textarea value={messageText} onChange={(event) => onTextChange(event.target.value)} placeholder="Mesajını yaz..." rows={2} maxLength={1000} required /></label>
          <div className="messages-composer__footer"><span>{messageText.length}/1000</span><button type="submit" disabled={sending || !messageText.trim()}>{sending ? 'Gönderiliyor...' : 'Gönder'}<span aria-hidden="true">→</span></button></div>
        </form>
      </>
    ) : (
      <div className="messages-thread__placeholder"><span className="messages-thread__placeholder-icon" aria-hidden="true">✉</span><h2>Bir konuşma seç</h2><p>Mesajlarını okumak için gelen kutundan bir konuşma seç veya bir ilandan yeni konuşma başlat.</p></div>
    )}
  </section>
  );
};
