export interface Note {
  id: string | number;
  user_id: string;
  title: string;
  content: string;
  is_public?: boolean;
}
