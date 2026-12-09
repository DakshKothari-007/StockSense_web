import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import {
  Check,
  Copy,
  KeyRound,
  Pencil,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react'
import {
  BoldButton,
  BoldCard,
  BoldDialog,
  BoldInput,
  EmptyState,
  PageHeader,
  SkeletonCard,
  StatusBadge,
  useToast,
} from '../../components'
import { staffService } from '../../services'
import { useDataRefresh } from '../../store/DataRefreshContext'
import type { StaffAccount } from '../../types'
import { normalizeApiError } from '../../utils/apiError'
import { formatDateTime } from '../../utils/formatters'

interface IssuedPinBanner {
  name: string
  username: string
  pin: string
  reason: 'created' | 'reset'
}

export function StaffPage() {
  const { showToast } = useToast()
  const { dataVersion, markStale } = useDataRefresh()
  const hasLoadedRef = useRef(false)

  const [staff, setStaff] = useState<StaffAccount[]>([])
  const [maxStaff, setMaxStaff] = useState(10)
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  // Add staff dialog
  const [addOpen, setAddOpen] = useState(false)
  const [addName, setAddName] = useState('')
  const [addUsername, setAddUsername] = useState('')
  const [addPin, setAddPin] = useState('')
  const [addError, setAddError] = useState<string | null>(null)
  const [addBusy, setAddBusy] = useState(false)

  // Enable / disable confirm dialog
  const [toggleTarget, setToggleTarget] = useState<StaffAccount | null>(null)
  const [toggleBusy, setToggleBusy] = useState(false)

  // Reset PIN dialog
  const [resetTarget, setResetTarget] = useState<StaffAccount | null>(null)
  const [resetPin, setResetPin] = useState('')
  const [resetError, setResetError] = useState<string | null>(null)
  const [resetBusy, setResetBusy] = useState(false)

  // Rename dialog
  const [renameTarget, setRenameTarget] = useState<StaffAccount | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [renameError, setRenameError] = useState<string | null>(null)
  const [renameBusy, setRenameBusy] = useState(false)

  // Delete confirm dialog
  const [deleteTarget, setDeleteTarget] = useState<StaffAccount | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)

  // One-time PIN reveal (never stored in browser storage, cleared on dismiss)
  const [issuedPin, setIssuedPin] = useState<IssuedPinBanner | null>(null)
  const [copied, setCopied] = useState(false)

  const loadStaff = useCallback(async (quiet?: unknown) => {
    if (quiet !== true) {
      setLoading(true)
    }
    setErrorMessage(null)
    try {
      const res = await staffService.listStaff()
      setStaff(res.data?.staff ?? [])
      setMaxStaff(res.data?.max_staff ?? 10)
    } catch (err) {
      setErrorMessage(normalizeApiError(err, 'Failed to load staff accounts.').message)
    } finally {
      hasLoadedRef.current = true
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadStaff(hasLoadedRef.current)
  }, [loadStaff, dataVersion])

  const handleCopyPin = async () => {
    if (!issuedPin) return
    try {
      await navigator.clipboard.writeText(issuedPin.pin)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      showToast({ type: 'info', title: 'Copy unavailable', message: 'Please note down the PIN manually.' })
    }
  }

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault()
    setAddError(null)
    const name = addName.trim()
    const username = addUsername.trim().toLowerCase()
    if (!name) {
      setAddError('Staff name is required.')
      return
    }
    if (!/^[a-z0-9._]{3,20}$/.test(username)) {
      setAddError('Username must be 3-20 characters: lowercase letters, digits, dot, or underscore.')
      return
    }
    if (!/^\d{6}$/.test(addPin)) {
      setAddError('PIN must be exactly 6 digits.')
      return
    }

    setAddBusy(true)
    try {
      const res = await staffService.createStaff({ name, username, pin: addPin })
      const created = res.data?.staff
      setIssuedPin({
        name: created?.name ?? name,
        username: created?.username ?? username,
        pin: addPin,
        reason: 'created',
      })
      setAddName('')
      setAddUsername('')
      setAddPin('')
      setAddOpen(false)
      markStale()
      showToast({ type: 'success', title: 'Staff added', message: `${name} can now sign in.` })
      await loadStaff(true)
    } catch (err) {
      setAddError(normalizeApiError(err, 'Unable to create staff account.').message)
    } finally {
      setAddBusy(false)
    }
  }

  const handleToggleStatus = async () => {
    if (!toggleTarget) return
    const nextStatus = toggleTarget.status === 'active' ? 'disabled' : 'active'
    setToggleBusy(true)
    try {
      await staffService.updateStaff({ staff_id: toggleTarget.id, status: nextStatus })
      showToast({
        type: 'success',
        title: nextStatus === 'disabled' ? 'Staff disabled' : 'Staff enabled',
        message:
          nextStatus === 'disabled'
            ? `${toggleTarget.name} was signed out immediately.`
            : `${toggleTarget.name} can sign in again.`,
      })
      setToggleTarget(null)
      markStale()
      await loadStaff(true)
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Update failed',
        message: normalizeApiError(err, 'Unable to update staff status.').message,
      })
    } finally {
      setToggleBusy(false)
    }
  }

  const handleResetPin = async (e: FormEvent) => {
    e.preventDefault()
    if (!resetTarget) return
    setResetError(null)
    if (!/^\d{6}$/.test(resetPin)) {
      setResetError('PIN must be exactly 6 digits.')
      return
    }

    setResetBusy(true)
    try {
      await staffService.updateStaff({ staff_id: resetTarget.id, pin: resetPin })
      setIssuedPin({
        name: resetTarget.name,
        username: resetTarget.username,
        pin: resetPin,
        reason: 'reset',
      })
      setResetPin('')
      setResetTarget(null)
      markStale()
      showToast({ type: 'success', title: 'PIN reset', message: `New PIN set for ${resetTarget.name}.` })
      await loadStaff(true)
    } catch (err) {
      setResetError(normalizeApiError(err, 'Unable to reset PIN.').message)
    } finally {
      setResetBusy(false)
    }
  }

  const handleRename = async (e: FormEvent) => {
    e.preventDefault()
    if (!renameTarget) return
    setRenameError(null)
    const cleanName = renameValue.trim()
    if (!cleanName) {
      setRenameError('Staff name is required.')
      return
    }
    if (cleanName.length > 100) {
      setRenameError('Staff name must be 100 characters or less.')
      return
    }

    setRenameBusy(true)
    try {
      await staffService.updateStaff({ staff_id: renameTarget.id, name: cleanName })
      setRenameTarget(null)
      markStale()
      showToast({ type: 'success', title: 'Staff renamed', message: cleanName })
      await loadStaff(true)
    } catch (err) {
      setRenameError(normalizeApiError(err, 'Unable to rename staff member.').message)
    } finally {
      setRenameBusy(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleteBusy(true)
    try {
      await staffService.deleteStaff({ staff_id: deleteTarget.id })
      const deletedName = deleteTarget.name
      setDeleteTarget(null)
      markStale()
      showToast({ type: 'success', title: 'Staff deleted', message: `${deletedName} has been removed.` })
      await loadStaff(true)
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Delete failed',
        message: normalizeApiError(err, 'Unable to delete staff member.').message,
      })
    } finally {
      setDeleteBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Staff Accounts"
        subtitle={`${staff.length} of ${maxStaff} staff accounts used`}
        actions={
          <BoldButton
            size="sm"
            variant="primary"
            leftIcon={<UserPlus className="h-4 w-4" />}
            disabled={staff.length >= maxStaff}
            onClick={() => {
              setAddError(null)
              setAddOpen(true)
            }}
          >
            Add staff
          </BoldButton>
        }
      />

      {/* One-time PIN reveal card */}
      {issuedPin && (
        <BoldCard tone="yellow" className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-sm font-bold text-[#0B1230]">
                {issuedPin.reason === 'created'
                  ? `Staff account created for ${issuedPin.name}`
                  : `New PIN set for ${issuedPin.name}`}
              </div>
              <p className="mt-0.5 text-xs text-[#0B1230]/80">
                Hand over this PIN now. For security, it will not be shown again once you dismiss this notice.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIssuedPin(null)}
              className="cursor-pointer rounded-lg border-2 border-[#0B1230] bg-white px-2.5 py-1 text-xs font-bold text-[#0B1230]"
            >
              Dismiss
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-3 rounded-xl border-2 border-[#0B1230] bg-white px-3.5 py-2.5 text-[#0B1230]">
            <div className="text-xs">
              <span className="font-semibold text-[#5A6282]">Username: </span>
              <span className="font-mono font-bold">{issuedPin.username}</span>
            </div>
            <div className="text-xs">
              <span className="font-semibold text-[#5A6282]">PIN: </span>
              <span className="font-mono text-base font-bold tracking-widest">{issuedPin.pin}</span>
            </div>
            <BoldButton
              size="sm"
              variant="secondary"
              leftIcon={copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              onClick={handleCopyPin}
              className="ml-auto"
            >
              {copied ? 'Copied' : 'Copy PIN'}
            </BoldButton>
          </div>
        </BoldCard>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : errorMessage ? (
        <BoldCard className="space-y-3 text-center">
          <p className="text-sm font-semibold text-[#E5484D]">{errorMessage}</p>
          <BoldButton size="sm" leftIcon={<RefreshCw className="h-4 w-4" />} onClick={loadStaff}>
            Retry
          </BoldButton>
        </BoldCard>
      ) : staff.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title="No staff yet"
          description="No staff yet. Add your first staff member."
          action={
            <BoldButton
              size="sm"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => {
                setAddError(null)
                setAddOpen(true)
              }}
            >
              Add staff
            </BoldButton>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {staff.map((member) => {
            const isActive = member.status === 'active'
            return (
              <BoldCard key={member.id} className="flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-bold text-[var(--ss-ink)]">{member.name}</h3>
                    <div className="mt-0.5 font-mono text-xs text-[var(--ss-muted)]">@{member.username}</div>
                    <div className="mt-2 text-xs text-[var(--ss-muted)]">
                      Last login: {member.last_login_at ? formatDateTime(member.last_login_at) : 'Never'}
                    </div>
                  </div>
                  <StatusBadge
                    label={isActive ? 'ACTIVE' : 'DISABLED'}
                    tone={isActive ? 'in_stock' : 'out_of_stock'}
                  />
                </div>

                <div className="flex flex-wrap gap-2 border-t border-[var(--ss-border)]/15 pt-3">
                  <BoldButton
                    size="sm"
                    variant="secondary"
                    leftIcon={<Pencil className="h-4 w-4" />}
                    onClick={() => {
                      setRenameValue(member.name)
                      setRenameError(null)
                      setRenameTarget(member)
                    }}
                    className="min-h-11 flex-1"
                  >
                    Rename
                  </BoldButton>
                  <BoldButton
                    size="sm"
                    variant="secondary"
                    leftIcon={<KeyRound className="h-4 w-4" />}
                    onClick={() => {
                      setResetPin('')
                      setResetError(null)
                      setResetTarget(member)
                    }}
                    className="min-h-11 flex-1"
                  >
                    Reset PIN
                  </BoldButton>
                  <BoldButton
                    size="sm"
                    variant={isActive ? 'danger' : 'primary'}
                    leftIcon={isActive ? <ShieldAlert className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
                    onClick={() => setToggleTarget(member)}
                    className="min-h-11 flex-1"
                  >
                    {isActive ? 'Disable' : 'Enable'}
                  </BoldButton>
                  <BoldButton
                    size="sm"
                    variant="danger"
                    leftIcon={<Trash2 className="h-4 w-4" />}
                    onClick={() => setDeleteTarget(member)}
                    className="min-h-11 flex-1"
                  >
                    Delete
                  </BoldButton>
                </div>
              </BoldCard>
            )
          })}
        </div>
      )}

      {/* Add Staff Dialog */}
      <BoldDialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Staff Member"
        description="Staff can record sales, view inventory (without cost price), view bills, and receive stock."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {addError && (
            <div className="rounded-xl border-2 border-[var(--ss-border)] bg-[#E5484D] px-3 py-2 text-xs font-semibold text-white">
              {addError}
            </div>
          )}
          <BoldInput
            label="Full Name"
            placeholder="e.g. Raju Cashier"
            value={addName}
            onChange={(e) => setAddName(e.target.value)}
          />
          <BoldInput
            label="Username"
            placeholder="e.g. raju.pos"
            autoCapitalize="none"
            autoCorrect="off"
            value={addUsername}
            onChange={(e) => setAddUsername(e.target.value.toLowerCase())}
            hint="3-20 chars: lowercase letters, digits, dot, or underscore"
          />
          <BoldInput
            label="6-digit PIN"
            type="text"
            inputMode="numeric"
            pattern="\d{6}"
            maxLength={6}
            placeholder="123456"
            value={addPin}
            onChange={(e) => setAddPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
          />
          <div className="flex justify-end gap-2 pt-2">
            <BoldButton type="button" variant="secondary" size="sm" onClick={() => setAddOpen(false)}>
              Cancel
            </BoldButton>
            <BoldButton type="submit" variant="primary" size="sm" loading={addBusy}>
              Create staff
            </BoldButton>
          </div>
        </form>
      </BoldDialog>

      {/* Reset PIN Dialog */}
      <BoldDialog
        open={resetTarget != null}
        onClose={() => setResetTarget(null)}
        title={`Reset PIN for ${resetTarget?.name ?? ''}`}
        description="Enter a new 6-digit PIN. This also clears any login lockout."
      >
        <form onSubmit={handleResetPin} className="space-y-4">
          {resetError && (
            <div className="rounded-xl border-2 border-[var(--ss-border)] bg-[#E5484D] px-3 py-2 text-xs font-semibold text-white">
              {resetError}
            </div>
          )}
          <BoldInput
            label="New 6-digit PIN"
            type="text"
            inputMode="numeric"
            pattern="\d{6}"
            maxLength={6}
            placeholder="654321"
            value={resetPin}
            onChange={(e) => setResetPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
          />
          <div className="flex justify-end gap-2 pt-2">
            <BoldButton type="button" variant="secondary" size="sm" onClick={() => setResetTarget(null)}>
              Cancel
            </BoldButton>
            <BoldButton type="submit" variant="primary" size="sm" loading={resetBusy}>
              Save new PIN
            </BoldButton>
          </div>
        </form>
      </BoldDialog>

      {/* Enable / Disable Confirm Dialog */}
      <BoldDialog
        open={toggleTarget != null}
        onClose={() => setToggleTarget(null)}
        title={toggleTarget?.status === 'active' ? 'Disable staff account?' : 'Enable staff account?'}
        description={
          toggleTarget?.status === 'active'
            ? `Disabling ${toggleTarget.name} will sign them out immediately and block new logins.`
            : `Enabling ${toggleTarget?.name ?? ''} will allow them to sign in again.`
        }
        footer={
          <>
            <BoldButton variant="secondary" size="sm" onClick={() => setToggleTarget(null)}>
              Cancel
            </BoldButton>
            <BoldButton
              variant={toggleTarget?.status === 'active' ? 'danger' : 'primary'}
              size="sm"
              loading={toggleBusy}
              onClick={handleToggleStatus}
            >
              {toggleTarget?.status === 'active' ? 'Disable' : 'Enable'}
            </BoldButton>
          </>
        }
      />

      {/* Rename Staff Dialog */}
      <BoldDialog
        open={renameTarget != null}
        onClose={() => setRenameTarget(null)}
        title={`Rename @${renameTarget?.username ?? ''}`}
      >
        <form onSubmit={handleRename} className="space-y-4">
          {renameError && (
            <div className="rounded-xl border-2 border-[var(--ss-border)] bg-[#E5484D] px-3 py-2 text-xs font-semibold text-white">
              {renameError}
            </div>
          )}
          <BoldInput
            label="Full Name"
            maxLength={100}
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <BoldButton type="button" variant="secondary" size="sm" onClick={() => setRenameTarget(null)}>
              Cancel
            </BoldButton>
            <BoldButton type="submit" variant="primary" size="sm" loading={renameBusy}>
              Save
            </BoldButton>
          </div>
        </form>
      </BoldDialog>

      {/* Delete Confirm Dialog */}
      <BoldDialog
        open={deleteTarget != null}
        onClose={() => {
          if (!deleteBusy) setDeleteTarget(null)
        }}
        title="Delete staff account?"
        description={
          deleteTarget
            ? `Delete ${deleteTarget.name}? They will be signed out and cannot log in again. Their past bills will show 'Billed by Owner'. To keep the history, use Disable instead.`
            : ''
        }
        footer={
          <>
            <BoldButton variant="secondary" size="sm" disabled={deleteBusy} onClick={() => setDeleteTarget(null)}>
              Cancel
            </BoldButton>
            <BoldButton variant="danger" size="sm" loading={deleteBusy} onClick={handleDelete}>
              Delete
            </BoldButton>
          </>
        }
      />
    </div>
  )
}
