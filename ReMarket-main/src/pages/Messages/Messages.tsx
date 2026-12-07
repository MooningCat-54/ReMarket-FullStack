import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth';
import { ConversationSidebar } from '../../components/Messages/ConversationSidebar';
import { ConversationThread } from '../../components/Messages/ConversationThread';
import {
  getConversations,
  getMessages,
  sendMessage,
  startConversation,
  type Conversation,
  type Message,
} from '../../services/api';
import './Messages.css';

export const Messages: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const userId = user?.id ?? 0;
  const selectedConversationId = Number(searchParams.get('conversation')) || null;
  const recipientId = Number(searchParams.get('recipient')) || null;
  const productId = Number(searchParams.get('product')) || null;
  const requestId = Number(searchParams.get('request')) || null;
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [messageText, setMessageText] = useState('');
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [startingConversation, setStartingConversation] = useState(false);
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [conversationError, setConversationError] = useState<string | null>(null);
  const [messageError, setMessageError] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const startedConversationRef = useRef<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const signedIn = Number.isInteger(userId) && userId > 0;
  const selectedConversation = useMemo(
    () => conversations.find((conversation) => conversation.id === selectedConversationId) ?? null,
    [conversations, selectedConversationId],
  );
  const orderedMessages = useMemo(
    () => [...messages].sort((first, second) => Date.parse(first.created_at) - Date.parse(second.created_at)),
    [messages],
  );

  const refreshConversations = useCallback(async () => {
    if (!signedIn) {
      setLoadingConversations(false);
      return;
    }
    setConversationError(null);
    try {
      setConversations(await getConversations());
    } catch (loadError) {
      setConversationError(loadError instanceof Error ? loadError.message : 'Mesaj kutusu yüklenemedi.');
    } finally {
      setLoadingConversations(false);
      setRefreshing(false);
    }
  }, [signedIn]);

  useEffect(() => {
    const loadConversations = async () => {
      await refreshConversations();
    };
    void loadConversations();
  }, [refreshConversations, refreshVersion]);

  useEffect(() => {
    if (!signedIn || !recipientId || recipientId === userId) return;
    const requestKey = `${userId}:${recipientId}:${productId || ''}:${requestId || ''}`;
    if (startedConversationRef.current === requestKey) return;
    startedConversationRef.current = requestKey;
    const createConversation = async () => {
      setStartingConversation(true);
      setConversationError(null);
      try {
        const conversation = await startConversation({
          recipient_id: recipientId,
          ...(productId ? { product_id: productId } : {}),
          ...(requestId ? { request_id: requestId } : {}),
        });
        setConversations((current) => [conversation, ...current.filter((item) => item.id !== conversation.id)]);
        setSearchParams({ conversation: String(conversation.id) }, { replace: true });
      } catch (startError) {
        setConversationError(startError instanceof Error ? startError.message : 'Konuşma başlatılamadı.');
        startedConversationRef.current = null;
      } finally {
        setStartingConversation(false);
      }
    };
    void createConversation();
  }, [productId, recipientId, requestId, setSearchParams, signedIn, userId]);

  useEffect(() => {
    if (!selectedConversationId || !signedIn) return;
    const loadMessages = async () => {
      setLoadingMessages(true);
      setMessageError(null);
      try {
        setMessages(await getMessages(selectedConversationId));
      } catch (loadError) {
        setMessageError(loadError instanceof Error ? loadError.message : 'Mesajlar yüklenemedi.');
      } finally {
        setLoadingMessages(false);
      }
    };
    void loadMessages();
  }, [refreshVersion, selectedConversationId, signedIn]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [orderedMessages]);

  const selectConversation = (conversationId: number) => {
    setMessages([]);
    setMessageError(null);
    setSearchParams({ conversation: String(conversationId) });
  };

  const handleSend = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const content = messageText.trim();
    if (!content || !selectedConversationId || sending) return;
    setSendError(null);
    setSending(true);
    try {
      const sentMessage = await sendMessage({ conversation_id: selectedConversationId, content });
      setMessages((current) => [...current, sentMessage]);
      setMessageText('');
      setConversations((current) => current.map((conversation) =>
        conversation.id === selectedConversationId
          ? { ...conversation, last_message: sentMessage.content, updated_at: sentMessage.created_at }
          : conversation,
      ).sort((first, second) => Date.parse(second.updated_at) - Date.parse(first.updated_at)));
    } catch (sendErrorValue) {
      setSendError(sendErrorValue instanceof Error ? sendErrorValue.message : 'Mesaj gönderilemedi.');
    } finally {
      setSending(false);
    }
  };

  return (
    <main className="messages-page">
      <header className="messages-page__header">
        <div><span className="messages-page__eyebrow">Alıcı ve satıcı iletişimi</span><h1>Mesajlar</h1><p>İlanlarla ilgili konuşmalarını tek yerden takip et.</p></div>
        <button className="messages-page__refresh" type="button" onClick={() => { setRefreshing(true); setRefreshVersion((version) => version + 1); }} disabled={refreshing}>
          {refreshing ? 'Yenileniyor...' : '↻ Yenile'}
        </button>
      </header>
      <div className="messages-panel">
        <ConversationSidebar
          conversations={conversations}
          selectedConversationId={selectedConversationId}
          loading={loadingConversations}
          starting={startingConversation}
          error={conversationError}
          onSelect={selectConversation}
        />
        <ConversationThread
          selectedConversationId={selectedConversationId}
          conversation={selectedConversation}
          messages={orderedMessages}
          userId={userId}
          loading={loadingMessages}
          error={messageError}
          sendError={sendError}
          messageText={messageText}
          sending={sending}
          messagesEndRef={messagesEndRef}
          onTextChange={setMessageText}
          onSend={handleSend}
          onBack={() => setSearchParams({})}
          onRefresh={() => setRefreshVersion((version) => version + 1)}
        />
      </div>
    </main>
  );
};
