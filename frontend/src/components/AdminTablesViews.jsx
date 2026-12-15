import {
  CheckCircle2,
  XCircle,
  Eye,
  Search,
  PauseCircle,
  PlayCircle,
  Ban,
  Unlock,
  Snowflake,
  Landmark,
  RotateCcw,
  Trash2,
  Check,
  X,
} from 'lucide-react'
import BankLogoBadge from './BankLogoBadge.jsx'

const ADMIN_CARD = 'bg-white rounded-[24px] shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.04]'

function StatusTag({ status }) {
  const raw = String(status || '').replace(/_/g, ' ').trim()
  const s = raw.toUpperCase()
  const label = raw ? raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase() : ''
  const isGreen = s === 'APPROVED' || s === 'ACTIVE' || s === 'LIVE'
  const isRed = s === 'REJECTED' || s === 'TERMINATED' || s === 'CLOSED'
  const isBlue = s === 'FROZEN'
  const styles = isGreen
    ? 'bg-[#ECFDF5] text-[#047857]'
    : isRed
      ? 'bg-[#FEF2F2] text-[#DC2626]'
      : isBlue
        ? 'bg-[#EFF6FF] text-[#0071E3]'
        : 'bg-[#FFFBEB] text-[#B45309]'
  const dotColor = isGreen
    ? 'bg-[#10B981]'
    : isRed
      ? 'bg-[#EF4444]'
      : isBlue
        ? 'bg-[#0071E3]'
        : 'bg-[#F59E0B]'

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1 rounded-full whitespace-nowrap ${styles}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
      <span>{label}</span>
    </span>
  )
}

function formatDateTime(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function AdminApprovalsView({
  banks,
  filteredApprovals,
  selectedApprovalIds,
  setSelectedApprovalIds,
  approvalStatusFilter,
  setApprovalStatusFilter,
  approvalSearch,
  setApprovalSearch,
  pendingApprovalsCount,
  approvedBanksCount,
  rejectedBanksCount,
  busyActionId,
  reviewingId,
  handleBulkApproveSubmissions,
  handleReviewBank,
  setRejectTargets,
  setRejectionReason,
  setPreviewImage,
}) {
  const terminatedApprovalsCount = banks.filter((b) => b.status === 'TERMINATED').length
  const selectedApprovals = filteredApprovals.filter((b) =>
    selectedApprovalIds.includes(b.id)
  )
  const allChecked =
    filteredApprovals.length > 0 &&
    filteredApprovals.every((b) => selectedApprovalIds.includes(b.id))
  const pendingSelected = selectedApprovals.filter(
    (b) => b.status === 'PENDING_APPROVAL'
  )

  const toggleApproval = (id) => {
    setSelectedApprovalIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  const toggleAllApprovals = () => {
    if (allChecked) {
      const visible = new Set(filteredApprovals.map((b) => b.id))
      setSelectedApprovalIds((prev) => prev.filter((id) => !visible.has(id)))
    } else {
      setSelectedApprovalIds(
        Array.from(new Set([...selectedApprovalIds, ...filteredApprovals.map((b) => b.id)]))
      )
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-[-0.02em] text-[#111827]">
            Bank Approvals &amp; Proof Verification
          </h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            Streamlined institutional charter verification, branch geo-proof audit, and status governance.
          </p>
        </div>

        <div className={`${ADMIN_CARD} inline-flex items-center divide-x divide-[#EAECEF] text-xs`}>
          <div className="px-3.5 py-2 flex items-center gap-1.5">
            <span className="text-[#64748B]">Total</span>
            <span className="font-bold text-[#111827] tabular-nums">{banks.length}</span>
          </div>
          <div className="px-3.5 py-2 flex items-center gap-1.5">
            <span className="text-[#64748B]">Pending</span>
            <span className="font-bold text-[#D97706] tabular-nums">{pendingApprovalsCount}</span>
          </div>
          <div className="px-3.5 py-2 flex items-center gap-1.5">
            <span className="text-[#64748B]">Approved</span>
            <span className="font-bold text-[#059669] tabular-nums">{approvedBanksCount}</span>
          </div>
          <div className="px-3.5 py-2 flex items-center gap-1.5">
            <span className="text-[#64748B]">Rejected</span>
            <span className="font-bold text-[#DC2626] tabular-nums">{rejectedBanksCount}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { value: '', label: `All (${banks.length})` },
            { value: 'PENDING_APPROVAL', label: `Pending Approval (${pendingApprovalsCount})` },
            { value: 'APPROVED', label: `Approved (${approvedBanksCount})` },
            { value: 'REJECTED', label: `Rejected (${rejectedBanksCount})` },
            { value: 'TERMINATED', label: `Terminated (${terminatedApprovalsCount})` },
          ].map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setApprovalStatusFilter(f.value)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                approvalStatusFilter === f.value
                  ? 'bg-[#1D1D1F] text-white shadow-sm'
                  : 'bg-[#ECECEE] text-[#1D1D1F]/80 hover:bg-[#E2E2E7]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-56">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6E6E73]" />
            <input
              type="text"
              className="w-full rounded-full bg-[#ECECEE] border border-transparent pl-8 pr-3 py-1.5 text-xs text-[#1D1D1F] placeholder-[#6E6E73] focus:bg-white focus:border-[#0071E3] focus:outline-none transition-colors"
              placeholder="Filter by bank, manager, email..."
              value={approvalSearch}
              onChange={(e) => setApprovalSearch(e.target.value)}
            />
          </div>

          <button
            type="button"
            disabled={pendingSelected.length === 0 || busyActionId === 'bulk-approve-banks'}
            onClick={() => handleBulkApproveSubmissions(pendingSelected)}
            className="rounded-full bg-[#ECECEE] border border-transparent hover:bg-[#E2E2E7] hover:border-[#059669] hover:text-[#059669] disabled:opacity-45 text-[#475569] text-xs font-semibold py-1.5 px-3 inline-flex items-center gap-1.5 transition-colors"
          >
            <CheckCircle2 size={13} />
            <span>Approve Selected ({pendingSelected.length})</span>
          </button>
          <button
            type="button"
            disabled={pendingSelected.length === 0}
            onClick={() => {
              setRejectTargets(pendingSelected)
              setRejectionReason('')
            }}
            className="rounded-full bg-[#ECECEE] border border-transparent hover:bg-[#E2E2E7] hover:border-[#DC2626] hover:text-[#DC2626] disabled:opacity-45 text-[#475569] text-xs font-semibold py-1.5 px-3 inline-flex items-center gap-1.5 transition-colors"
          >
            <XCircle size={13} />
            <span>Reject Selected ({pendingSelected.length})</span>
          </button>
        </div>
      </div>

      <div className={`${ADMIN_CARD} overflow-hidden`}>
        {filteredApprovals.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#64748B]">
            No bank applications match the selected filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[#F5F5F7]/70 border-b border-black/[0.06] text-xs font-semibold text-[#6E6E73]">
                <tr>
                  <th className="py-3 px-4 w-24">
                    <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={allChecked}
                        onChange={toggleAllApprovals}
                        className="w-3.5 h-3.5 rounded accent-[#0B1221] cursor-pointer"
                      />
                      <span>ID</span>
                    </label>
                  </th>
                  <th className="py-3 px-4">Institution &amp; Status</th>
                  <th className="py-3 px-4">Applicant Manager</th>
                  <th className="py-3 px-4">Organization Email</th>
                  <th className="py-3 px-4">Registered Branch / HQ Address</th>
                  <th className="py-3 px-4">Submitted</th>
                  <th className="py-3 px-4 text-center">Location Proof</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {filteredApprovals.map((b) => {
                  const isChecked = selectedApprovalIds.includes(b.id)
                  return (
                    <tr
                      key={b.id}
                      onClick={() => toggleApproval(b.id)}
                      className={`cursor-pointer transition-colors ${
                        isChecked ? 'bg-[#0071e3]/[0.06]' : 'hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <td className="py-3.5 px-4 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleApproval(b.id)}
                            className="w-3.5 h-3.5 rounded accent-[#0B1221] cursor-pointer"
                          />
                          <span className="font-medium text-[#64748B]">
                            #{String(b.id).padStart(4, '0')}
                          </span>
                        </label>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <BankLogoBadge bankName={b.bankName} bankLogo={b.bankLogo} size={22} />
                          <span className="font-bold text-[#111827] uppercase">{b.bankName}</span>
                          <StatusTag status={b.status} />
                        </div>
                        {b.status === 'REJECTED' && b.rejectionReason && (
                          <p className="text-[11px] text-[#DC2626] mt-0.5 truncate max-w-[240px]" title={b.rejectionReason}>
                            Reason: {b.rejectionReason}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-[#111827]">{b.managerName}</p>
                        <p className="text-[11px] text-[#64748B]">{b.managerEmail}</p>
                      </td>
                      <td className="py-3.5 px-4 text-[#334155]">{b.organizationEmail}</td>
                      <td className="py-3.5 px-4 text-[#475569] max-w-[220px] truncate" title={b.address}>
                        {b.address}
                      </td>
                      <td className="py-3.5 px-4 text-[#64748B] whitespace-nowrap tabular-nums">
                        {formatDateTime(b.createdAt)}
                      </td>
                      <td className="py-3.5 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                        {b.locationImageProof ? (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewImage({ title: `${b.bankName} — Location Proof`, src: b.locationImageProof })
                            }
                            className="w-11 h-9 mx-auto rounded-lg overflow-hidden border border-[#E2E8F0] block hover:ring-2 hover:ring-[#0071e3]"
                            title="Inspect Proof"
                          >
                            <img src={b.locationImageProof} alt={b.bankName} className="w-full h-full object-cover" />
                          </button>
                        ) : (
                          <span className="text-[#94A3B8]">—</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewImage({ title: `${b.bankName} — Location Proof`, src: b.locationImageProof })
                            }
                            className="rounded-full bg-[#ECECEE] border border-transparent hover:bg-[#E2E2E7] hover:border-[#0B1221] text-[#334155] px-2.5 py-1 text-[11px] font-semibold inline-flex items-center gap-1"
                          >
                            <Eye size={12} />
                            <span>Inspect</span>
                          </button>
                          {b.status === 'PENDING_APPROVAL' && (
                            <>
                              <button
                                type="button"
                                disabled={reviewingId === b.id}
                                onClick={() => handleReviewBank(b.id, true)}
                                className="p-1.5 rounded-lg text-[#059669] hover:bg-[#ECFDF5] transition-colors"
                                title="Approve Bank"
                              >
                                <Check size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRejectTargets([b])
                                  setRejectionReason('')
                                }}
                                className="p-1.5 rounded-lg text-[#DC2626] hover:bg-[#FEF2F2] transition-colors"
                                title="Reject Bank"
                              >
                                <X size={14} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

export function AdminRegisteredBanksView({
  registeredBanks,
  filteredRegisteredBanks,
  selectedBankIds,
  setSelectedBankIds,
  regBankFilter,
  setRegBankFilter,
  regBankSearch,
  setRegBankSearch,
  pausedBanksCount,
  busyActionId,
  setDetailBank,
  handleToggleServerPause,
  handleTerminateBank,
  handleUnterminateBank,
  handleDeleteBank,
}) {
  const activeServerCount = registeredBanks.filter((b) => b.status === 'APPROVED' && !b.serverPaused).length
  const terminatedBanksCount = registeredBanks.filter((b) => b.status === 'TERMINATED').length
  const selectedBanks = filteredRegisteredBanks.filter((b) =>
    selectedBankIds.includes(b.id)
  )
  const selectableAll =
    filteredRegisteredBanks.length > 0 &&
    filteredRegisteredBanks.every((b) => selectedBankIds.includes(b.id))
  const activeSelected = selectedBanks.filter((b) => b.status !== 'TERMINATED')
  const terminatedSelected = selectedBanks.filter((b) => b.status === 'TERMINATED')
  const allSelectedPaused =
    activeSelected.length > 0 && activeSelected.every((b) => b.serverPaused)

  const toggleRow = (id) => {
    setSelectedBankIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  const toggleAll = () => {
    if (selectableAll) {
      const visibleIds = new Set(filteredRegisteredBanks.map((b) => b.id))
      setSelectedBankIds((prev) => prev.filter((id) => !visibleIds.has(id)))
    } else {
      const merged = new Set([
        ...selectedBankIds,
        ...filteredRegisteredBanks.map((b) => b.id),
      ])
      setSelectedBankIds(Array.from(merged))
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-[-0.02em] text-[#111827]">
            Registered Bank
          </h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            Institution server controls, customer account totals, transaction volume, and lifecycle actions.
          </p>
        </div>

        <div className={`${ADMIN_CARD} inline-flex items-center divide-x divide-[#EAECEF] text-xs`}>
          <div className="px-3.5 py-2 flex items-center gap-1.5">
            <span className="text-[#64748B]">Total</span>
            <span className="font-bold text-[#111827] tabular-nums">{registeredBanks.length}</span>
          </div>
          <div className="px-3.5 py-2 flex items-center gap-1.5">
            <span className="text-[#64748B]">Live</span>
            <span className="font-bold text-[#059669] tabular-nums">{activeServerCount}</span>
          </div>
          <div className="px-3.5 py-2 flex items-center gap-1.5">
            <span className="text-[#64748B]">Paused</span>
            <span className="font-bold text-[#D97706] tabular-nums">{pausedBanksCount}</span>
          </div>
          <div className="px-3.5 py-2 flex items-center gap-1.5">
            <span className="text-[#64748B]">Terminated</span>
            <span className="font-bold text-[#DC2626] tabular-nums">{terminatedBanksCount}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'ALL', label: `All Banks (${registeredBanks.length})` },
            { id: 'ACTIVE', label: `Active Server (${activeServerCount})` },
            { id: 'PAUSED', label: `Paused (${pausedBanksCount})` },
            { id: 'TERMINATED', label: `Terminated (${terminatedBanksCount})` },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setRegBankFilter(f.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                regBankFilter === f.id
                  ? 'bg-[#1D1D1F] text-white shadow-sm'
                  : 'bg-[#ECECEE] text-[#1D1D1F]/80 hover:bg-[#E2E2E7]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-48">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6E6E73]" />
            <input
              type="text"
              className="w-full rounded-full bg-[#ECECEE] border border-transparent pl-8 pr-3 py-1.5 text-xs text-[#1D1D1F] placeholder-[#6E6E73] focus:bg-white focus:border-[#0071E3] focus:outline-none transition-colors"
              placeholder="Search registered banks..."
              value={regBankSearch}
              onChange={(e) => setRegBankSearch(e.target.value)}
            />
          </div>

          <button
            type="button"
            disabled={selectedBanks.length !== 1}
            onClick={() => selectedBanks.length === 1 && setDetailBank(selectedBanks[0])}
            className="rounded-full bg-[#ECECEE] border border-transparent hover:bg-[#E2E2E7] hover:border-[#0B1221] disabled:opacity-45 text-[#334155] text-xs font-semibold py-1.5 px-3 inline-flex items-center gap-1"
          >
            <Eye size={13} />
            <span>View Details</span>
          </button>
          <button
            type="button"
            disabled={activeSelected.length === 0 || busyActionId === 'bulk-pause'}
            onClick={() => handleToggleServerPause(activeSelected)}
            className="rounded-full bg-[#ECECEE] border border-transparent hover:bg-[#E2E2E7] hover:border-[#D97706] hover:text-[#D97706] disabled:opacity-45 text-[#334155] text-xs font-semibold py-1.5 px-3 inline-flex items-center gap-1"
          >
            {allSelectedPaused ? <PlayCircle size={13} /> : <PauseCircle size={13} />}
            <span>{allSelectedPaused ? 'Resume Server' : 'Pause Server'}</span>
          </button>
          <button
            type="button"
            disabled={activeSelected.length === 0 || busyActionId === 'bulk-terminate'}
            onClick={() => handleTerminateBank(activeSelected)}
            className="rounded-full bg-[#ECECEE] border border-transparent hover:bg-[#E2E2E7] hover:border-[#DC2626] hover:text-[#DC2626] disabled:opacity-45 text-[#334155] text-xs font-semibold py-1.5 px-3 inline-flex items-center gap-1"
          >
            <Ban size={13} />
            <span>Terminate</span>
          </button>
          <button
            type="button"
            disabled={terminatedSelected.length === 0 || busyActionId === 'bulk-unterm-bank'}
            onClick={() => handleUnterminateBank(terminatedSelected)}
            className="rounded-full bg-[#ECECEE] border border-transparent hover:bg-[#E2E2E7] hover:border-[#059669] hover:text-[#059669] disabled:opacity-45 text-[#334155] text-xs font-semibold py-1.5 px-3 inline-flex items-center gap-1"
          >
            <RotateCcw size={13} />
            <span>Unterminate</span>
          </button>
          <button
            type="button"
            disabled={terminatedSelected.length === 0 || busyActionId === 'bulk-delete-bank'}
            onClick={() => handleDeleteBank(terminatedSelected)}
            className="rounded-full bg-[#ECECEE] border border-transparent hover:bg-[#E2E2E7] hover:border-[#DC2626] hover:text-[#DC2626] disabled:opacity-45 text-[#334155] text-xs font-semibold py-1.5 px-3 inline-flex items-center gap-1"
            title="Delete only works when bank is terminated"
          >
            <Trash2 size={13} />
            <span>Delete</span>
          </button>
        </div>
      </div>

      <div className={`${ADMIN_CARD} overflow-hidden`}>
        {filteredRegisteredBanks.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#64748B]">
            No registered banks match your filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[#F5F5F7]/70 border-b border-black/[0.06] text-xs font-semibold text-[#6E6E73]">
                <tr>
                  <th className="py-3 px-4 w-24">
                    <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={selectableAll}
                        onChange={toggleAll}
                        className="w-3.5 h-3.5 rounded accent-[#0B1221] cursor-pointer"
                      />
                      <span>S.no</span>
                    </label>
                  </th>
                  <th className="py-3 px-4 text-center w-16">Logo</th>
                  <th className="py-3 px-4">Name of the Bank</th>
                  <th className="py-3 px-4">E-mail</th>
                  <th className="py-3 px-4 text-right">Total Customers</th>
                  <th className="py-3 px-4 text-right">User Transactions</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-center">Live</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {filteredRegisteredBanks.map((bank, idx) => {
                  const isChecked = selectedBankIds.includes(bank.id)
                  const isTerminated = bank.status === 'TERMINATED'
                  const liveLabel = isTerminated ? 'TERMINATED' : bank.serverPaused ? 'PAUSED' : 'LIVE'

                  return (
                    <tr
                      key={bank.id}
                      onClick={() => toggleRow(bank.id)}
                      className={`cursor-pointer transition-colors ${
                        isChecked ? 'bg-[#0071e3]/[0.06]' : 'hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <td className="py-3.5 px-4 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleRow(bank.id)}
                            className="w-3.5 h-3.5 rounded accent-[#0B1221] cursor-pointer"
                          />
                          <span className="font-medium text-[#64748B]">{idx + 1})</span>
                        </label>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex justify-center">
                          <BankLogoBadge bankName={bank.bankName} bankLogo={bank.bankLogo} size={34} />
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-bold text-[#111827] uppercase">{bank.bankName}</td>
                      <td className="py-3.5 px-4 text-[#334155]">{bank.organizationEmail}</td>
                      <td className="py-3.5 px-4 text-right font-semibold text-[#111827] tabular-nums">
                        {(bank.totalCustomerAccounts || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold text-[#111827] tabular-nums">
                        {(bank.totalTransactions || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <StatusTag status={bank.status} />
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <StatusTag status={liveLabel} />
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setDetailBank(bank)}
                            className="rounded-full bg-[#ECECEE] border border-transparent hover:bg-[#E2E2E7] hover:border-[#0B1221] text-[#334155] px-2.5 py-1 text-[11px] font-semibold inline-flex items-center gap-1"
                          >
                            <Eye size={12} />
                            <span>Details</span>
                          </button>
                          {!isTerminated ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleToggleServerPause(bank)}
                                className="p-1.5 rounded-lg text-[#D97706] hover:bg-[#FFFBEB]"
                                title={bank.serverPaused ? 'Resume Server' : 'Pause Server'}
                              >
                                {bank.serverPaused ? <PlayCircle size={14} /> : <PauseCircle size={14} />}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleTerminateBank(bank)}
                                className="p-1.5 rounded-lg text-[#DC2626] hover:bg-[#FEF2F2]"
                                title="Terminate Bank"
                              >
                                <Ban size={14} />
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => handleUnterminateBank(bank)}
                                className="p-1.5 rounded-lg text-[#059669] hover:bg-[#ECFDF5]"
                                title="Unterminate Bank"
                              >
                                <RotateCcw size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteBank(bank)}
                                className="p-1.5 rounded-lg text-[#DC2626] hover:bg-[#FEF2F2]"
                                title="Delete Terminated Bank"
                              >
                                <Trash2 size={14} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

export function AdminCustomersView({
  customers,
  frozenCustomers,
  filteredCustomers,
  selectedCustomerIds,
  setSelectedCustomerIds,
  custSearch,
  setCustSearch,
  custBankFilter,
  setCustBankFilter,
  custStatusFilter,
  setCustStatusFilter,
  uniqueBankNames,
  busyActionId,
  setFreezeTarget,
  setFreezeReason,
  setFreezeDays,
  handleUnfreeze,
  handleTerminateCustomer,
  handleUnterminateCustomer,
  handleDeleteCustomer,
}) {
  const activeCustCount = customers.filter((c) => c.userStatus !== 'TERMINATED' && c.accountStatus === 'ACTIVE').length
  const termCustCount = customers.filter((c) => c.userStatus === 'TERMINATED').length
  const selectedCusts = filteredCustomers.filter((c) =>
    selectedCustomerIds.includes(c.userId)
  )
  const allChecked =
    filteredCustomers.length > 0 &&
    filteredCustomers.every((c) => selectedCustomerIds.includes(c.userId))
  const freezableSelected = selectedCusts.filter(
    (c) => c.userStatus !== 'TERMINATED' && c.accountStatus !== 'FROZEN'
  )
  const unfreezableSelected = selectedCusts.filter(
    (c) => c.accountStatus === 'FROZEN'
  )
  const terminableSelected = selectedCusts.filter(
    (c) => c.userStatus !== 'TERMINATED'
  )
  const terminatedCustSelected = selectedCusts.filter(
    (c) => c.userStatus === 'TERMINATED'
  )

  const toggleCust = (id) => {
    setSelectedCustomerIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  const toggleAllCusts = () => {
    if (allChecked) {
      const visible = new Set(filteredCustomers.map((c) => c.userId))
      setSelectedCustomerIds((prev) => prev.filter((id) => !visible.has(id)))
    } else {
      setSelectedCustomerIds(
        Array.from(new Set([...selectedCustomerIds, ...filteredCustomers.map((c) => c.userId)]))
      )
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-[-0.02em] text-[#111827]">
            Customers
          </h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            Customer bank mapping, UPI handles, freeze controls, and account termination.
          </p>
        </div>

        <div className={`${ADMIN_CARD} inline-flex items-center divide-x divide-[#EAECEF] text-xs`}>
          <div className="px-3.5 py-2 flex items-center gap-1.5">
            <span className="text-[#64748B]">Total</span>
            <span className="font-bold text-[#111827] tabular-nums">{customers.length}</span>
          </div>
          <div className="px-3.5 py-2 flex items-center gap-1.5">
            <span className="text-[#64748B]">Active</span>
            <span className="font-bold text-[#059669] tabular-nums">{activeCustCount}</span>
          </div>
          <div className="px-3.5 py-2 flex items-center gap-1.5">
            <span className="text-[#64748B]">Frozen</span>
            <span className="font-bold text-[#1D4ED8] tabular-nums">{frozenCustomers.length}</span>
          </div>
          <div className="px-3.5 py-2 flex items-center gap-1.5">
            <span className="text-[#64748B]">Terminated</span>
            <span className="font-bold text-[#DC2626] tabular-nums">{termCustCount}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'ALL', label: `All (${customers.length})` },
            { id: 'ACTIVE', label: `Active (${activeCustCount})` },
            { id: 'FROZEN', label: `Frozen (${frozenCustomers.length})` },
            { id: 'TERMINATED', label: `Terminated (${termCustCount})` },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setCustStatusFilter(f.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                custStatusFilter === f.id
                  ? 'bg-[#1D1D1F] text-white shadow-sm'
                  : 'bg-[#ECECEE] text-[#1D1D1F]/80 hover:bg-[#E2E2E7]'
              }`}
            >
              {f.label}
            </button>
          ))}
          <select
            className="rounded-full bg-[#ECECEE] border border-transparent hover:bg-[#E2E2E7] px-3 py-1.5 text-xs font-semibold text-[#475569] focus:outline-none focus:border-[#0B1221]"
            value={custBankFilter}
            onChange={(e) => setCustBankFilter(e.target.value)}
          >
            <option value="ALL">All Banks</option>
            {uniqueBankNames.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
            <option value="Unlinked">Unlinked</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-48">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6E6E73]" />
            <input
              type="text"
              className="w-full rounded-full bg-[#ECECEE] border border-transparent pl-8 pr-3 py-1.5 text-xs text-[#1D1D1F] placeholder-[#6E6E73] focus:bg-white focus:border-[#0071E3] focus:outline-none transition-colors"
              placeholder="Search name, email, UPI..."
              value={custSearch}
              onChange={(e) => setCustSearch(e.target.value)}
            />
          </div>

          <button
            type="button"
            disabled={freezableSelected.length === 0}
            onClick={() => {
              setFreezeTarget(freezableSelected)
              setFreezeReason('')
              setFreezeDays('')
            }}
            className="rounded-full bg-[#ECECEE] border border-transparent hover:bg-[#E2E2E7] hover:border-[#1D4ED8] hover:text-[#1D4ED8] disabled:opacity-45 text-[#334155] text-xs font-semibold py-1.5 px-3 inline-flex items-center gap-1"
          >
            <Snowflake size={13} />
            <span>Freeze</span>
          </button>
          <button
            type="button"
            disabled={unfreezableSelected.length === 0 || busyActionId === 'bulk-unfreeze'}
            onClick={() => handleUnfreeze(unfreezableSelected)}
            className="rounded-full bg-[#ECECEE] border border-transparent hover:bg-[#E2E2E7] hover:border-[#059669] hover:text-[#059669] disabled:opacity-45 text-[#334155] text-xs font-semibold py-1.5 px-3 inline-flex items-center gap-1"
          >
            <Unlock size={13} />
            <span>Unfreeze</span>
          </button>
          <button
            type="button"
            disabled={terminableSelected.length === 0 || busyActionId === 'bulk-term-cust'}
            onClick={() => handleTerminateCustomer(terminableSelected)}
            className="rounded-full bg-[#ECECEE] border border-transparent hover:bg-[#E2E2E7] hover:border-[#DC2626] hover:text-[#DC2626] disabled:opacity-45 text-[#334155] text-xs font-semibold py-1.5 px-3 inline-flex items-center gap-1"
          >
            <Ban size={13} />
            <span>Terminate</span>
          </button>
          <button
            type="button"
            disabled={terminatedCustSelected.length === 0 || busyActionId === 'bulk-unterm-cust'}
            onClick={() => handleUnterminateCustomer(terminatedCustSelected)}
            className="rounded-full bg-[#ECECEE] border border-transparent hover:bg-[#E2E2E7] hover:border-[#059669] hover:text-[#059669] disabled:opacity-45 text-[#334155] text-xs font-semibold py-1.5 px-3 inline-flex items-center gap-1"
          >
            <RotateCcw size={13} />
            <span>Unterminate</span>
          </button>
          <button
            type="button"
            disabled={terminatedCustSelected.length === 0 || busyActionId === 'bulk-delete-cust'}
            onClick={() => handleDeleteCustomer(terminatedCustSelected)}
            className="rounded-full bg-[#ECECEE] border border-transparent hover:bg-[#E2E2E7] hover:border-[#DC2626] hover:text-[#DC2626] disabled:opacity-45 text-[#334155] text-xs font-semibold py-1.5 px-3 inline-flex items-center gap-1"
            title="Delete only works when customer account is terminated"
          >
            <Trash2 size={13} />
            <span>Delete</span>
          </button>
        </div>
      </div>

      <div className={`${ADMIN_CARD} overflow-hidden`}>
        {filteredCustomers.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#64748B]">
            No customers match the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[#F5F5F7]/70 border-b border-black/[0.06] text-xs font-semibold text-[#6E6E73]">
                <tr>
                  <th className="py-3 px-4 w-24">
                    <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={allChecked}
                        onChange={toggleAllCusts}
                        className="w-3.5 h-3.5 rounded accent-[#0B1221] cursor-pointer"
                      />
                      <span>ID</span>
                    </label>
                  </th>
                  <th className="py-3 px-4">Customer &amp; Status</th>
                  <th className="py-3 px-4">Bank Name</th>
                  <th className="py-3 px-4">Account / UPI ID</th>
                  <th className="py-3 px-4 text-right">Balance</th>
                  <th className="py-3 px-4 text-right">Txns</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {filteredCustomers.map((c) => {
                  const isChecked = selectedCustomerIds.includes(c.userId)
                  const isTerminated = c.userStatus === 'TERMINATED'
                  const isFrozen = c.accountStatus === 'FROZEN'
                  const displayStatus = isTerminated ? 'TERMINATED' : c.accountStatus || c.userStatus

                  return (
                    <tr
                      key={c.userId}
                      onClick={() => toggleCust(c.userId)}
                      className={`cursor-pointer transition-colors ${
                        isChecked ? 'bg-[#0071e3]/[0.06]' : 'hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <td className="py-3.5 px-4 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleCust(c.userId)}
                            className="w-3.5 h-3.5 rounded accent-[#0B1221] cursor-pointer"
                          />
                          <span className="font-medium text-[#64748B]">
                            #{String(c.userId).padStart(4, '0')}
                          </span>
                        </label>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-[#111827]">{c.displayName}</span>
                          <StatusTag status={displayStatus} />
                        </div>
                        <p className="text-[11px] text-[#64748B] mt-0.5">{c.email}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="inline-flex items-center gap-2 font-semibold text-[#334155]">
                          <BankLogoBadge bankName={c.bankName} size={20} />
                          <span>{c.bankName}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-[#111827]">{c.accountNumber || 'No Bank A/C'}</p>
                        <p className="text-[11px] text-[#64748B]">{c.upiId || 'UPI unlinked'}</p>
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-[#111827] tabular-nums">
                        {c.formattedBalance}
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold text-[#64748B] tabular-nums">
                        {c.totalTransactions}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1">
                          {!isTerminated ? (
                            <>
                              {isFrozen ? (
                                <button
                                  type="button"
                                  onClick={() => handleUnfreeze(c)}
                                  className="p-1.5 rounded-lg text-[#059669] hover:bg-[#ECFDF5]"
                                  title="Unfreeze Account"
                                >
                                  <Unlock size={14} />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setFreezeTarget(c)
                                    setFreezeReason('')
                                    setFreezeDays('')
                                  }}
                                  className="p-1.5 rounded-lg text-[#1D4ED8] hover:bg-[#EFF6FF]"
                                  title="Freeze Account"
                                >
                                  <Snowflake size={14} />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleTerminateCustomer(c)}
                                className="p-1.5 rounded-lg text-[#DC2626] hover:bg-[#FEF2F2]"
                                title="Terminate Customer"
                              >
                                <Ban size={14} />
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => handleUnterminateCustomer(c)}
                                className="p-1.5 rounded-lg text-[#059669] hover:bg-[#ECFDF5]"
                                title="Unterminate Customer"
                              >
                                <RotateCcw size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteCustomer(c)}
                                className="p-1.5 rounded-lg text-[#DC2626] hover:bg-[#FEF2F2]"
                                title="Delete Terminated Customer"
                              >
                                <Trash2 size={14} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

export function AdminFrozenView({
  frozenCustomers,
  filteredFrozen,
  selectedFrozenIds,
  setSelectedFrozenIds,
  frozenSearch,
  setFrozenSearch,
  frozenTypeFilter,
  setFrozenTypeFilter,
  frozenBankFilter,
  setFrozenBankFilter,
  uniqueBankNames,
  platformSettings,
  busyActionId,
  setActiveNav,
  handleUnfreeze,
}) {
  const autoCount = frozenCustomers.filter((c) => c.freezeType === 'AUTO_3_DAY').length
  const manualCount = frozenCustomers.filter((c) => c.freezeType === 'MANUAL').length
  const selectedFrozen = filteredFrozen.filter((c) =>
    selectedFrozenIds.includes(c.userId)
  )
  const allChecked =
    filteredFrozen.length > 0 &&
    filteredFrozen.every((c) => selectedFrozenIds.includes(c.userId))

  const toggleFrozen = (id) => {
    setSelectedFrozenIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  const toggleAllFrozen = () => {
    if (allChecked) {
      const visible = new Set(filteredFrozen.map((c) => c.userId))
      setSelectedFrozenIds((prev) => prev.filter((id) => !visible.has(id)))
    } else {
      setSelectedFrozenIds(
        Array.from(new Set([...selectedFrozenIds, ...filteredFrozen.map((c) => c.userId)]))
      )
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-[-0.02em] text-[#111827]">
            Freezed Account
          </h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            Automatic {platformSettings.autoFreezeDays}-day UPI freeze (&gt;{platformSettings.autoFreezeMaxTxns} txns/{platformSettings.autoFreezeWindowHours}h) &amp; manual compliance holds.
          </p>
        </div>

        <div className={`${ADMIN_CARD} inline-flex items-center divide-x divide-[#EAECEF] text-xs`}>
          <div className="px-3.5 py-2 flex items-center gap-1.5">
            <span className="text-[#64748B]">Frozen</span>
            <span className="font-bold text-[#111827] tabular-nums">{frozenCustomers.length}</span>
          </div>
          <div className="px-3.5 py-2 flex items-center gap-1.5">
            <span className="text-[#64748B]">Auto 3-Day</span>
            <span className="font-bold text-[#D97706] tabular-nums">{autoCount}</span>
          </div>
          <div className="px-3.5 py-2 flex items-center gap-1.5">
            <span className="text-[#64748B]">Manual</span>
            <span className="font-bold text-[#1D4ED8] tabular-nums">{manualCount}</span>
          </div>
          <div className="px-3.5 py-2 flex items-center gap-1.5">
            <span className="text-[#64748B]">Auto Rule</span>
            <span className={`font-bold ${platformSettings.autoFreezeEnabled ? 'text-[#059669]' : 'text-[#DC2626]'}`}>
              {platformSettings.autoFreezeEnabled ? 'ON' : 'OFF'}
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'ALL', label: `All (${frozenCustomers.length})` },
            { id: 'AUTO', label: `Automatic 3-Day (${autoCount})` },
            { id: 'MANUAL', label: `Manual (${manualCount})` },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFrozenTypeFilter(f.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                frozenTypeFilter === f.id
                  ? 'bg-[#1D1D1F] text-white shadow-sm'
                  : 'bg-[#ECECEE] text-[#1D1D1F]/80 hover:bg-[#E2E2E7]'
              }`}
            >
              {f.label}
            </button>
          ))}
          <select
            className="rounded-full bg-[#ECECEE] border border-transparent hover:bg-[#E2E2E7] px-3 py-1.5 text-xs font-semibold text-[#475569] focus:outline-none focus:border-[#0B1221]"
            value={frozenBankFilter}
            onChange={(e) => setFrozenBankFilter(e.target.value)}
          >
            <option value="ALL">All Banks</option>
            {uniqueBankNames.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-48">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6E6E73]" />
            <input
              type="text"
              className="w-full rounded-full bg-[#ECECEE] border border-transparent pl-8 pr-3 py-1.5 text-xs text-[#1D1D1F] placeholder-[#6E6E73] focus:bg-white focus:border-[#0071E3] focus:outline-none transition-colors"
              placeholder="Search frozen accounts..."
              value={frozenSearch}
              onChange={(e) => setFrozenSearch(e.target.value)}
            />
          </div>

          <button
            type="button"
            onClick={() => setActiveNav('settings')}
            className="rounded-full bg-[#ECECEE] border border-transparent hover:bg-[#E2E2E7] hover:border-[#0B1221] text-[#334155] text-xs font-semibold py-1.5 px-3"
          >
            Auto Rule Settings
          </button>
          <button
            type="button"
            onClick={() => setActiveNav('customers')}
            className="rounded-full bg-[#ECECEE] border border-transparent hover:bg-[#E2E2E7] hover:border-[#1D4ED8] hover:text-[#1D4ED8] text-[#334155] text-xs font-semibold py-1.5 px-3"
          >
            Manual Freeze
          </button>
          <button
            type="button"
            disabled={selectedFrozen.length === 0 || busyActionId === 'bulk-unfreeze'}
            onClick={() => handleUnfreeze(selectedFrozen)}
            className="rounded-full bg-[#ECECEE] border border-transparent hover:bg-[#E2E2E7] hover:border-[#059669] hover:text-[#059669] disabled:opacity-45 text-[#334155] text-xs font-semibold py-1.5 px-3 inline-flex items-center gap-1"
          >
            <Unlock size={13} />
            <span>Unfreeze ({selectedFrozen.length})</span>
          </button>
        </div>
      </div>

      <div className={`${ADMIN_CARD} overflow-hidden`}>
        {filteredFrozen.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#64748B]">
            No frozen accounts match the selected filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[#F5F5F7]/70 border-b border-black/[0.06] text-xs font-semibold text-[#6E6E73]">
                <tr>
                  <th className="py-3 px-4 w-24">
                    <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={allChecked}
                        onChange={toggleAllFrozen}
                        className="w-3.5 h-3.5 rounded accent-[#0B1221] cursor-pointer"
                      />
                      <span>ID</span>
                    </label>
                  </th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Bank Name</th>
                  <th className="py-3 px-4">Freeze Mode</th>
                  <th className="py-3 px-4">Reason</th>
                  <th className="py-3 px-4">Unlocks At</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {filteredFrozen.map((c) => {
                  const isChecked = selectedFrozenIds.includes(c.userId)
                  return (
                    <tr
                      key={c.userId}
                      onClick={() => toggleFrozen(c.userId)}
                      className={`cursor-pointer transition-colors ${
                        isChecked ? 'bg-[#0071e3]/[0.06]' : 'hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <td className="py-3.5 px-4 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleFrozen(c.userId)}
                            className="w-3.5 h-3.5 rounded accent-[#0B1221] cursor-pointer"
                          />
                          <span className="font-medium text-[#64748B]">
                            #{String(c.userId).padStart(4, '0')}
                          </span>
                        </label>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-[#111827]">{c.displayName}</p>
                        <p className="text-[11px] text-[#64748B]">
                          {c.email} • {c.upiId || c.accountNumber || 'Wallet'}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="inline-flex items-center gap-2 font-semibold text-[#334155]">
                          <BankLogoBadge bankName={c.bankName} size={20} />
                          <span>{c.bankName}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase px-2.5 py-0.5 rounded-full border ${
                            c.freezeType === 'AUTO_3_DAY'
                              ? 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]'
                              : 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]'
                          }`}
                        >
                          {c.freezeType === 'AUTO_3_DAY' ? 'Automatic 3-Day' : 'Manual'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-[#DC2626] max-w-[240px] truncate" title={c.freezeReason}>
                        {c.freezeReason || 'Frozen by Super Admin'}
                      </td>
                      <td className="py-3.5 px-4 text-[#64748B] whitespace-nowrap">
                        {c.frozenUntil ? formatDateTime(c.frozenUntil) : 'Manual Only'}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => handleUnfreeze(c)}
                          className="rounded-full bg-[#ECECEE] border border-transparent hover:bg-[#E2E2E7] hover:border-[#059669] hover:text-[#059669] text-[#334155] px-2.5 py-1 text-[11px] font-semibold inline-flex items-center gap-1"
                        >
                          <Unlock size={12} />
                          <span>Unfreeze</span>
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
