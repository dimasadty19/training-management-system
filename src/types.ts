export interface Training {
  id: number;
  trainer_id?: number;
  title: string;
  description: string;
  trainer: string;
  date: string;
  end_date?: string;
  location: string;
  attendance_count?: number;
  recurrence_id?: string;
  created_at: string;
  categories: Category[];
  average_rating?: number;
  feedback_count?: number;
}

export interface Category {
  id: number;
  name: string;
}

export interface Attendance {
  id: number;
  training_id: number;
  name: string;
  email: string;
  status: string;
  created_at: string;
}

export interface Trainer {
  id: number;
  name: string;
  email: string;
  created_at: string;
}

export type View =
  | 'login'
  | 'index'
  | 'calendar'
  | 'dashboard'
  | 'create'
  | 'edit'
  | 'show'
  | 'trainers_index'
  | 'trainers_create'
  | 'trainers_edit'
  | 'trainers_show';

export interface Feedback {
  id: number;
  training_id: number;
  attendance_id?: number;
  rating: number;
  comment: string;
  created_at: string;
  participant_name?: string;
}
