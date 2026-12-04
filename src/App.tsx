import { ToastProvider } from './components/Toast'
import { AppRoutes } from './routes/AppRoutes'
import { AuthProvider } from './store/AuthContext'
import { RecordSaleProvider } from './store/RecordSaleContext'
import { ThemeProvider } from './store/ThemeContext'

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <RecordSaleProvider>
          <ToastProvider>
            <AppRoutes />
          </ToastProvider>
        </RecordSaleProvider>
      </AuthProvider>
    </ThemeProvider>
  )
}

export default App
