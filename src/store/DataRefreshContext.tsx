import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

interface DataRefreshContextValue {
  dataVersion: number
  markStale: () => void
}

const DataRefreshContext = createContext<DataRefreshContextValue | undefined>(undefined)

export function DataRefreshProvider({ children }: { children: ReactNode }) {
  const [dataVersion, setDataVersion] = useState(0)

  const markStale = useCallback(() => {
    setDataVersion((v) => v + 1)
  }, [])

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        markStale()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [markStale])

  const value = useMemo(
    () => ({
      dataVersion,
      markStale,
    }),
    [dataVersion, markStale]
  )

  return (
    <DataRefreshContext.Provider value={value}>{children}</DataRefreshContext.Provider>
  )
}

export function useDataRefresh(): DataRefreshContextValue {
  const ctx = useContext(DataRefreshContext)
  if (!ctx) {
    throw new Error('useDataRefresh must be used within DataRefreshProvider')
  }
  return ctx
}
