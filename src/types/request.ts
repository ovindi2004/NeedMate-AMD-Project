export type RequestStatus = 'OPEN' | 'ACCEPTED' | 'COMPLETED';

export interface HelpRequest {
  id?: string;
  userId: string;
  userName: string;
  title: string;
  description: string;
  category: string;
  location: string;
  latitude?: number;
  longitude?: number;
  neededDate: string;
  status: RequestStatus;
  acceptedBy?: string;
  acceptedByName?: string;
  createdAt: string;
  updatedAt?: string;
  acceptedAt?: string;
  completedAt?: string;
}
