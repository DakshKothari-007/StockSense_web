import { ToastProvider } from './components/Toast'
import { ErrorBoundary } from './components/ErrorBoundary'
import { AppRoutes } from './routes/AppRoutes'
import { AuthProvider } from './store/AuthContext'
import { RecordSaleProvider } from './store/RecordSaleContext'
import { ThemeProvider } from './store/ThemeContext'

export function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <RecordSaleProvider>
            <ToastProvider>
              <AppRoutes />
            </ToastProvider>
          </RecordSaleProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  )
}

export default App
