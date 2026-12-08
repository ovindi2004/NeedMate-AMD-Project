export type NotificationType =
  | 'request_accepted'
  | 'request_completed'
  | 'new_message'
  | 'request_updated';

export interface AppNotification {
  id: string;
  recipientUserId: string;
  title: string;
  message: string;
  type: NotificationType;
  relatedRequestId?: string;
  senderUserId?: string;
  isRead: boolean;
  createdAt: string;
}

export interface CreateNotificationInput {
  id: string;
  recipientUserId: string;
  title: string;
  message: string;
  type: NotificationType;
  relatedRequestId: string;
  senderUserId: string;
}
