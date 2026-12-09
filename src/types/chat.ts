export interface RequestContact {
  requestId: string;
  ownerId: string;
  ownerName: string;
  ownerPhone?: string;
  helperId?: string;
  helperName?: string;
  helperPhone?: string;
  updatedAt?: string;
}

export interface Conversation {
  id: string;
  requestId: string;
  requestTitle: string;
  ownerId: string;
  ownerName: string;
  helperId: string;
  helperName: string;
  participants: string[];
  lastMessage?: string;
  lastMessageSenderId?: string;
  lastMessageAt?: string;
  createdAt: string;
}

export type ChatMessageType = 'text' | 'image';

export type MessageStatus = 'sending' | 'sent' | 'delivered' | 'read' | 'failed';

export interface ChatMessage {
  id?: string;
  clientId?: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  type?: ChatMessageType;
  text: string;
  imageUrl?: string;
  localImageUri?: string;
  status?: MessageStatus;
  deliveredAt?: string;
  readAt?: string;
  errorMessage?: string;
  createdAt: string;
}
