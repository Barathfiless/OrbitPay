import { useState } from 'react'
import {
  CheckCircle2,
  XCircle,
  Eye,
  EyeOff,
  Trash2,
  Plus,
  Save,
  Send,
  FileText,
  CreditCard,
  Search,
  MapPin,
  ShieldCheck,
  Snowflake,
  PlayCircle,
  RefreshCw,
  Wifi,
  Lock,
  BookOpen,
  Download,
  X,
  ArrowRight,
} from 'lucide-react'
import Spinner from './Spinner.jsx'
import DocumentUploadField from './DocumentUploadField.jsx'
import BankLogoBadge from './BankLogoBadge.jsx'
import { lookupIndianPincode } from '../utils/pincodeLookup.js'
import { getBankCustomerPassbook } from '../api/bank'

function StatusPill({ status }) {
  const s = String(status || '').toUpperCase()
  const styles =
    s === 'APPROVED' || s === 'PUBLISHED' || s === 'ACTIVE'
      ? 'bg-[#ECFDF5] text-[#059669] border-[#A7F3D0]'
      : s === 'REJECTED'
      ? 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]'
      : s === 'FROZEN'
      ? 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]'
      : 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]'

  return (
    <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase px-2.5 py-0.5 rounded-full border ${styles}`}>
      {s.replace(/_/g, ' ')}
    </span>
  )
}

function ProofThumbnail({ label, src }) {
  if (!src) return null
  const isPdf = String(src).startsWith('data:application/pdf')
  const isImg = String(src).startsWith('data:image/')
  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#111827]">{label}</span>
        <a
          href={src}
          target="_blank"
          rel="noreferrer"
          className="text-xs font-semibold text-[#0071E3] hover:underline"
        >
          Open
        </a>
      </div>
      {isImg ? (
        <img src={src} alt={label} className="w-full h-36 object-contain rounded-lg bg-white border border-[#E2E8F0]" />
      ) : isPdf ? (
        <iframe title={label} src={src} className="w-full h-36 rounded-lg bg-white border border-[#E2E8F0]" />
      ) : (
        <p className="text-xs text-[#64748B] truncate">{src}</p>
      )}
    </div>
  )
}

function formatCardNumber(num = '') {
  return String(num).replace(/[^0-9]/g, '').replace(/(.{4})/g, '$1 ').trim()
}

/* ─── 2. CREATION FORM (KYC TEMPLATE + PINCODE AUTO-DETECT + PDF/IMAGE PROOFS) ─── */
export function BankCreationFormView({
  fields,
  setFields,
  defaultTemplate,
  savingSchema,
  onSaveSchema,
}) {
  const [previewValues, setPreviewValues] = useState({})
  const [lookingUpPin, setLookingUpPin] = useState(false)

  const handlePreviewChange = async (fieldName, value) => {
    setPreviewValues((prev) => ({ ...prev, [fieldName]: value }))
    if (fieldName.toLowerCase().includes('pincode')) {
      const clean = String(value || '').replace(/[^0-9]/g, '').slice(0, 6)
      setPreviewValues((prev) => ({ ...prev, [fieldName]: clean }))
      if (clean.length === 6) {
        setLookingUpPin(true)
        const geo = await lookupIndianPincode(clean)
        setLookingUpPin(false)
        if (geo) {
          setPreviewValues((prev) => ({
            ...prev,
            [fieldName]: clean,
            state: geo.state || prev.state || '',
            district: geo.district || prev.district || '',
            city: geo.city || prev.city || '',
          }))
        }
      }
    }
  }

  const addField = () => {
    setFields((prev) => [
      ...prev,
      {
        name: `custom_field_${Date.now()}`,
        label: 'New Field',
        type: 'text',
        required: false,
        placeholder: '',
        options: [],
      },
    ])
  }

  const updateField = (idx, patch) => {
    setFields((prev) => prev.map((f, i) => (i === idx ? { ...f, ...patch } : f)))
  }

  const removeField = (idx) => {
    setFields((prev) => prev.filter((_, i) => i !== idx))
  }

  return (
    <div className="space-y-5">
      <div className="panel p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-[#475569]">
          <FileText size={15} className="text-[#0071E3]" />
          <span>
            Configure customer KYC fields: PAN Card, Address + Pincode (auto-detects State, District, City), Aadhaar, Mobile Number, and PDF/Image Proofs.
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFields(defaultTemplate)}
            className="btn-secondary text-xs py-2 px-3"
          >
            Load Standard KYC Template
          </button>
          <button
            type="button"
            onClick={addField}
            className="btn-secondary text-xs py-2 px-3"
          >
            <Plus size={14} /> Add Field
          </button>
          <button
            type="button"
            disabled={savingSchema}
            onClick={onSaveSchema}
            className="btn-primary text-xs py-2 px-4"
          >
            {savingSchema ? <Spinner size={14} color="white" /> : <Save size={14} />}
            <span>Publish Form</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Template Field Builder */}
        <div className="xl:col-span-7 panel p-5 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB]">
            <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
              Form Fields ({fields.length})
            </span>
          </div>
          {fields.map((field, idx) => (
            <div
              key={`${field.name}-${idx}`}
              className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center p-3 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC]"
            >
              <div className="md:col-span-3">
                <label className="text-[10px] font-bold uppercase text-[#64748B]">Field Label</label>
                <input
                  type="text"
                  className="input-field py-1.5 text-xs mt-1"
                  value={field.label}
                  onChange={(e) => updateField(idx, { label: e.target.value })}
                />
              </div>
              <div className="md:col-span-3">
                <label className="text-[10px] font-bold uppercase text-[#64748B]">Field Key</label>
                <input
                  type="text"
                  className="input-field py-1.5 text-xs font-mono mt-1"
                  value={field.name}
                  onChange={(e) =>
                    updateField(idx, { name: e.target.value.replace(/[^a-zA-Z0-9_]/g, '_') })
                  }
                />
              </div>
              <div className="md:col-span-2">
                <label className="text-[10px] font-bold uppercase text-[#64748B]">Input Type</label>
                <select
                  className="input-field py-1.5 text-xs mt-1"
                  value={field.type}
                  onChange={(e) => updateField(idx, { type: e.target.value })}
                >
                  <option value="text">Text</option>
                  <option value="tel">Mobile / Tel</option>
                  <option value="date">Date</option>
                  <option value="textarea">Address / Textarea</option>
                  <option value="select">Dropdown</option>
                  <option value="document">Proof (PDF or Image)</option>
                  <option value="photo">Photo Only</option>
                </select>
              </div>
              <div className="md:col-span-3">
                <label className="text-[10px] font-bold uppercase text-[#64748B]">
                  {field.type === 'select' ? 'Options (comma-separated)' : 'Placeholder / Helper'}
                </label>
                <input
                  type="text"
                  className="input-field py-1.5 text-xs mt-1"
                  value={
                    field.type === 'select'
                      ? (field.options || []).join(', ')
                      : field.placeholder || ''
                  }
                  onChange={(e) =>
                    field.type === 'select'
                      ? updateField(idx, {
                          options: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                        })
                      : updateField(idx, { placeholder: e.target.value })
                  }
                />
              </div>
              <div className="md:col-span-1 flex items-center justify-between md:justify-end gap-2 pt-4">
                <label className="inline-flex items-center gap-1 text-xs text-[#334155] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(field.required)}
                    onChange={(e) => updateField(idx, { required: e.target.checked })}
                    className="accent-[#0071E3]"
                  />
                  <span>Req</span>
                </label>
                <button
                  type="button"
                  onClick={() => removeField(idx)}
                  className="p-1.5 rounded-lg text-[#DC2626] hover:bg-[#FEF2F2]"
                  title="Remove field"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Right: Outputted Customer Form Preview */}
        <div className="xl:col-span-5 panel p-5 space-y-4 xl:sticky xl:top-20 border-[#CBD5E1] bg-white">
          <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
            <div>
              <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#0071E3]">
                Outputted Form Preview
              </p>
              <h3 className="text-sm font-bold text-[#111827] mt-0.5">
                Customer Account Opening Form
              </h3>
            </div>
            <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]">
              Live Preview
            </span>
          </div>

          <div className="space-y-3.5 max-h-[68vh] overflow-y-auto pr-1">
            {fields.length === 0 ? (
              <p className="text-xs text-[#64748B] text-center py-6">
                No fields configured yet. Click &ldquo;Load Standard KYC Template&rdquo; or &ldquo;Add Field&rdquo;.
              </p>
            ) : (
              fields.map((field, idx) => {
                const val = previewValues[field.name] || ''
                const isPin = field.name.toLowerCase().includes('pincode')
                return (
                  <div key={`preview-${field.name}-${idx}`} className="space-y-1">
                    <label className="block text-xs font-semibold text-[#1E293B]">
                      {field.label}
                      {field.required && <span className="text-[#DC2626] ml-0.5">*</span>}
                    </label>
                    {field.type === 'document' || field.type === 'photo' ? (
                      <DocumentUploadField
                        label={field.label}
                        value={val}
                        onChange={(dataUrl) => handlePreviewChange(field.name, dataUrl)}
                        accept={field.type === 'photo' ? 'image/*' : 'image/*,application/pdf'}
                        helperText={field.placeholder || 'Supports PDF, JPG, PNG'}
                      />
                    ) : field.type === 'select' ? (
                      <select
                        className="input-field py-2 text-xs"
                        value={val}
                        onChange={(e) => handlePreviewChange(field.name, e.target.value)}
                      >
                        <option value="">Select {field.label}</option>
                        {(field.options || []).map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : field.type === 'textarea' ? (
                      <textarea
                        rows={2}
                        className="input-field py-2 text-xs"
                        placeholder={field.placeholder || ''}
                        value={val}
                        onChange={(e) => handlePreviewChange(field.name, e.target.value)}
                      />
                    ) : (
                      <div className="relative">
                        <input
                          type={field.type === 'date' ? 'date' : field.type === 'tel' ? 'tel' : 'text'}
                          maxLength={isPin ? 6 : undefined}
                          className="input-field py-2 text-xs"
                          placeholder={field.placeholder || ''}
                          value={val}
                          onChange={(e) => handlePreviewChange(field.name, e.target.value)}
                        />
                        {isPin && lookingUpPin && (
                          <span className="absolute right-2.5 top-2">
                            <Spinner size={14} />
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )
              })
            )}
          </div>

          <div className="pt-3 border-t border-[#E5E7EB] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Typing a 6-digit Pincode auto-fills State, District &amp; City.</span>
            <button
              type="button"
              onClick={() => setPreviewValues({})}
              className="text-[#0071E3] font-semibold hover:underline"
            >
              Reset Preview
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ─── 3. REQUEST APPROVAL (VIEW KYC + PROOFS, REJECT WITH ISSUES, APPROVE -> VIRTUAL CARD) ─── */
export function BankRequestApprovalView({
  requests,
  reqFilter,
  setReqFilter,
  onApproveAndMoveToCards,
  onRejectWithIssue,
  busyId,
}) {
  const [search, setSearch] = useState('')
  const [inspectReq, setInspectReq] = useState(null)
  const [rejectModalReq, setRejectModalReq] = useState(null)
  const [issueText, setIssueText] = useState('')

  const filtered = requests.filter((r) => {
    if (reqFilter && r.status !== reqFilter) return false
    const q = search.trim().toLowerCase()
    if (!q) return true
    return (
      r.customerName?.toLowerCase().includes(q) ||
      r.customerEmail?.toLowerCase().includes(q) ||
      r.accountNumber?.toLowerCase().includes(q)
    )
  })

  const counts = {
    ALL: requests.length,
    PENDING: requests.filter((r) => r.status === 'PENDING').length,
    APPROVED: requests.filter((r) => r.status === 'APPROVED').length,
    REJECTED: requests.filter((r) => r.status === 'REJECTED').length,
  }

  return (
    <div className="space-y-4">
      <div className="panel p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: '', label: `All (${counts.ALL})` },
            { id: 'PENDING', label: `Pending (${counts.PENDING})` },
            { id: 'APPROVED', label: `Approved (${counts.APPROVED})` },
            { id: 'REJECTED', label: `Rejected (${counts.REJECTED})` },
          ].map((tab) => (
            <button
              key={tab.id || 'ALL'}
              type="button"
              onClick={() => setReqFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                reqFilter === tab.id
                  ? 'bg-[#0B1221] text-white border-[#0B1221]'
                  : 'bg-white text-[#475569] border-[#E2E8F0] hover:border-[#0B1221]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="text"
            className="input-field pl-8 py-1.5 text-xs"
            placeholder="Search customer, email, A/C..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAFC] border-b border-[#E5E7EB] text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              <tr>
                <th className="py-3 px-4">ID</th>
                <th className="py-3 px-4">Customer & Status</th>
                <th className="py-3 px-4">PAN / Aadhaar / Mobile</th>
                <th className="py-3 px-4">Location (City, State, Pin)</th>
                <th className="py-3 px-4">Submitted</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#64748B]">
                    No customer applications match your filter.
                  </td>
                </tr>
              ) : (
                filtered.map((req) => {
                  const fd = req.formData || {}
                  return (
                    <tr key={req.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3.5 px-4 font-mono text-[#64748B]">#{String(req.id).padStart(4, '0')}</td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-[#111827]">{req.customerName}</span>
                          <StatusPill status={req.status} />
                        </div>
                        <p className="text-[11px] text-[#64748B] mt-0.5">{req.customerEmail}</p>
                        {req.status === 'REJECTED' && req.rejectionReason && (
                          <p className="text-[11px] text-[#DC2626] mt-0.5">
                            Issue: {req.rejectionReason}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-[#334155]">
                        <p>PAN: <span className="font-mono font-semibold">{fd.pan_number || '—'}</span></p>
                        <p className="text-[11px] text-[#64748B]">
                          Aadhaar: {fd.aadhaar_number || fd.national_id || '—'} • {fd.mobile_number || '—'}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-[#334155]">
                        <p>{[fd.city, fd.district, fd.state].filter(Boolean).join(', ') || fd.residential_address || '—'}</p>
                        {fd.pincode && <p className="text-[11px] text-[#64748B]">PIN: {fd.pincode}</p>}
                      </td>
                      <td className="py-3.5 px-4 text-[#64748B]">
                        {new Date(req.createdAt).toLocaleDateString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setInspectReq(req)}
                            className="px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] hover:border-[#0B1221] bg-white text-[#111827] font-semibold inline-flex items-center gap-1"
                          >
                            <Eye size={12} /> View Form
                          </button>
                          {req.status === 'PENDING' && (
                            <>
                              <button
                                type="button"
                                disabled={busyId === req.id}
                                onClick={() => onApproveAndMoveToCards(req)}
                                className="px-2.5 py-1.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white font-semibold inline-flex items-center gap-1"
                              >
                                <CheckCircle2 size={12} /> Approve
                              </button>
                              <button
                                type="button"
                                disabled={busyId === req.id}
                                onClick={() => {
                                  setRejectModalReq(req)
                                  setIssueText('')
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white font-semibold inline-flex items-center gap-1"
                              >
                                <XCircle size={12} /> Reject
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inspect Submitted Form & Proofs Modal */}
      {inspectReq && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setInspectReq(null)}>
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-hidden flex flex-col shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#111827]">{inspectReq.customerName} — KYC Submission</h3>
                <p className="text-xs text-[#64748B]">{inspectReq.customerEmail}</p>
              </div>
              <button type="button" onClick={() => setInspectReq(null)} className="p-1.5 rounded-lg hover:bg-[#F1F5F9]">
                <X size={16} />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {Object.entries(inspectReq.formData || {})
                  .filter(([, v]) => typeof v === 'string' && !v.startsWith('data:'))
                  .map(([k, v]) => (
                    <div key={k} className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB]">
                      <p className="text-[10px] font-bold uppercase text-[#64748B]">{k.replace(/_/g, ' ')}</p>
                      <p className="text-[#111827] font-semibold mt-0.5 break-words">{v || '—'}</p>
                    </div>
                  ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <ProofThumbnail label="Passport Photo" src={inspectReq.formData?.passport_photo || inspectReq.formData?.customer_photo} />
                <ProofThumbnail label="PAN Card Proof" src={inspectReq.formData?.pan_proof} />
                <ProofThumbnail label="Aadhaar Proof" src={inspectReq.formData?.aadhaar_proof} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reject & Address Issues Modal */}
      {rejectModalReq && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setRejectModalReq(null)}>
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-base font-bold text-[#111827]">Reject & Address Issues</h3>
            <p className="text-xs text-[#64748B]">
              Specify the KYC or document issues for <strong>{rejectModalReq.customerName}</strong> so they can correct and resubmit.
            </p>
            <textarea
              rows={4}
              className="input-field text-xs"
              placeholder="e.g. PAN card proof is blurry, Aadhaar number mismatch, or invalid pincode..."
              value={issueText}
              onChange={(e) => setIssueText(e.target.value)}
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRejectModalReq(null)} className="btn-secondary text-xs py-2 px-4">
                Cancel
              </button>
              <button
                type="button"
                disabled={!issueText.trim()}
                onClick={async () => {
                  await onRejectWithIssue(rejectModalReq.id, issueText.trim())
                  setRejectModalReq(null)
                }}
                className="rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 text-white text-xs font-semibold py-2 px-4"
              >
                Submit Rejection Issues
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/* ─── 4. ACCOUNT CREATION (MANUAL BY BANK MANAGEMENT WITH PINCODE AUTO-DETECT) ─── */
export function BankAccountCreationView({
  form,
  setForm,
  creating,
  onSubmit,
}) {
  const [lookingUpPin, setLookingUpPin] = useState(false)

  const handlePincodeChange = async (val) => {
    const clean = val.replace(/[^0-9]/g, '').slice(0, 6)
    setForm((p) => ({ ...p, pincode: clean }))
    if (clean.length === 6) {
      setLookingUpPin(true)
      const geo = await lookupIndianPincode(clean)
      if (geo) {
        setForm((p) => ({
          ...p,
          pincode: clean,
          state: geo.state,
          district: geo.district,
          city: geo.city,
        }))
      }
      setLookingUpPin(false)
    }
  }

  return (
    <div className="panel p-6">
      <form onSubmit={onSubmit} className="space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block section-label mb-1">Full Legal Name *</label>
            <input
              type="text"
              required
              className="input-field"
              value={form.customerName}
              onChange={(e) => setForm((p) => ({ ...p, customerName: e.target.value }))}
            />
          </div>
          <div>
            <label className="block section-label mb-1">Customer Email *</label>
            <input
              type="email"
              required
              className="input-field"
              value={form.customerEmail}
              onChange={(e) => setForm((p) => ({ ...p, customerEmail: e.target.value }))}
            />
          </div>
          <div>
            <label className="block section-label mb-1">
              Mobile Number * <span className="text-[10px] font-normal text-[#64748B]">(linked to Aadhaar)</span>
            </label>
            <input
              type="tel"
              required
              placeholder="Active mobile number for e-KYC/OTPs"
              className="input-field"
              value={form.customerPhone}
              onChange={(e) => setForm((p) => ({ ...p, customerPhone: e.target.value }))}
            />
          </div>

          <div>
            <label className="block section-label mb-1">PAN Card *</label>
            <input
              type="text"
              required
              placeholder="ABCDE1234F"
              className="input-field uppercase"
              value={form.panNumber}
              onChange={(e) => setForm((p) => ({ ...p, panNumber: e.target.value.toUpperCase() }))}
            />
          </div>
          <div>
            <label className="block section-label mb-1">Aadhaar Number *</label>
            <input
              type="text"
              required
              placeholder="XXXX-XXXX-XXXX"
              className="input-field"
              value={form.aadhaarNumber}
              onChange={(e) => setForm((p) => ({ ...p, aadhaarNumber: e.target.value }))}
            />
          </div>
          <div>
            <label className="block section-label mb-1">Account Type</label>
            <select
              className="input-field"
              value={form.accountType}
              onChange={(e) => setForm((p) => ({ ...p, accountType: e.target.value }))}
            >
              <option value="Savings Account">Savings Account</option>
              <option value="Current Account">Current Account</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block section-label mb-1">Residential Address *</label>
            <input
              type="text"
              required
              placeholder="Door No, Street, Locality"
              className="input-field"
              value={form.address}
              onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
            />
          </div>
          <div>
            <label className="block section-label mb-1">
              Pincode * {lookingUpPin && <span className="text-[10px] text-[#0071E3]">(Detecting...)</span>}
            </label>
            <input
              type="text"
              required
              maxLength={6}
              placeholder="6-digit Pincode"
              className="input-field"
              value={form.pincode}
              onChange={(e) => handlePincodeChange(e.target.value)}
            />
          </div>

          <div>
            <label className="block section-label mb-1">State (Auto-detected)</label>
            <input
              type="text"
              className="input-field bg-[#F8FAFC]"
              value={form.state}
              onChange={(e) => setForm((p) => ({ ...p, state: e.target.value }))}
            />
          </div>
          <div>
            <label className="block section-label mb-1">District (Auto-detected)</label>
            <input
              type="text"
              className="input-field bg-[#F8FAFC]"
              value={form.district}
              onChange={(e) => setForm((p) => ({ ...p, district: e.target.value }))}
            />
          </div>
          <div>
            <label className="block section-label mb-1">City (Auto-detected)</label>
            <input
              type="text"
              className="input-field bg-[#F8FAFC]"
              value={form.city}
              onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
            />
          </div>

          <div>
            <label className="block section-label mb-1">Initial Deposit (₹)</label>
            <input
              type="number"
              min="0"
              className="input-field"
              value={form.initialDepositInr}
              onChange={(e) => setForm((p) => ({ ...p, initialDepositInr: e.target.value }))}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          <DocumentUploadField
            label="Passport Photo (PDF / Image)"
            value={form.passportPhoto}
            onChange={(val) => setForm((p) => ({ ...p, passportPhoto: val }))}
          />
          <DocumentUploadField
            label="PAN Card Proof (PDF / Image)"
            value={form.panProof}
            onChange={(val) => setForm((p) => ({ ...p, panProof: val }))}
          />
          <DocumentUploadField
            label="Aadhaar Proof (PDF / Image)"
            value={form.aadhaarProof}
            onChange={(val) => setForm((p) => ({ ...p, aadhaarProof: val }))}
          />
        </div>

        <div className="pt-2 flex justify-end">
          <button type="submit" disabled={creating} className="btn-primary py-2.5 px-6">
            {creating ? <Spinner size={15} color="white" /> : <Send size={15} />}
            <span>Create Customer Account</span>
          </button>
        </div>
      </form>
    </div>
  )
}

/* ─── 5. ACCOUNT DELETION (MANUAL DELETION BY BANK MANAGEMENT) ─── */
export function BankAccountDeletionView({
  requests,
  onDeleteAccount,
  deletingId,
}) {
  const [search, setSearch] = useState('')
  const [confirmTarget, setConfirmTarget] = useState(null)

  const filtered = requests.filter((r) => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    return (
      r.customerName?.toLowerCase().includes(q) ||
      r.customerEmail?.toLowerCase().includes(q) ||
      r.accountNumber?.toLowerCase().includes(q)
    )
  })

  return (
    <div className="space-y-4">
      <div className="panel p-3.5 flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs font-semibold text-[#64748B]">
          Manually delete customer bank accounts and revoke associated virtual cards.
        </span>
        <div className="relative w-full sm:w-64">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="text"
            className="input-field pl-8 py-1.5 text-xs"
            placeholder="Search account no, name, email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAFC] border-b border-[#E5E7EB] text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              <tr>
                <th className="py-3 px-4">Account No</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">PAN / Mobile</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[#64748B]">
                    No accounts found.
                  </td>
                </tr>
              ) : (
                filtered.map((req) => (
                  <tr key={req.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3.5 px-4 font-mono font-bold text-[#111827]">
                      {req.accountNumber || `#${req.id}`}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-[#111827]">{req.customerName}</p>
                      <p className="text-[11px] text-[#64748B]">{req.customerEmail}</p>
                    </td>
                    <td className="py-3.5 px-4 text-[#334155]">
                      {req.formData?.pan_number || '—'} • {req.formData?.mobile_number || '—'}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusPill status={req.status} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        disabled={deletingId === req.id}
                        onClick={() => setConfirmTarget(req)}
                        className="px-3 py-1.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white font-semibold inline-flex items-center gap-1"
                      >
                        <Trash2 size={12} /> Delete Account
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {confirmTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setConfirmTarget(null)}>
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-base font-bold text-[#111827]">Delete Customer Account</h3>
            <p className="text-xs text-[#64748B] leading-relaxed">
              Permanently delete bank account <strong>{confirmTarget.accountNumber || `#${confirmTarget.id}`}</strong> for{' '}
              <strong>{confirmTarget.customerName}</strong> and remove any issued virtual ATM card?
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmTarget(null)} className="btn-secondary text-xs py-2 px-4">
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onDeleteAccount(confirmTarget.id)
                  setConfirmTarget(null)
                }}
                className="rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold py-2 px-4"
              >
                Delete Account
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/* ─── 6. CUSTOMERS ACCOUNT DETAILS (ALL CREATED ACCOUNTS) ─── */
export function BankCustomersAccountDetailsView({ requests, virtualCards }) {
  const [search, setSearch] = useState('')
  const [inspectReq, setInspectReq] = useState(null)

  const approved = requests.filter((r) => r.status === 'APPROVED')
  const cardByReqId = new Map(virtualCards.map((vc) => [vc.bankAccountRequestId, vc]))

  const filtered = approved.filter((r) => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    return (
      r.customerName?.toLowerCase().includes(q) ||
      r.customerEmail?.toLowerCase().includes(q) ||
      r.accountNumber?.toLowerCase().includes(q) ||
      r.formData?.pan_number?.toLowerCase().includes(q)
    )
  })

  return (
    <div className="space-y-4">
      <div className="panel p-3.5 flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs font-bold text-[#111827]">
          Created Accounts ({approved.length})
        </span>
        <div className="relative w-full sm:w-72">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="text"
            className="input-field pl-8 py-1.5 text-xs"
            placeholder="Search account no, name, PAN..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAFC] border-b border-[#E5E7EB] text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              <tr>
                <th className="py-3 px-4">Account No</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">PAN / Aadhaar / Mobile</th>
                <th className="py-3 px-4">Address & Pincode</th>
                <th className="py-3 px-4">Virtual Card</th>
                <th className="py-3 px-4 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#64748B]">
                    No created customer accounts yet.
                  </td>
                </tr>
              ) : (
                filtered.map((req) => {
                  const fd = req.formData || {}
                  const vc = cardByReqId.get(req.id)
                  return (
                    <tr key={req.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3.5 px-4 font-mono font-bold text-[#111827]">{req.accountNumber}</td>
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-[#111827]">{req.customerName}</p>
                        <p className="text-[11px] text-[#64748B]">{req.customerEmail}</p>
                      </td>
                      <td className="py-3.5 px-4 text-[#334155]">
                        <p>PAN: <span className="font-mono font-semibold">{fd.pan_number || '—'}</span></p>
                        <p className="text-[11px] text-[#64748B]">
                          {fd.aadhaar_number || fd.national_id || '—'} • {fd.mobile_number || '—'}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-[#334155]">
                        <p>{[fd.city, fd.state].filter(Boolean).join(', ') || fd.residential_address || '—'}</p>
                        {fd.pincode && <p className="text-[11px] text-[#64748B]">PIN: {fd.pincode}</p>}
                      </td>
                      <td className="py-3.5 px-4">
                        {vc ? (
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#059669] bg-[#ECFDF5] border border-[#A7F3D0] px-2.5 py-0.5 rounded-full">
                            <CreditCard size={11} /> •••• {vc.cardNumber.slice(-4)}
                          </span>
                        ) : (
                          <span className="text-[11px] text-[#B45309]">Pending Card</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setInspectReq(req)}
                          className="px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] hover:border-[#0B1221] bg-white font-semibold inline-flex items-center gap-1"
                        >
                          <Eye size={12} /> View
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {inspectReq && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setInspectReq(null)}>
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-hidden flex flex-col shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#111827]">
                  {inspectReq.customerName} ({inspectReq.accountNumber})
                </h3>
                <p className="text-xs text-[#64748B]">{inspectReq.customerEmail}</p>
              </div>
              <button type="button" onClick={() => setInspectReq(null)} className="p-1.5 rounded-lg hover:bg-[#F1F5F9]">
                <X size={16} />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {Object.entries(inspectReq.formData || {})
                  .filter(([, v]) => typeof v === 'string' && !v.startsWith('data:'))
                  .map(([k, v]) => (
                    <div key={k} className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB]">
                      <p className="text-[10px] font-bold uppercase text-[#64748B]">{k.replace(/_/g, ' ')}</p>
                      <p className="text-[#111827] font-semibold mt-0.5 break-words">{v || '—'}</p>
                    </div>
                  ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <ProofThumbnail label="Passport Photo" src={inspectReq.formData?.passport_photo || inspectReq.formData?.customer_photo} />
                <ProofThumbnail label="PAN Card Proof" src={inspectReq.formData?.pan_proof} />
                <ProofThumbnail label="Aadhaar Proof" src={inspectReq.formData?.aadhaar_proof} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function maskCardNumber(num) {
  const digits = String(num || '').replace(/\s+/g, '')
  const last4 = digits.slice(-4) || '0000'
  return `••••   ••••   ••••   ${last4}`
}

function getNetworkLabel(network) {
  const n = String(network || 'RUPAY').toUpperCase()
  if (n === 'VISA') return 'Visa'
  if (n === 'MASTERCARD') return 'Mastercard'
  return 'RuPay'
}

/* ─── 7. VIRTUAL CARD / PUBLISH (UNIQUE ATM CARD PER APPROVED ACCOUNT) ─── */
export function BankVirtualCardPublishView({
  bank,
  requests,
  virtualCards,
  onPublishCard,
  onPublishAllCards,
  onToggleCardStatus,
  onRotateCard,
  busyCardReqId,
  publishingAllCards,
  rotatingCardId,
}) {
  const [selectedNetwork, setSelectedNetwork] = useState('RUPAY')
  const [selectedReqId, setSelectedReqId] = useState(null)
  const [revealedIds, setRevealedIds] = useState({})

  const approvedAccounts = requests.filter((r) => r.status === 'APPROVED')
  const cardByReqId = new Map(virtualCards.map((vc) => [vc.bankAccountRequestId, vc]))
  const pendingAccounts = approvedAccounts.filter((r) => !cardByReqId.has(r.id))

  const selectedReq =
    approvedAccounts.find((r) => r.id === selectedReqId) ||
    pendingAccounts[0] ||
    approvedAccounts[0] ||
    null

  const activeCard = selectedReq ? cardByReqId.get(selectedReq.id) || null : null
  const showSecrets = activeCard ? Boolean(revealedIds[activeCard.id]) : false
  const isFrozen = activeCard ? activeCard.status === 'FROZEN' : false
  const isRotating = activeCard ? rotatingCardId === activeCard.id : false
  const displayNetwork = activeCard ? activeCard.network : selectedNetwork
  const netDisplay = getNetworkLabel(displayNetwork)

  const networkLabel =
    selectedNetwork === 'RUPAY'
      ? 'RuPay'
      : selectedNetwork === 'VISA'
      ? 'Visa'
      : 'Mastercard'

  const renderCardPill = (status) => {
    const normalized = String(status || 'READY').toUpperCase()
    if (normalized === 'ACTIVE' || normalized === 'PUBLISHED') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#34C759]/12 text-[#1D7F3C]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#34C759]" />
          Active
        </span>
      )
    }
    if (normalized === 'FROZEN') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#0071E3]/12 text-[#0071E3]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#0071E3]" />
          Frozen
        </span>
      )
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#FF9500]/14 text-[#B25000]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#FF9500]" />
        Ready
      </span>
    )
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left Half: 3D Virtual Card + Selected Customer Box Below (Same Width as Card, Centered) */}
      <div className="xl:col-span-5 bg-white rounded-[28px] p-6 shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.04] space-y-5">
        <div className="flex flex-col items-center text-center space-y-3">
          <div className="inline-flex items-center gap-2">
            <CreditCard size={17} className="text-[#0071E3]" />
            <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-[#1D1D1F]">
              Approved Accounts Ready for Virtual ATM Card ({pendingAccounts.length})
            </h2>
          </div>
          <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#ECECEE]">
            {[
              { id: 'RUPAY', label: 'RuPay' },
              { id: 'VISA', label: 'Visa' },
              { id: 'MASTERCARD', label: 'Mastercard' },
            ].map((net) => (
              <button
                key={net.id}
                type="button"
                onClick={() => setSelectedNetwork(net.id)}
                className={`px-3.5 py-1.5 rounded-full text-[12px] font-medium transition-all ${
                  selectedNetwork === net.id
                    ? 'bg-white text-[#1D1D1F] shadow-sm'
                    : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                }`}
              >
                {net.label}
              </button>
            ))}
          </div>
        </div>

        {!selectedReq ? (
          <div className="p-8 rounded-2xl bg-[#F5F5F7] text-center text-[13px] text-[#6E6E73]">
            No approved customer accounts found yet. Approve a customer request first to issue a Virtual ATM Card.
          </div>
        ) : (
          <div className="space-y-4">
            {/* 3D Virtual ATM Card (ISO ID-1 Rectangle, Centered) */}
            <div className="mx-auto w-full max-w-[390px] space-y-3.5">
              <div className="flex items-center justify-between px-1">
                <span className="text-[12px] font-medium text-[#6E6E73]">
                  3D Virtual ATM Card
                </span>
                <span
                  className={`text-[12px] font-medium ${
                    !activeCard
                      ? 'text-[#B25000]'
                      : isFrozen
                      ? 'text-[#0071E3]'
                      : 'text-[#1D7F3C]'
                  }`}
                >
                  {!activeCard
                    ? 'Ready to publish'
                    : isFrozen
                    ? 'Frozen token'
                    : 'Active token'}
                </span>
              </div>

              <div
                className={`relative overflow-hidden rounded-2xl p-5 text-white shadow-xl flex flex-col justify-between w-full aspect-[1.586/1] transition-all ${
                  isFrozen
                    ? 'bg-gradient-to-br from-[#334155] via-[#1E293B] to-[#0F172A]'
                    : 'bg-gradient-to-br from-[#0A1128] via-[#101D42] to-[#13295E]'
                }`}
              >
                <div className="pointer-events-none absolute -top-16 -right-16 w-48 h-48 rounded-full bg-white/[0.06] blur-xl" />

                {/* Bank Name + Network Badge */}
                <div className="flex items-start justify-between relative z-10">
                  <div>
                    <p className="text-[11px] font-mono tracking-[0.2em] text-white/75 uppercase truncate max-w-[240px]">
                      {bank?.bankName || activeCard?.bankName || 'BANK INSTITUTION'}
                    </p>
                    <p className="text-sm font-bold text-white mt-0.5">
                      {netDisplay} Platinum
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-md border border-white/25 bg-white/10 text-xs font-bold tracking-wide">
                    {netDisplay}
                  </span>
                </div>

                {/* EMV Chip + Contactless Wave */}
                <div className="flex items-center gap-3 relative z-10 my-2">
                  <div className="w-11 h-8 rounded-md bg-gradient-to-br from-[#FDE68A] via-[#F59E0B] to-[#B45309] border border-[#FEF3C7]/60 shadow-inner flex items-center justify-center">
                    <div className="w-7 h-5 rounded-sm border border-[#78350F]/35 grid grid-cols-2 gap-px opacity-60" />
                  </div>
                  <Wifi size={18} className="rotate-90 text-white/75" />
                </div>

                {/* Card Number (DB-Unique on Publish) */}
                <p className="font-mono text-lg sm:text-xl font-semibold tracking-[0.18em] relative z-10">
                  {activeCard
                    ? showSecrets
                      ? formatCardNumber(activeCard.cardNumber)
                      : maskCardNumber(activeCard.cardNumber)
                    : '••••   ••••   ••••   AUTO'}
                </p>

                {/* Footer: Cardholder, EXP, CVV */}
                <div className="flex items-end justify-between pt-3 border-t border-white/15 relative z-10">
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-widest text-white/55">
                      CARDHOLDER
                    </p>
                    <p className="text-xs sm:text-sm font-bold tracking-wide uppercase truncate max-w-[210px] mt-0.5">
                      {activeCard?.cardHolderName || selectedReq.customerName}
                    </p>
                  </div>
                  <div className="flex items-end gap-6">
                    <div>
                      <p className="text-[10px] font-mono uppercase tracking-widest text-white/55">
                        EXP
                      </p>
                      <p className="font-mono text-xs sm:text-sm font-semibold mt-0.5">
                        {activeCard
                          ? `${activeCard.expiryMonth}/${activeCard.expiryYear.slice(-2)}`
                          : '12/31'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-mono uppercase tracking-widest text-white/55">
                        CVV
                      </p>
                      <p className="font-mono text-xs sm:text-sm font-semibold mt-0.5">
                        {activeCard && showSecrets ? activeCard.cvv : '•••'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Buttons Below Card (Centered) */}
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                {activeCard ? (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setRevealedIds((p) => ({
                          ...p,
                          [activeCard.id]: !p[activeCard.id],
                        }))
                      }
                      className="px-4 py-2 rounded-full bg-[#ECECEE] hover:bg-[#E2E2E6] text-[12px] font-medium text-[#1D1D1F] inline-flex items-center gap-1.5 transition-colors"
                    >
                      {showSecrets ? (
                        <EyeOff size={14} className="text-[#0071E3]" />
                      ) : (
                        <Eye size={14} className="text-[#0071E3]" />
                      )}
                      <span>{showSecrets ? 'Hide PAN & CVV' : 'Reveal PAN & CVV'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleCardStatus(activeCard.id, !isFrozen)}
                      className={`px-4 py-2 rounded-full text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors ${
                        isFrozen
                          ? 'bg-[#34C759]/12 text-[#1D7F3C] hover:bg-[#34C759]/20'
                          : 'bg-[#FF3B30]/10 text-[#D70015] hover:bg-[#FF3B30]/18'
                      }`}
                    >
                      {isFrozen ? <PlayCircle size={14} /> : <Lock size={14} />}
                      <span>{isFrozen ? 'Activate Card' : 'Freeze Card'}</span>
                    </button>

                    {onRotateCard && (
                      <button
                        type="button"
                        disabled={isRotating}
                        onClick={() => onRotateCard(activeCard.id)}
                        className="px-4 py-2 rounded-full bg-[#ECECEE] hover:bg-[#E2E2E6] text-[12px] font-medium text-[#1D1D1F] inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
                      >
                        <RefreshCw size={13} className={isRotating ? 'animate-spin' : ''} />
                        <span>{isRotating ? 'Rotating...' : 'Rotate Token'}</span>
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={busyCardReqId === selectedReq.id || publishingAllCards}
                    onClick={() => onPublishCard(selectedReq.id, selectedNetwork)}
                    className="px-5 py-2.5 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-[13px] font-medium inline-flex items-center gap-1.5 transition-all shadow-sm disabled:opacity-60"
                  >
                    {busyCardReqId === selectedReq.id ? (
                      <Spinner size={13} color="white" />
                    ) : (
                      <>
                        <span>Publish {networkLabel} Card</span>
                        <ArrowRight size={13} />
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

            {/* Below Card (Same Width, Centered): Selected Customer Account Details & DB Uniqueness Guarantee */}
            <div className="mx-auto w-full max-w-[390px] p-4 rounded-2xl bg-[#F5F5F7] space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-medium text-[#6E6E73]">
                  Selected Customer
                </span>
                {renderCardPill(activeCard ? activeCard.status : 'READY')}
              </div>

              <div>
                <p className="text-[16px] font-semibold tracking-[-0.015em] text-[#1D1D1F]">
                  {selectedReq.customerName}
                </p>
                <p className="text-[12px] text-[#6E6E73] mt-0.5">{selectedReq.customerEmail}</p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-black/[0.06] text-[12px]">
                <div>
                  <p className="text-[11px] font-medium text-[#6E6E73]">Account Number</p>
                  <p className="font-semibold text-[#1D1D1F] tabular-nums mt-0.5">
                    {selectedReq.accountNumber}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[#6E6E73]">Network</p>
                  <p className="font-semibold text-[#1D1D1F] mt-0.5">
                    {displayNetwork === 'RUPAY'
                      ? 'RuPay'
                      : displayNetwork === 'VISA'
                      ? 'Visa'
                      : displayNetwork === 'MASTERCARD'
                      ? 'Mastercard'
                      : displayNetwork}
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#34C759]/10 flex items-start gap-2 text-[12px] text-[#1D7F3C]">
                <ShieldCheck size={15} className="text-[#1D7F3C] flex-shrink-0 mt-0.5" />
                <span>
                  {activeCard
                    ? `Card #${activeCard.cardNumber.slice(-4)} verified unique in database.`
                    : 'Card number is auto-generated and verified against the database to guarantee uniqueness on publish.'}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Right Half: Customers Ready to Publish & Issued List + Publish All */}
      <div className="xl:col-span-7 bg-white rounded-[28px] shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.04] overflow-hidden">
        <div className="px-6 py-4 border-b border-black/[0.05] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <ShieldCheck size={17} className="text-[#1D7F3C]" />
            <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-[#1D1D1F]">
              Customers Virtual Card Queue ({approvedAccounts.length})
            </h2>
            <span className="text-[12px] text-[#6E6E73]">
              — Click a customer to preview their Virtual Card
            </span>
          </div>

          {pendingAccounts.length > 0 && onPublishAllCards && (
            <button
              type="button"
              disabled={publishingAllCards}
              onClick={() =>
                onPublishAllCards(
                  pendingAccounts.map((r) => r.id),
                  selectedNetwork
                )
              }
              className="px-4 py-2 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-[12px] font-medium inline-flex items-center gap-1.5 transition-all shadow-sm disabled:opacity-60"
            >
              {publishingAllCards ? (
                <Spinner size={13} color="white" />
              ) : (
                <>
                  <span>Publish All ({pendingAccounts.length})</span>
                  <ArrowRight size={13} />
                </>
              )}
            </button>
          )}
        </div>

        {approvedAccounts.length === 0 ? (
          <div className="p-10 text-center text-[13px] text-[#6E6E73]">
            No approved customers available yet.
          </div>
        ) : (
          <div className="divide-y divide-black/[0.05]">
            {approvedAccounts.map((req) => {
              const card = cardByReqId.get(req.id)
              const isSelected = selectedReq?.id === req.id
              return (
                <div
                  key={req.id}
                  onClick={() => setSelectedReqId(req.id)}
                  className={`px-6 py-4 flex flex-wrap items-center justify-between gap-4 cursor-pointer transition-colors ${
                    isSelected ? 'bg-[#0071E3]/[0.04]' : 'hover:bg-[#F5F5F7]/70'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2.5">
                      <p className="text-[14px] font-semibold text-[#1D1D1F] truncate">
                        {req.customerName}
                      </p>
                      {renderCardPill(card ? card.status : 'READY')}
                    </div>
                    <p className="text-[12px] text-[#6E6E73] tabular-nums mt-0.5">
                      A/C: {req.accountNumber} • {req.customerEmail}
                    </p>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className="text-[11px] font-medium text-[#6E6E73]">
                        Card Number
                      </p>
                      <p className="text-[13px] font-medium text-[#1D1D1F] tabular-nums mt-0.5">
                        {card ? maskCardNumber(card.cardNumber) : 'Auto-assigned (DB Unique)'}
                      </p>
                    </div>

                    {card ? (
                      <span
                        className={`px-3.5 py-1.5 rounded-full text-[12px] font-medium transition-colors ${
                          isSelected
                            ? 'bg-[#0071E3] text-white'
                            : 'bg-[#ECECEE] text-[#1D1D1F]'
                        }`}
                      >
                        {isSelected ? 'Viewing Card' : 'View Card'}
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={busyCardReqId === req.id || publishingAllCards}
                        onClick={(e) => {
                          e.stopPropagation()
                          setSelectedReqId(req.id)
                          onPublishCard(req.id, selectedNetwork)
                        }}
                        className="px-4 py-1.5 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-[12px] font-medium inline-flex items-center gap-1.5 transition-all shadow-sm disabled:opacity-60"
                      >
                        {busyCardReqId === req.id ? (
                          <Spinner size={12} color="white" />
                        ) : (
                          <span>Publish</span>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

/* ─── 8. PASSBOOK LEDGER (LOOKUP BY ACCOUNT NUMBER + PHONE NUMBER) ─── */
export function BankPassbookLedgerView({ bank }) {
  const [accountNumber, setAccountNumber] = useState('')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [passbook, setPassbook] = useState(null)

  const handleLookup = async (e) => {
    e.preventDefault()
    const acct = accountNumber.trim()
    const phone = phoneNumber.trim()
    if (!acct || !phone) {
      setError('Enter both Customer Account Number and Phone Number.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const data = await getBankCustomerPassbook(acct, phone)
      setPassbook(data)
    } catch (err) {
      setPassbook(null)
      setError(
        err.response?.data?.message ||
          'No matching customer account found for this Account Number and Phone Number.'
      )
    } finally {
      setLoading(false)
    }
  }

  const exportCsv = () => {
    if (!passbook?.entries?.length) return
    const headers = ['Date & Time', 'Particulars', 'Ref / UTR', 'Debit (INR)', 'Credit (INR)', 'Balance (INR)']
    const rows = passbook.entries.map((row) => [
      row.createdAt ? new Date(row.createdAt).toLocaleString('en-IN') : '',
      `"${String(row.particulars || '').replace(/"/g, '""')}"`,
      row.reference || '',
      row.debitInr || '',
      row.creditInr || '',
      row.balanceInr || '',
    ])
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `passbook-${passbook.accountNumber}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-5">
      {/* Search Form */}
      <form onSubmit={handleLookup} className="panel p-5 space-y-4">
        <div className="flex items-center gap-2">
          <BookOpen size={17} className="text-[#0071E3]" />
          <h2 className="text-sm font-bold text-[#111827]">
            Customer Passbook Ledger Lookup
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-5">
            <label className="block section-label mb-1.5">Customer Account Number</label>
            <input
              type="text"
              className="input-field font-mono text-sm"
              placeholder="e.g. GP01000001"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
            />
          </div>
          <div className="md:col-span-5">
            <label className="block section-label mb-1.5">Registered Phone Number</label>
            <input
              type="tel"
              className="input-field font-mono text-sm"
              placeholder="Enter registered mobile number"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
            />
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full py-2.5 text-xs justify-center"
            >
              {loading ? <Spinner size={14} color="white" /> : <Search size={14} />}
              <span>{loading ? 'Loading...' : 'View Passbook'}</span>
            </button>
          </div>
        </div>
        {error && (
          <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#DC2626] font-medium">
            {error}
          </div>
        )}
      </form>

      {/* Passbook Details + Ledger Table */}
      {passbook && (
        <div className="space-y-4">
          {/* Bank Passbook Header Card */}
          <div className="panel p-5 bg-gradient-to-r from-[#0B1221] via-[#132242] to-[#1E3A8A] text-white">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <BankLogoBadge bankName={passbook.bankName || bank?.bankName} size={40} />
                <div>
                  <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/65">
                    {passbook.bankName || bank?.bankName} • OFFICIAL PASSBOOK
                  </p>
                  <h3 className="text-lg font-bold tracking-tight mt-0.5">
                    {passbook.customerName}
                  </h3>
                  <p className="text-xs text-white/75 font-mono mt-0.5">
                    A/C: {passbook.accountNumber} • Ph: {passbook.phoneNumber} • {passbook.accountType}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="text-right">
                  <p className="text-[10px] font-mono uppercase tracking-widest text-white/65">
                    Available Balance
                  </p>
                  <p className="text-2xl font-mono font-bold text-[#34D399]">
                    {passbook.balanceFormatted}
                  </p>
                </div>
                {passbook.entries?.length > 0 && (
                  <button
                    type="button"
                    onClick={exportCsv}
                    className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Download size={13} />
                    <span>CSV</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Ledger Table */}
          <div className="panel overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E5E7EB] flex items-center justify-between bg-[#F8FAFC]">
              <span className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                Statement &amp; Payment History ({passbook.entries?.length || 0} entries)
              </span>
              <span className="text-[11px] text-[#64748B] font-mono">
                {passbook.customerEmail}
              </span>
            </div>

            {!passbook.entries || passbook.entries.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#64748B]">
                No ledger transactions recorded for this customer account yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E5E7EB] bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                      <th className="py-3 px-4">Date &amp; Time</th>
                      <th className="py-3 px-4">Particulars / Narration</th>
                      <th className="py-3 px-4">Ref / UTR</th>
                      <th className="py-3 px-4 text-right">Debit (DR)</th>
                      <th className="py-3 px-4 text-right">Credit (CR)</th>
                      <th className="py-3 px-4 text-right">Balance (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {passbook.entries.map((row) => (
                      <tr key={row.id} className="hover:bg-[#F8FAFC] transition-colors">
                        <td className="py-3 px-4 font-mono text-[#475569] whitespace-nowrap">
                          {row.createdAt
                            ? new Date(row.createdAt).toLocaleString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : '—'}
                        </td>
                        <td className="py-3 px-4 font-medium text-[#111827] max-w-xs">
                          {row.particulars || row.entryType}
                        </td>
                        <td className="py-3 px-4 font-mono text-[#64748B] whitespace-nowrap">
                          {row.reference}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold text-[#DC2626] whitespace-nowrap">
                          {row.debitInr ? `-₹${row.debitInr}` : '—'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold text-[#059669] whitespace-nowrap">
                          {row.creditInr ? `+₹${row.creditInr}` : '—'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-[#111827] whitespace-nowrap">
                          ₹{row.balanceInr}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
