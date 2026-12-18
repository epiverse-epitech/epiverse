import { Outlet } from 'react-router-dom'
import { AuthProvider } from '../features/auth/AuthProvider'
import { ModalProvider } from '../shared/ui/ModalProvider'

/** App-wide providers that must sit inside the router (they use navigation). */
export function RootLayout() {
  return (
    <AuthProvider>
      <ModalProvider>
        <Outlet />
      </ModalProvider>
    </AuthProvider>
  )
}
