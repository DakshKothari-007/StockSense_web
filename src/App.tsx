import { ToastProvider } from './components/Toast'
import { ErrorBoundary } from './components/ErrorBoundary'
import { AppRoutes } from './routes/AppRoutes'
import { AuthProvider } from './store/AuthContext'
import { DataRefreshProvider } from './store/DataRefreshContext'
import { RecordSaleProvider } from './store/RecordSaleContext'
import { ThemeProvider } from './store/ThemeContext'

export function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <DataRefreshProvider>
            <RecordSaleProvider>
              <ToastProvider>
                <AppRoutes />
              </ToastProvider>
            </RecordSaleProvider>
          </DataRefreshProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  )
}

export default App
