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

export interface ChatMessage {
  id?: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  text: string;
  createdAt: string;
}
