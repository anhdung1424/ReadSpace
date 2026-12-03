import type { ComponentType } from 'react'
import { createBrowserRouter } from 'react-router'

import { FullPageSplash, GuestOnly, RequireAuth } from '@/features/auth/guards'
import { AuthLayout } from '@/layouts/AuthLayout'
import { PublicLayout } from '@/layouts/PublicLayout'
import { WorkspaceLayout } from '@/layouts/WorkspaceLayout'
import { NotFoundPage, RouteErrorPage } from '@/pages/SystemPages'

// Route-level code splitting: each page loads on demand.
const page = (loader: () => Promise<{ default: ComponentType }>) => () =>
  loader().then((m) => ({ Component: m.default }))

export const router = createBrowserRouter([
  {
    errorElement: <RouteErrorPage />,
    HydrateFallback: FullPageSplash,
    children: [
      {
        element: <PublicLayout />,
        children: [
          { index: true, lazy: page(() => import('@/pages/LandingPage')) },
          { path: 'discover', lazy: page(() => import('@/pages/DiscoverPage')) },
          { path: 'books/:bookId', lazy: page(() => import('@/pages/BookDetailPage')) },
        ],
      },
      {
        element: (
          <GuestOnly>
            <AuthLayout />
          </GuestOnly>
        ),
        children: [
          { path: 'login', lazy: page(() => import('@/pages/LoginPage')) },
          { path: 'register', lazy: page(() => import('@/pages/RegisterPage')) },
        ],
      },
      {
        path: 'app',
        element: (
          <RequireAuth>
            <WorkspaceLayout />
          </RequireAuth>
        ),
        children: [
          { index: true, lazy: page(() => import('@/pages/DashboardPage')) },
          { path: 'discover', lazy: page(() => import('@/pages/DiscoverPage')) },
          { path: 'books/:bookId', lazy: page(() => import('@/pages/BookDetailPage')) },
          { path: 'library', lazy: page(() => import('@/pages/LibraryPage')) },
          { path: 'library/:userBookId', lazy: page(() => import('@/pages/LibraryBookPage')) },
          { path: 'reading', lazy: page(() => import('@/pages/ReadingRoomPage')) },
          { path: 'journal', lazy: page(() => import('@/pages/JournalPage')) },
          { path: 'journal/new', lazy: page(() => import('@/pages/JournalEditorPage')) },
          { path: 'journal/:entryId', lazy: page(() => import('@/pages/JournalEntryPage')) },
          { path: 'journal/:entryId/edit', lazy: page(() => import('@/pages/JournalEditorPage')) },
          { path: 'goals', lazy: page(() => import('@/pages/GoalsPage')) },
          { path: 'insights', lazy: page(() => import('@/pages/InsightsPage')) },
          { path: 'settings', lazy: page(() => import('@/pages/SettingsPage')) },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
