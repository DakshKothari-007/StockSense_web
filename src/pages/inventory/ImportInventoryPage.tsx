import { useCallback, useEffect, useState, type ChangeEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, FileSpreadsheet, History, Upload } from 'lucide-react'
import { BoldButton, BoldCard, BoldChip, BoldSelect, BoldTable, StatusBadge, useToast, type TableColumn } from '../../components'
import { importService } from '../../services'
import { useDataRefresh } from '../../store/DataRefreshContext'
import type { ImportHistoryItem } from '../../types/inventory'
import { normalizeApiError } from '../../utils/apiError'
import { formatDateTime } from '../../utils/formatters'

interface UploadData {
  file_token: string
  file_name: string
  total_rows_detected: number
  headers: string[]
  suggested_mapping: Record<string, string>
  confidence?: number
}

interface ValidationErrorRow {
  row_number: number
  field?: string
  message: string
  code?: string
}

const TARGET_FIELDS = ['', 'name', 'sku', 'category', 'price', 'cost_price', 'units', 'min_stock_threshold', 'mfg_date', 'expiry_date']

export function ImportInventoryPage() {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const { markStale } = useDataRefresh()

  const [tab, setTab] = useState<'wizard' | 'history'>('wizard')
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1)
  const [busy, setBusy] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const [uploadData, setUploadData] = useState<UploadData | null>(null)
  const [mapping, setMapping] = useState<Record<string, string>>({})
  const [previewRows, setPreviewRows] = useState<Record<string, unknown>[]>([])
  const [validationResult, setValidationResult] = useState<{
    rows_checked: number
    ready_rows: number
    errors_remaining: number
    errors: ValidationErrorRow[]
  } | null>(null)
  const [executeSummary, setExecuteSummary] = useState<Record<string, unknown> | null>(null)

  const [history, setHistory] = useState<ImportHistoryItem[]>([])
  const [loadingHistory, setLoadingHistory] = useState(false)

  const loadHistory = useCallback(async () => {
    setLoadingHistory(true)
    try {
      const res = await importService.getHistory({ limit: 20, offset: 0 })
      const data = res.data as { history?: ImportHistoryItem[] } | undefined
      setHistory(data?.history ?? [])
    } catch {
      // Ignore history load error
    } finally {
      setLoadingHistory(false)
    }
  }, [])

  useEffect(() => {
    if (tab === 'history') loadHistory()
  }, [tab, loadHistory])

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setErrorMessage(null)
    setBusy(true)
    try {
      const res = await importService.uploadFile(file)
      const d = res.data as unknown as UploadData
      setUploadData(d)
      setMapping(d.suggested_mapping || {})
      const previewRes = await importService.preview({
        file_token: d.file_token,
        column_mapping: d.suggested_mapping,
      })
      const pData = previewRes.data as { rows?: Record<string, unknown>[] } | undefined
      setPreviewRows(pData?.rows ?? [])
      setStep(2)
    } catch (err) {
      setErrorMessage(normalizeApiError(err, 'Failed to upload spreadsheet.').message)
    } finally {
      setBusy(false)
    }
  }

  const handleValidate = async () => {
    if (!uploadData) return
    setErrorMessage(null)
    setBusy(true)
    try {
      const res = await importService.validate({
        file_token: uploadData.file_token,
        column_mapping: mapping,
      })
      const vData = res.data as {
        rows_checked?: number
        ready_rows?: number
        errors_remaining?: number
        errors?: ValidationErrorRow[]
      }
      setValidationResult({
        rows_checked: vData.rows_checked ?? 0,
        ready_rows: vData.ready_rows ?? 0,
        errors_remaining: vData.errors_remaining ?? 0,
        errors: vData.errors ?? [],
      })
      setStep(3)
    } catch (err) {
      setErrorMessage(normalizeApiError(err, 'Validation failed.').message)
    } finally {
      setBusy(false)
    }
  }

  const handleExecute = async (skipInvalid = true) => {
    if (!uploadData) return
    setErrorMessage(null)
    setBusy(true)
    const idempotencyKey =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `imp-${Date.now()}`
    try {
      const res = await importService.execute(
        {
          file_token: uploadData.file_token,
          file_name: uploadData.file_name,
          column_mapping: mapping,
          skip_invalid_rows: skipInvalid,
          allow_partial: skipInvalid,
          confirm_replace: true,
        },
        idempotencyKey
      )
      setExecuteSummary((res.data as Record<string, unknown>) ?? {})
      setStep(4)
      markStale()
      window.dispatchEvent(new Event('stocksense:notifications-updated'))
      showToast({ type: 'success', title: 'Import completed', message: uploadData.file_name })
    } catch (err) {
      setErrorMessage(normalizeApiError(err, 'Import execution failed.').message)
    } finally {
      setBusy(false)
    }
  }

  const historyColumns: TableColumn<ImportHistoryItem>[] = [
    { key: 'file_name', header: 'File', render: (h) => <span className="font-bold">{h.file_name}</span> },
    {
      key: 'rows',
      header: 'Rows',
      align: 'right',
      render: (h) => `${h.success_count}/${h.total_rows}`,
    },
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      render: (h) => (
        <StatusBadge
          label={h.status}
          tone={h.status === 'failed' ? 'out_of_stock' : h.status === 'partial' ? 'low_stock' : 'in_stock'}
        />
      ),
    },
    { key: 'created_at', header: 'Date', render: (h) => formatDateTime(h.created_at) },
  ]

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BoldButton
          size="sm"
          variant="secondary"
          leftIcon={<ArrowLeft className="h-4 w-4" />}
          onClick={() => navigate('/inventory')}
        >
          Inventory
        </BoldButton>

        <div className="flex gap-2">
          <BoldChip
            label="Import Wizard"
            selected={tab === 'wizard'}
            icon={<FileSpreadsheet className="h-3.5 w-3.5" />}
            onClick={() => setTab('wizard')}
          />
          <BoldChip
            label="Import History"
            selected={tab === 'history'}
            icon={<History className="h-3.5 w-3.5" />}
            onClick={() => setTab('history')}
          />
        </div>
      </div>

      {tab === 'history' ? (
        <BoldTable
          columns={historyColumns}
          data={history}
          keyExtractor={(h) => h.id}
          loading={loadingHistory}
          emptyMessage="No previous imports found."
        />
      ) : (
        <BoldCard className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold tracking-tight">Bulk Inventory Import</h2>
              <p className="text-xs text-[var(--ss-muted)]">
                Upload CSV, XLSX, or XLS (max 5MB) to add or update products. Optional columns:{' '}
                <span className="font-semibold">Manufacturing Date</span> and{' '}
                <span className="font-semibold">Expiry Date</span> (YYYY-MM-DD, DD/MM/YYYY, or Excel dates). In ADD mode, a date adds a new batch.
              </p>
            </div>
            <StatusBadge label={`Step ${step} of 4`} tone="info" />
          </div>

          {errorMessage && (
            <div className="rounded-xl border-2 border-[var(--ss-border)] bg-[#E5484D] px-3.5 py-2.5 text-xs font-semibold text-white">
              {errorMessage}
            </div>
          )}

          {step === 1 && (
            <label className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-[var(--ss-border)] bg-[var(--ss-raised)] p-10 text-center hover:bg-[var(--ss-pale-blue)]/30">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[var(--ss-border)] bg-[#FFC93C] text-[#0B1230]">
                <Upload className="h-6 w-6" />
              </div>
              <div>
                <div className="text-sm font-bold">
                  {busy ? 'Uploading and parsing spreadsheet...' : 'Click to choose a CSV or Excel file'}
                </div>
                <div className="mt-1 text-xs text-[var(--ss-muted)]">
                  Supported formats: .csv, .xlsx, .xls
                </div>
              </div>
              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                className="hidden"
                disabled={busy}
                onChange={handleFileChange}
              />
            </label>
          )}

          {step === 2 && uploadData && (
            <div className="space-y-4">
              <div className="rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-pale-blue)]/40 p-3 text-xs font-semibold">
                File: {uploadData.file_name} · {uploadData.total_rows_detected} rows detected
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {uploadData.headers.map((header) => (
                  <BoldSelect
                    key={header}
                    label={`Column: ${header}`}
                    value={mapping[header] || ''}
                    onChange={(e) =>
                      setMapping((prev) => ({ ...prev, [header]: e.target.value }))
                    }
                  >
                    {TARGET_FIELDS.map((field) => (
                      <option key={field} value={field}>
                        {field ? field : 'Ignore column'}
                      </option>
                    ))}
                  </BoldSelect>
                ))}
              </div>

              {previewRows.length > 0 && (
                <div className="text-xs text-[var(--ss-muted)]">
                  Previewing {Math.min(previewRows.length, 5)} of {previewRows.length} rows ready for validation.
                </div>
              )}

              <div className="flex justify-between">
                <BoldButton variant="secondary" onClick={() => setStep(1)}>
                  Choose another file
                </BoldButton>
                <BoldButton loading={busy} onClick={handleValidate}>
                  Validate rows
                </BoldButton>
              </div>
            </div>
          )}

          {step === 3 && validationResult && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <BoldCard className="p-3.5">
                  <div className="text-xs text-[var(--ss-muted)]">Checked</div>
                  <div className="text-xl font-bold">{validationResult.rows_checked}</div>
                </BoldCard>
                <BoldCard tone="lavender" className="p-3.5">
                  <div className="text-xs">Ready</div>
                  <div className="text-xl font-bold">{validationResult.ready_rows}</div>
                </BoldCard>
                <BoldCard tone="peach" className="p-3.5">
                  <div className="text-xs">Issues</div>
                  <div className="text-xl font-bold">{validationResult.errors_remaining}</div>
                </BoldCard>
              </div>

              {validationResult.errors.length > 0 && (
                <div className="max-h-48 space-y-2 overflow-y-auto rounded-xl border-2 border-[var(--ss-border)] p-3 text-xs">
                  {validationResult.errors.map((err, idx) => (
                    <div key={idx} className="text-[#E5484D]">
                      Row {err.row_number}: {err.message}
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-between">
                <BoldButton variant="secondary" onClick={() => setStep(2)}>
                  Back to mapping
                </BoldButton>
                <BoldButton loading={busy} onClick={() => handleExecute(true)}>
                  Import {validationResult.ready_rows} valid row(s)
                </BoldButton>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[var(--ss-border)] bg-[#C9B8FF] text-[#0B1230]">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold">Import Complete</h3>
                <p className="text-sm text-[var(--ss-muted)]">
                  Imported {String(executeSummary?.success_count ?? executeSummary?.imported_count ?? '')} products from {uploadData?.file_name}.
                </p>
              </div>
              {Array.isArray(executeSummary?.warnings) && executeSummary.warnings.length > 0 && (
                <div className="mx-auto max-w-lg rounded-xl border-2 border-[#E5484D] bg-red-500/10 p-3 text-left text-xs">
                  <div className="mb-1 font-bold text-[#E5484D]">Expiry warnings</div>
                  <ul className="space-y-1">
                    {(executeSummary.warnings as { product_id: number; name: string; message: string }[]).map((w, idx) => (
                      <li key={`${w.product_id}-${idx}`} className="font-semibold text-[#E5484D]">
                        {w.name}: {w.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="flex justify-center gap-2.5">
                <BoldButton variant="secondary" onClick={() => setStep(1)}>
                  Import another file
                </BoldButton>
                <BoldButton onClick={() => navigate('/inventory')}>
                  View Inventory
                </BoldButton>
              </div>
            </div>
          )}
        </BoldCard>
      )}
    </div>
  )
}
