import { createBrowserRouter, Navigate } from 'react-router-dom'
import { RootLayout } from './RootLayout'
import OnboardingPage from '../features/onboarding/OnboardingPage'
import DashboardLayout from '../features/dashboard/DashboardLayout'
import HomePage from '../features/dashboard/pages/HomePage'
import InternshipsPage from '../features/dashboard/pages/InternshipsPage'
import MentorsPage from '../features/dashboard/pages/MentorsPage'
import ProfilePage from '../features/dashboard/pages/ProfilePage'

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      { path: '/', element: <OnboardingPage /> },
      {
        path: '/app',
        element: <DashboardLayout />,
        children: [
          { index: true, element: <HomePage /> },
          { path: 'stages', element: <InternshipsPage /> },
          { path: 'mentors', element: <MentorsPage /> },
          { path: 'profil', element: <ProfilePage /> },
        ],
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
])
