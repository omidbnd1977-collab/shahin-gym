export type Role = 'admin' | 'coach' | 'member';
export type Account = { id: string; username: string; name: string; role: Role; birthDate: string | null; weight: number | null; disabled?: number };
export type Round = { id: string; title: string; deadline: string; winnerId: string | null; cancelledAt: string | null; open: boolean };
export type Status = 'proposed' | 'registration' | 'active' | 'completed' | 'cancelled' | 'not_selected';
export type Challenge = {
  id: string; title: string; description: string; category: string; level: string; rules: string; location: string; prize: string;
  startsAt: string; endsAt: string; registrationUntil: string; capacity: number | null; minAge: number | null; maxAge: number | null;
  minWeight: number | null; maxWeight: number | null; roundId: string | null; status: Status; result: string; organizer: string; coverUrl: string | null;
  votes: number; registrations: number; commentCount: number; voted: boolean; joined: boolean; eligibility: string | null; canEdit: boolean;
};
export type ChallengeState = { me: Account | null; rounds: Round[]; challenges: Challenge[] };
export type Comment = { id: string; body: string; createdAt: string; author: string; role: Role; authorId: string };
export type Participant = { id: string; name: string; username: string; joinedAt: string; disabled: number };
