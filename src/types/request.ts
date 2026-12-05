
export interface HelpRequest {
  id?: string;
  userId: string;
  userName: string;
  title: string;
  description: string;
  category: string;
  location: string;
  neededDate: string;
  status: 'OPEN' | 'ACCEPTED' | 'COMPLETED';
  createdAt: string;
}
