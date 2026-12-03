// Types mirror the Django REST API (docs/08_API_CONTRACT.md).

export interface Paginated<T> {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}

export interface User {
  id: number
  email: string
  display_name: string
  timezone: string
  date_joined: string
}

export interface AuthResponse {
  access: string
  user: User
}

export interface Author {
  id: number
  name: string
}

export interface Category {
  id: number
  name: string
  slug: string
  book_count?: number
}

export type ReadingStatus = 'WANT_TO_READ' | 'READING' | 'COMPLETED' | 'PAUSED' | 'DROPPED'

export interface LibraryEntryRef {
  id: number
  status: ReadingStatus
}

export interface BookSummary {
  id: number
  title: string
  subtitle: string
  authors: Author[]
  categories: Category[]
  cover_url: string
  cover_color?: string
  page_count: number | null
  language: string
  published_date?: string
  library_entry?: LibraryEntryRef | null
}

export interface CategoryShelf extends Category {
  books: BookSummary[]
}

export interface BookDetail extends BookSummary {
  original_title: string
  cover_from_original: boolean
  source_url: string
  description: string
  publisher: string
  isbn_10: string
  isbn_13: string
  source: string
  related: BookSummary[]
}

export interface UserBook {
  id: number
  book: BookSummary
  status: ReadingStatus
  current_page: number
  progress_percent: number | null
  rating: number | null
  added_at: string
  started_at: string | null
  completed_at: string | null
  updated_at: string
  is_archived: boolean
}

export interface LibrarySummary {
  total: number
  WANT_TO_READ: number
  READING: number
  COMPLETED: number
  PAUSED: number
  DROPPED: number
}

export type SessionStatus = 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'CANCELLED'

export interface ReadingSession {
  id: number
  user_book: { id: number; status: ReadingStatus; current_page: number; book: BookSummary }
  status: SessionStatus
  started_at: string
  current_segment_started_at: string | null
  ended_at: string | null
  accumulated_seconds: number
  duration_seconds: number | null
  elapsed_seconds: number
  pages_start: number
  pages_end: number | null
  pages_read: number
  server_time: string
}

export type GoalMetric = 'BOOKS' | 'PAGES' | 'MINUTES'
export type GoalPeriod = 'WEEKLY' | 'MONTHLY'

export interface GoalProgress {
  current: number
  target: number
  percent: number
  is_complete: boolean
  is_current_window: boolean
  days_remaining: number
}

export interface ReadingGoal {
  id: number
  metric: GoalMetric
  period: GoalPeriod
  target_value: number
  start_date: string
  end_date: string
  is_archived: boolean
  progress: GoalProgress
  created_at: string
  updated_at: string
}

export interface LinkedUserBook {
  id: number
  status: ReadingStatus
  book: { id: number; title: string; cover_url: string; page_count: number | null; authors: Author[] }
}

export interface JournalEntry {
  id: number
  title: string
  content: string
  user_book_id: number | null
  user_book: LinkedUserBook | null
  created_at: string
  updated_at: string
}

export interface Quote {
  id: number
  content: string
  page_number: number | null
  personal_note: string
  user_book_id: number
  user_book: LinkedUserBook
  created_at: string
  updated_at: string
}

export interface BookMini {
  id: number
  title: string
  cover_url: string
  cover_color?: string
  page_count?: number | null
  authors: string[]
}

export type ActivityEvent =
  | { type: 'session_completed'; at: string; user_book_id: number; book: BookMini; minutes: number; seconds: number; pages_read: number }
  | { type: 'book_added'; at: string; user_book_id: number; book: BookMini }
  | { type: 'book_completed'; at: string; user_book_id: number; book: BookMini }
  | { type: 'journal_entry'; at: string; entry_id: number; title: string; user_book_id: number | null; book: BookMini | null }
  | { type: 'quote'; at: string; user_book_id: number; book: BookMini }

export interface Streak {
  current: number
  longest: number
  last_active_date: string | null
}

export interface DashboardSummary {
  today: string
  active_session: ReadingSession | null
  currently_reading: UserBook[]
  goals: ReadingGoal[]
  recent_activity: ActivityEvent[]
  library_counts: Record<ReadingStatus, number>
  totals: { books_completed: number; pages_read: number; reading_minutes: number; sessions: number }
  this_month: { books_completed: number; pages_read: number; reading_minutes: number }
  streak: Streak
  latest_quote: { id: number; content: string; page_number: number | null; user_book_id: number; book: BookMini } | null
  latest_entry: { id: number; title: string; excerpt: string; created_at: string; book_title: string | null } | null
}

export type InsightPeriod = 'week' | 'month' | 'year' | 'all'

export interface InsightsOverview {
  period: InsightPeriod
  start: string | null
  end: string | null
  totals: {
    books_completed: number
    pages_read: number
    reading_minutes: number
    reading_seconds: number
    sessions: number
    active_days: number
  }
  streak: Streak
  categories: { slug: string; name: string; count: number }[]
  completed_books: { user_book_id: number; completed_at: string; rating: number | null; book: BookMini }[]
}

export interface ActivitySeries {
  period: Exclude<InsightPeriod, 'all'>
  start: string
  end: string
  granularity: 'day' | 'month'
  points: { date: string; minutes: number; pages: number; sessions: number }[]
}

export interface ApiErrorBody {
  error: { code: string; message: string; details: Record<string, string[] | unknown> }
}

export interface ReadingCalendar {
  start: string
  end: string
  days: { date: string; minutes: number; sessions: number }[]
}

export type Highlight =
  | { kind: 'time_of_day'; bucket: 'morning' | 'afternoon' | 'evening' | 'night'; share: number; sessions: number }
  | { kind: 'week_over_week'; this_minutes: number; previous_minutes: number; change: number }
  | { kind: 'top_category'; category: string; minutes: number }
