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
  GripVertical,
  ArrowUp,
  ArrowDown,
  Copy,
  SlidersHorizontal,
} from 'lucide-react'
import Spinner from './Spinner.jsx'
import DocumentUploadField from './DocumentUploadField.jsx'
import BankLogoBadge from './BankLogoBadge.jsx'
import { lookupIndianPincode } from '../utils/pincodeLookup.js'
import { exportLedgerPdf } from '../utils/ledgerPdf.js'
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
  const [previewOpen, setPreviewOpen] = useState(false)
  if (!src) return null
  const isPdf = String(src).startsWith('data:application/pdf')
  const isImg = String(src).startsWith('data:image/')
  const ext = isPdf ? 'pdf' : 'png'

  return (
    <>
      <div className="rounded-[20px] border border-black/[0.05] bg-white p-3.5 space-y-2.5 shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#1D1D1F]">{label}</span>
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="rounded-full bg-[#0071E3]/10 hover:bg-[#0071E3]/15 text-[#0071E3] text-[11px] font-semibold px-2.5 py-0.5 transition-colors"
          >
            Open
          </button>
        </div>
        {isImg ? (
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="w-full block text-left group"
          >
            <img
              src={src}
              alt={label}
              className="w-full h-36 object-contain rounded-xl bg-[#F5F5F7] border border-black/[0.04] group-hover:opacity-90 transition-opacity"
            />
          </button>
        ) : isPdf ? (
          <div
            onClick={() => setPreviewOpen(true)}
            className="relative cursor-pointer group"
          >
            <iframe
              title={label}
              src={src}
              className="w-full h-36 rounded-xl bg-[#F5F5F7] border border-black/[0.04] pointer-events-none"
            />
          </div>
        ) : (
          <p className="text-xs text-[#6E6E73] truncate">{src}</p>
        )}
      </div>

      {previewOpen && (
        <div
          className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setPreviewOpen(false)}
        >
          <div
            className="bg-[#F5F5F7] rounded-[28px] max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col border border-black/[0.1] shadow-[0_28px_72px_rgba(0,0,0,0.3)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-white/85 backdrop-blur-xl border-b border-black/[0.06] flex items-center justify-between gap-4">
              <h4 className="text-sm font-bold text-[#1D1D1F]">{label}</h4>
              <div className="flex items-center gap-2">
                <a
                  href={src}
                  download={`${label.toLowerCase().replace(/\s+/g, '_')}.${ext}`}
                  className="rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-semibold px-3.5 py-1.5 transition-colors"
                >
                  Download
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  aria-label="Close preview"
                  className="w-8 h-8 rounded-full bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F] flex items-center justify-center transition-colors"
                >
                  <X size={15} />
                </button>
              </div>
            </div>
            <div className="p-5 overflow-auto no-scrollbar flex-1 flex items-center justify-center bg-[#F5F5F7]">
              {isImg ? (
                <img
                  src={src}
                  alt={label}
                  className="max-h-[75vh] max-w-full object-contain rounded-2xl bg-white shadow-sm"
                />
              ) : isPdf ? (
                <iframe
                  title={label}
                  src={src}
                  className="w-full h-[75vh] rounded-2xl bg-white border border-black/[0.06]"
                />
              ) : (
                <p className="text-sm text-[#1D1D1F] break-all">{src}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}

function formatCardNumber(num = '') {
  return String(num).replace(/[^0-9]/g, '').replace(/(.{4})/g, '$1 ').trim()
}

/* ─── 2. CREATION FORM (CUSTOM DRAG-AND-DROP BUILDER + PATTERNS + LIVE PREVIEW) ─── */
const PATTERN_PRESETS = [
  { id: 'none', label: 'No pattern', regex: '', hint: '' },
  {
    id: 'pan',
    label: 'PAN Card',
    regex: '^[A-Z]{5}[0-9]{4}[A-Z]$',
    hint: 'Must be 10 characters: 5 letters, 4 digits, 1 letter (e.g. ABCDE1234F)',
  },
  {
    id: 'aadhaar',
    label: 'Aadhaar (12 digits)',
    regex: '^(\\d{4}-\\d{4}-\\d{4}|\\d{12})$',
    hint: 'Must be 12 digits (XXXX-XXXX-XXXX)',
  },
  {
    id: 'mobile',
    label: 'Indian Mobile (10 digits)',
    regex: '^[6-9][0-9]{9}$',
    hint: 'Must be 10 digits starting with 6, 7, 8, or 9',
  },
  {
    id: 'pincode',
    label: 'Pincode (6 digits)',
    regex: '^[0-9]{6}$',
    hint: 'Must be a 6-digit pincode',
  },
  {
    id: 'email',
    label: 'Email Address',
    regex: '^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$',
    hint: 'Enter a valid email address',
  },
  {
    id: 'numeric',
    label: 'Numbers Only',
    regex: '^[0-9]+$',
    hint: 'Only numeric digits are allowed',
  },
  {
    id: 'alpha',
    label: 'Letters & Spaces Only',
    regex: '^[A-Za-z ]+$',
    hint: 'Only letters and spaces are allowed',
  },
]

function testCustomPattern(pattern, value) {
  if (!pattern || !value) return true
  try {
    return new RegExp(pattern).test(String(value))
  } catch {
    return true
  }
}

export function BankCreationFormView({
  fields,
  setFields,
  defaultTemplate,
  savingSchema,
  onSaveSchema,
}) {
  const [previewValues, setPreviewValues] = useState({})
  const [lookingUpPin, setLookingUpPin] = useState(false)
  const [dragIndex, setDragIndex] = useState(null)
  const [dragOverIndex, setDragOverIndex] = useState(null)
  const [expandedIdx, setExpandedIdx] = useState(null)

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
            taluk: geo.taluk || prev.taluk || '',
          }))
        }
      }
    }
  }

  const addField = (type = 'text') => {
    const newIndex = fields.length
    setFields((prev) => [
      ...prev,
      {
        name: `${type === 'section' ? 'section' : 'custom_field'}_${Date.now()}`,
        label: type === 'section' ? 'Section Heading' : 'New Field',
        type,
        required: false,
        placeholder: '',
        options: type === 'select' || type === 'radio' ? ['Option 1', 'Option 2'] : [],
        width: 'full',
        pattern: '',
        patternMessage: '',
      },
    ])
    setExpandedIdx(newIndex)
  }

  const updateField = (idx, patch) => {
    setFields((prev) => prev.map((f, i) => (i === idx ? { ...f, ...patch } : f)))
  }

  const duplicateField = (idx) => {
    const source = fields[idx]
    if (!source) return
    const copy = {
      ...source,
      name: `${source.name}_copy_${Date.now().toString().slice(-4)}`,
      label: `${source.label} (Copy)`,
      options: source.options ? [...source.options] : [],
    }
    setFields((prev) => {
      const next = [...prev]
      next.splice(idx + 1, 0, copy)
      return next
    })
  }

  const moveField = (idx, delta) => {
    const target = idx + delta
    if (target < 0 || target >= fields.length) return
    setFields((prev) => {
      const next = [...prev]
      const [moved] = next.splice(idx, 1)
      next.splice(target, 0, moved)
      return next
    })
    if (expandedIdx === idx) setExpandedIdx(target)
    else if (expandedIdx === target) setExpandedIdx(idx)
  }

  const handleDropOn = (targetIdx) => {
    if (dragIndex === null || dragIndex === targetIdx) {
      setDragIndex(null)
      setDragOverIndex(null)
      return
    }
    setFields((prev) => {
      const next = [...prev]
      const [moved] = next.splice(dragIndex, 1)
      next.splice(targetIdx, 0, moved)
      return next
    })
    setDragIndex(null)
    setDragOverIndex(null)
    setExpandedIdx(null)
  }

  const removeField = (idx) => {
    setFields((prev) => prev.filter((_, i) => i !== idx))
    if (expandedIdx === idx) setExpandedIdx(null)
  }

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <div className="bg-white rounded-[24px] p-4 shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.04] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-[13px] text-[#6E6E73]">
          <FileText size={16} className="text-[#0071E3] flex-shrink-0" />
          <span>
            Drag and drop fields to reorder, customize any field type, layout width, or validation pattern, and preview live.
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFields(defaultTemplate)}
            className="px-4 py-2 rounded-full bg-[#ECECEE] hover:bg-[#E2E2E6] text-[#1D1D1F] text-[12px] font-medium transition-colors"
          >
            Load Standard KYC Template
          </button>
          <button
            type="button"
            onClick={() => addField('section')}
            className="px-4 py-2 rounded-full bg-[#ECECEE] hover:bg-[#E2E2E6] text-[#1D1D1F] text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors"
          >
            <Plus size={14} /> Add Section
          </button>
          <button
            type="button"
            onClick={() => addField('text')}
            className="px-4 py-2 rounded-full bg-[#ECECEE] hover:bg-[#E2E2E6] text-[#1D1D1F] text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors"
          >
            <Plus size={14} /> Add Field
          </button>
          <button
            type="button"
            disabled={savingSchema}
            onClick={onSaveSchema}
            className="px-5 py-2 rounded-full bg-[#0071E3] hover:bg-[#0077ED] disabled:opacity-60 text-white text-[12px] font-medium inline-flex items-center gap-1.5 shadow-sm transition-colors"
          >
            {savingSchema ? <Spinner size={14} color="white" /> : <Save size={14} />}
            <span>Publish Form</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Drag-and-Drop Custom Field Builder */}
        <div className="xl:col-span-7 bg-white rounded-[28px] p-5 shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.04] space-y-3">
          <div className="flex items-center justify-between pb-3 border-b border-black/[0.06]">
            <span className="text-[14px] font-semibold text-[#1D1D1F]">
              Form Fields ({fields.length})
            </span>
            <span className="text-[12px] text-[#6E6E73]">
              Drag handle or use arrows to arrange
            </span>
          </div>

          {fields.length === 0 ? (
            <div className="p-8 rounded-2xl bg-[#F5F5F7] text-center space-y-2">
              <p className="text-[13px] font-medium text-[#1D1D1F]">No fields yet</p>
              <p className="text-[12px] text-[#6E6E73]">
                Click Add Field or Load Standard KYC Template to start building your custom form.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {fields.map((field, idx) => {
                const isExpanded = expandedIdx === idx
                const isDragOver = dragOverIndex === idx && dragIndex !== idx
                const isDragging = dragIndex === idx
                const hasOptions = field.type === 'select' || field.type === 'radio'

                return (
                  <div
                    key={`${field.name}-${idx}`}
                    draggable
                    onDragStart={(e) => {
                      setDragIndex(idx)
                      e.dataTransfer.effectAllowed = 'move'
                    }}
                    onDragOver={(e) => {
                      e.preventDefault()
                      if (dragOverIndex !== idx) setDragOverIndex(idx)
                    }}
                    onDrop={(e) => {
                      e.preventDefault()
                      handleDropOn(idx)
                    }}
                    onDragEnd={() => {
                      setDragIndex(null)
                      setDragOverIndex(null)
                    }}
                    className={`rounded-2xl p-3.5 transition-all border ${isDragOver
                      ? 'border-[#0071E3] bg-[#0071E3]/[0.04] ring-2 ring-[#0071E3]/20'
                      : isDragging
                        ? 'opacity-50 border-black/15 bg-[#F5F5F7]'
                        : 'border-black/[0.06] bg-[#F5F5F7]/75 hover:bg-[#F5F5F7]'
                      }`}
                  >
                    <div className="flex flex-wrap items-start gap-2.5">
                      {/* Drag Handle & Order Number */}
                      <div className="flex items-center gap-1 pt-6 cursor-grab active:cursor-grabbing text-[#86868B] hover:text-[#1D1D1F]">
                        <GripVertical size={16} />
                        <span className="text-[11px] font-medium tabular-nums w-4 text-center">
                          {idx + 1}
                        </span>
                      </div>

                      {/* Main Editable Inputs */}
                      <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                        <div className="sm:col-span-3">
                          <label className="text-[11px] font-medium text-[#6E6E73]">
                            Field Label
                          </label>
                          <input
                            type="text"
                            className="w-full rounded-xl bg-white border border-black/[0.08] focus:border-[#0071E3] focus:outline-none px-3 py-1.5 text-[12px] text-[#1D1D1F] mt-1"
                            value={field.label}
                            onChange={(e) => updateField(idx, { label: e.target.value })}
                          />
                        </div>
                        <div className="sm:col-span-3">
                          <label className="text-[11px] font-medium text-[#6E6E73]">
                            Field Key
                          </label>
                          <input
                            type="text"
                            className="w-full rounded-xl bg-white border border-black/[0.08] focus:border-[#0071E3] focus:outline-none px-3 py-1.5 text-[12px] text-[#1D1D1F] mt-1"
                            value={field.name}
                            onChange={(e) =>
                              updateField(idx, {
                                name: e.target.value.replace(/[^a-zA-Z0-9_]/g, '_'),
                              })
                            }
                          />
                        </div>
                        <div className="sm:col-span-3">
                          <label className="text-[11px] font-medium text-[#6E6E73]">
                            Input Type
                          </label>
                          <select
                            className="w-full rounded-xl bg-white border border-black/[0.08] focus:border-[#0071E3] focus:outline-none px-2.5 py-1.5 text-[12px] text-[#1D1D1F] mt-1"
                            value={field.type}
                            onChange={(e) => updateField(idx, { type: e.target.value })}
                          >
                            <option value="text">Text</option>
                            <option value="email">Email</option>
                            <option value="tel">Mobile / Phone</option>
                            <option value="number">Number</option>
                            <option value="date">Date</option>
                            <option value="textarea">Address / Multi-line</option>
                            <option value="select">Dropdown</option>
                            <option value="radio">Radio Choices</option>
                            <option value="checkbox">Checkbox</option>
                            <option value="document">Proof (PDF or Image)</option>
                            <option value="photo">Photo Only</option>
                            <option value="section">Section Heading</option>
                          </select>
                        </div>
                        <div className="sm:col-span-3">
                          <label className="text-[11px] font-medium text-[#6E6E73]">
                            {hasOptions ? 'Options (comma-separated)' : 'Placeholder / Helper'}
                          </label>
                          <input
                            type="text"
                            className="w-full rounded-xl bg-white border border-black/[0.08] focus:border-[#0071E3] focus:outline-none px-3 py-1.5 text-[12px] text-[#1D1D1F] mt-1"
                            value={
                              hasOptions
                                ? (field.options || []).join(', ')
                                : field.placeholder || ''
                            }
                            onChange={(e) =>
                              hasOptions
                                ? updateField(idx, {
                                  options: e.target.value
                                    .split(',')
                                    .map((s) => s.trim())
                                    .filter(Boolean),
                                })
                                : updateField(idx, { placeholder: e.target.value })
                            }
                          />
                        </div>
                      </div>

                      {/* Row Controls: Required, Move Up/Down, Pattern/Layout, Duplicate, Delete */}
                      <div className="flex items-center gap-1 pt-5 flex-shrink-0">
                        {field.type !== 'section' && (
                          <label
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1D1D1F] cursor-pointer px-2 py-1 rounded-full bg-white border border-black/[0.06] mr-0.5"
                            title="Required field"
                          >
                            <input
                              type="checkbox"
                              checked={Boolean(field.required)}
                              onChange={(e) =>
                                updateField(idx, { required: e.target.checked })
                              }
                              className="accent-[#0071E3]"
                            />
                            <span>Req</span>
                          </label>
                        )}
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveField(idx, -1)}
                          className="p-1.5 rounded-full text-[#6E6E73] hover:text-[#1D1D1F] hover:bg-white disabled:opacity-30 transition-colors"
                          title="Move up"
                        >
                          <ArrowUp size={13} />
                        </button>
                        <button
                          type="button"
                          disabled={idx === fields.length - 1}
                          onClick={() => moveField(idx, 1)}
                          className="p-1.5 rounded-full text-[#6E6E73] hover:text-[#1D1D1F] hover:bg-white disabled:opacity-30 transition-colors"
                          title="Move down"
                        >
                          <ArrowDown size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setExpandedIdx(isExpanded ? null : idx)}
                          className={`p-1.5 rounded-full transition-colors ${isExpanded || field.pattern || field.width === 'half'
                            ? 'bg-[#0071E3]/12 text-[#0071E3]'
                            : 'text-[#6E6E73] hover:text-[#1D1D1F] hover:bg-white'
                            }`}
                          title="Pattern & layout settings"
                        >
                          <SlidersHorizontal size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => duplicateField(idx)}
                          className="p-1.5 rounded-full text-[#6E6E73] hover:text-[#1D1D1F] hover:bg-white transition-colors"
                          title="Duplicate field"
                        >
                          <Copy size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeField(idx)}
                          className="p-1.5 rounded-full text-[#D70015] hover:bg-[#FF3B30]/10 transition-colors"
                          title="Remove field"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    {/* Expandable Pattern & Layout Customization */}
                    {isExpanded && (
                      <div className="mt-3 pt-3 border-t border-black/[0.06] grid grid-cols-1 sm:grid-cols-12 gap-3 pl-6">
                        <div className="sm:col-span-3">
                          <label className="text-[11px] font-medium text-[#6E6E73]">
                            Field Width
                          </label>
                          <select
                            className="w-full rounded-xl bg-white border border-black/[0.08] focus:border-[#0071E3] focus:outline-none px-2.5 py-1.5 text-[12px] text-[#1D1D1F] mt-1"
                            value={field.width || 'full'}
                            onChange={(e) => updateField(idx, { width: e.target.value })}
                          >
                            <option value="full">Full Width</option>
                            <option value="half">Half Width (2-column)</option>
                          </select>
                        </div>

                        <div className="sm:col-span-3">
                          <label className="text-[11px] font-medium text-[#6E6E73]">
                            Pattern Preset
                          </label>
                          <select
                            className="w-full rounded-xl bg-white border border-black/[0.08] focus:border-[#0071E3] focus:outline-none px-2.5 py-1.5 text-[12px] text-[#1D1D1F] mt-1"
                            value={
                              PATTERN_PRESETS.find((p) => p.regex === (field.pattern || ''))
                                ?.id || 'custom'
                            }
                            onChange={(e) => {
                              const preset = PATTERN_PRESETS.find((p) => p.id === e.target.value)
                              if (preset) {
                                updateField(idx, {
                                  pattern: preset.regex,
                                  patternMessage: preset.hint,
                                })
                              }
                            }}
                          >
                            {PATTERN_PRESETS.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.label}
                              </option>
                            ))}
                            <option value="custom">Custom Regex</option>
                          </select>
                        </div>

                        <div className="sm:col-span-3">
                          <label className="text-[11px] font-medium text-[#6E6E73]">
                            Validation Pattern (Regex)
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. ^[A-Z0-9]{8}$"
                            className="w-full rounded-xl bg-white border border-black/[0.08] focus:border-[#0071E3] focus:outline-none px-3 py-1.5 text-[12px] text-[#1D1D1F] mt-1"
                            value={field.pattern || ''}
                            onChange={(e) => updateField(idx, { pattern: e.target.value })}
                          />
                        </div>

                        <div className="sm:col-span-3">
                          <label className="text-[11px] font-medium text-[#6E6E73]">
                            Pattern Error Message
                          </label>
                          <input
                            type="text"
                            placeholder="Message shown if invalid"
                            className="w-full rounded-xl bg-white border border-black/[0.08] focus:border-[#0071E3] focus:outline-none px-3 py-1.5 text-[12px] text-[#1D1D1F] mt-1"
                            value={field.patternMessage || ''}
                            onChange={(e) =>
                              updateField(idx, { patternMessage: e.target.value })
                            }
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Right: Outputted Customer Form Preview */}
        <div className="xl:col-span-5 bg-white rounded-[28px] p-5 shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.04] space-y-4 xl:sticky xl:top-20">
          <div className="flex items-center justify-between pb-3 border-b border-black/[0.06]">
            <div>
              <p className="text-[11px] font-medium text-[#0071E3]">
                Outputted Form Preview
              </p>
              <h3 className="text-[16px] font-semibold tracking-[-0.015em] text-[#1D1D1F] mt-0.5">
                Customer Account Opening Form
              </h3>
            </div>
            <span className="px-3 py-1 rounded-full text-[11px] font-medium bg-[#0071E3]/10 text-[#0071E3]">
              Live Preview
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-h-[68vh] overflow-y-auto pr-1">
            {fields.length === 0 ? (
              <p className="sm:col-span-2 text-[13px] text-[#6E6E73] text-center py-6">
                No fields configured yet. Click &ldquo;Load Standard KYC Template&rdquo; or &ldquo;Add Field&rdquo;.
              </p>
            ) : (
              fields.map((field, idx) => {
                const val = previewValues[field.name] || ''
                const isPin = field.name.toLowerCase().includes('pincode')
                const colClass = field.width === 'half' ? 'sm:col-span-1' : 'sm:col-span-2'
                const patternInvalid =
                  field.pattern && val && !testCustomPattern(field.pattern, val)

                if (field.type === 'section') {
                  return (
                    <div
                      key={`preview-${field.name}-${idx}`}
                      className="sm:col-span-2 pt-2 pb-1 border-b border-black/[0.06]"
                    >
                      <p className="text-[14px] font-semibold text-[#1D1D1F]">
                        {field.label}
                      </p>
                      {field.placeholder && (
                        <p className="text-[11px] text-[#6E6E73] mt-0.5">
                          {field.placeholder}
                        </p>
                      )}
                    </div>
                  )
                }

                return (
                  <div key={`preview-${field.name}-${idx}`} className={`${colClass} space-y-1.5`}>
                    {field.type !== 'checkbox' && (
                      <label className="block text-[12px] font-medium text-[#6E6E73]">
                        {field.label}
                        {field.required && <span className="text-[#D70015] ml-0.5">*</span>}
                      </label>
                    )}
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
                        className="w-full rounded-xl bg-[#F5F5F7] border border-transparent focus:bg-white focus:border-[#0071E3] focus:outline-none px-3.5 py-2 text-[13px] text-[#1D1D1F]"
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
                    ) : field.type === 'radio' ? (
                      <div className="flex flex-wrap gap-2">
                        {(field.options || []).map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => handlePreviewChange(field.name, opt)}
                            className={`px-3.5 py-1.5 rounded-full text-[12px] font-medium transition-colors ${val === opt
                              ? 'bg-[#0071E3] text-white'
                              : 'bg-[#ECECEE] text-[#1D1D1F] hover:bg-[#E2E2E6]'
                              }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    ) : field.type === 'checkbox' ? (
                      <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#F5F5F7] cursor-pointer text-[13px] text-[#1D1D1F]">
                        <input
                          type="checkbox"
                          checked={Boolean(val)}
                          onChange={(e) =>
                            handlePreviewChange(field.name, e.target.checked ? 'Yes' : '')
                          }
                          className="accent-[#0071E3] w-4 h-4"
                        />
                        <span>
                          {field.label}
                          {field.required && <span className="text-[#D70015] ml-0.5">*</span>}
                        </span>
                      </label>
                    ) : field.type === 'textarea' ? (
                      <textarea
                        rows={2}
                        className="w-full rounded-xl bg-[#F5F5F7] border border-transparent focus:bg-white focus:border-[#0071E3] focus:outline-none px-3.5 py-2 text-[13px] text-[#1D1D1F]"
                        placeholder={field.placeholder || ''}
                        value={val}
                        onChange={(e) => handlePreviewChange(field.name, e.target.value)}
                      />
                    ) : (
                      <div className="relative">
                        <input
                          type={
                            field.type === 'date'
                              ? 'date'
                              : field.type === 'tel'
                                ? 'tel'
                                : field.type === 'email'
                                  ? 'email'
                                  : field.type === 'number'
                                    ? 'number'
                                    : 'text'
                          }
                          maxLength={isPin ? 6 : undefined}
                          className={`w-full rounded-xl border px-3.5 py-2 text-[13px] text-[#1D1D1F] focus:outline-none ${patternInvalid
                            ? 'bg-[#FFF5F5] border-red-300 focus:border-red-400'
                            : 'bg-[#F5F5F7] border-transparent focus:bg-white focus:border-[#0071E3]'
                            }`}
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
                    {patternInvalid && (
                      <p className="text-[11px] text-[#D70015]">
                        {field.patternMessage || 'Value does not match required pattern'}
                      </p>
                    )}
                  </div>
                )
              })
            )}
          </div>

          <div className="pt-3 border-t border-black/[0.06] flex items-center justify-between text-[12px] text-[#6E6E73]">
            <span>Typing a 6-digit Pincode auto-fills State, District &amp; City.</span>
            <button
              type="button"
              onClick={() => setPreviewValues({})}
              className="text-[#0071E3] font-medium hover:underline"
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
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors ${reqFilter === tab.id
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

      {/* Inspect Submitted Form & Proofs Modal (Apple / iOS Style) */}
      {inspectReq && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setInspectReq(null)}
        >
          <div
            className="bg-[#F5F5F7] rounded-[28px] max-w-2xl w-full max-h-[86vh] overflow-hidden flex flex-col border border-black/[0.08] shadow-[0_24px_64px_rgba(0,0,0,0.22)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-white/85 backdrop-blur-xl border-b border-black/[0.06] flex items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold tracking-tight text-[#1D1D1F]">
                  {inspectReq.customerName} — KYC Submission
                </h3>
                <p className="text-xs text-[#6E6E73] mt-0.5">{inspectReq.customerEmail}</p>
              </div>
              <button
                type="button"
                onClick={() => setInspectReq(null)}
                aria-label="Close"
                className="w-8 h-8 rounded-full bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F] flex items-center justify-center transition-colors"
              >
                <X size={15} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto no-scrollbar space-y-6">
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#6E6E73] px-1">
                  Applicant Information
                </p>
                <div className="bg-white rounded-[20px] border border-black/[0.04] shadow-[0_2px_10px_rgba(0,0,0,0.02)] divide-y divide-black/[0.06] overflow-hidden">
                  {Object.entries(inspectReq.formData || {})
                    .filter(([, v]) => typeof v === 'string' && !v.startsWith('data:'))
                    .map(([k, v]) => (
                      <div
                        key={k}
                        className="px-5 py-3 flex items-center justify-between gap-4 text-sm"
                      >
                        <span className="text-xs font-medium text-[#6E6E73] capitalize">
                          {k.replace(/_/g, ' ')}
                        </span>
                        <span className="text-[13px] font-semibold text-[#1D1D1F] text-right break-words max-w-[65%]">
                          {v || '—'}
                        </span>
                      </div>
                    ))}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#6E6E73] px-1">
                  Uploaded KYC Proofs
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <ProofThumbnail label="Passport Photo" src={inspectReq.formData?.passport_photo || inspectReq.formData?.customer_photo} />
                  <ProofThumbnail label="PAN Card Proof" src={inspectReq.formData?.pan_proof} />
                  <ProofThumbnail label="Aadhaar Proof" src={inspectReq.formData?.aadhaar_proof} />
                </div>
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

  const inputCls =
    'w-full rounded-xl bg-[#F5F5F7] border border-transparent focus:bg-white focus:border-[#0071E3] focus:outline-none px-4 py-2.5 text-[13px] text-[#1D1D1F] placeholder-[#86868B] transition-colors'
  const labelCls = 'block text-[12px] font-medium text-[#6E6E73] mb-1.5'

  const kycChecks = [
    {
      label: 'Identity & Contact',
      done: Boolean(form.customerName?.trim() && form.customerEmail?.trim() && form.customerPhone?.trim()),
    },
    {
      label: 'PAN & Aadhaar',
      done: Boolean(form.panNumber?.trim() && form.aadhaarNumber?.trim()),
    },
    {
      label: 'Address & Pincode',
      done: Boolean(form.address?.trim() && String(form.pincode || '').length === 6),
    },
    {
      label: 'KYC Proof Documents',
      done: Boolean(form.passportPhoto && form.panProof && form.aadhaarProof),
    },
  ]

  return (
    <div className="w-full grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      <div className="xl:col-span-8 bg-white rounded-[28px] p-6 sm:p-7 shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.04] space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-black/[0.06]">
          <div>
            <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-[#1D1D1F]">
              Customer Account Opening
            </h2>
            <p className="text-[12px] text-[#6E6E73] mt-0.5">
              Create and activate a verified customer bank account directly
            </p>
          </div>
          <span className="px-3 py-1 rounded-full text-[11px] font-medium bg-[#007AFF]/10 text-[#007AFF]">
            Instant Activation
          </span>
        </div>
        <form onSubmit={onSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className={labelCls}>Full Legal Name *</label>
              <input
                type="text"
                required
                placeholder="As per PAN / Aadhaar"
                className={inputCls}
                value={form.customerName}
                onChange={(e) => setForm((p) => ({ ...p, customerName: e.target.value }))}
              />
            </div>
            <div>
              <label className={labelCls}>Customer Email *</label>
              <input
                type="email"
                required
                placeholder="customer@example.com"
                className={inputCls}
                value={form.customerEmail}
                onChange={(e) => setForm((p) => ({ ...p, customerEmail: e.target.value }))}
              />
            </div>
            <div>
              <label className={labelCls}>
                Mobile Number * <span className="text-[11px] font-normal text-[#86868B]">(linked to Aadhaar)</span>
              </label>
              <input
                type="tel"
                required
                placeholder="Active mobile number for e-KYC/OTPs"
                className={inputCls}
                value={form.customerPhone}
                onChange={(e) => setForm((p) => ({ ...p, customerPhone: e.target.value }))}
              />
            </div>

            <div>
              <label className={labelCls}>PAN Card *</label>
              <input
                type="text"
                required
                placeholder="ABCDE1234F"
                className={`${inputCls} uppercase`}
                value={form.panNumber}
                onChange={(e) => setForm((p) => ({ ...p, panNumber: e.target.value.toUpperCase() }))}
              />
            </div>
            <div>
              <label className={labelCls}>Aadhaar Number *</label>
              <input
                type="text"
                required
                placeholder="XXXX-XXXX-XXXX"
                className={inputCls}
                value={form.aadhaarNumber}
                onChange={(e) => setForm((p) => ({ ...p, aadhaarNumber: e.target.value }))}
              />
            </div>
            <div>
              <label className={labelCls}>Account Type</label>
              <select
                className={inputCls}
                value={form.accountType}
                onChange={(e) => setForm((p) => ({ ...p, accountType: e.target.value }))}
              >
                <option value="Savings Account">Savings Account</option>
                <option value="Current Account">Current Account</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className={labelCls}>Residential Address *</label>
              <input
                type="text"
                required
                placeholder="Door No, Street, Locality"
                className={inputCls}
                value={form.address}
                onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
              />
            </div>
            <div>
              <label className={labelCls}>Initial Deposit (₹)</label>
              <input
                type="number"
                min="0"
                className={`${inputCls} tabular-nums`}
                value={form.initialDepositInr}
                onChange={(e) => setForm((p) => ({ ...p, initialDepositInr: e.target.value }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <label className={labelCls}>
                Pincode * {lookingUpPin && <span className="text-[11px] text-[#0071E3]">(Detecting...)</span>}
              </label>
              <input
                type="text"
                required
                maxLength={6}
                placeholder="6-digit Pincode"
                className={`${inputCls} tabular-nums`}
                value={form.pincode}
                onChange={(e) => handlePincodeChange(e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>State (Auto-detected)</label>
              <input
                type="text"
                readOnly
                placeholder="State"
                className={`${inputCls} bg-[#F5F5F7]/70 text-[#6E6E73] cursor-not-allowed`}
                value={form.state}
                onChange={(e) => setForm((p) => ({ ...p, state: e.target.value }))}
              />
            </div>
            <div>
              <label className={labelCls}>District (Auto-detected)</label>
              <input
                type="text"
                readOnly
                placeholder="District"
                className={`${inputCls} bg-[#F5F5F7]/70 text-[#6E6E73] cursor-not-allowed`}
                value={form.district}
                onChange={(e) => setForm((p) => ({ ...p, district: e.target.value }))}
              />
            </div>
            <div>
              <label className={labelCls}>City (Auto-detected)</label>
              <input
                type="text"
                readOnly
                placeholder="City"
                className={`${inputCls} bg-[#F5F5F7]/70 text-[#6E6E73] cursor-not-allowed`}
                value={form.city}
                onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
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

          <div className="pt-5 border-t border-black/[0.06] flex justify-end">
            <button
              type="submit"
              disabled={creating}
              className="rounded-full bg-[#0071E3] hover:bg-[#0077ED] disabled:opacity-60 text-white text-[13px] font-medium py-2.5 px-6 inline-flex items-center gap-2 shadow-sm transition-colors"
            >
              {creating ? <Spinner size={15} color="white" /> : <ArrowUp size={15} strokeWidth={2.5} />}
              <span>Create Customer Account</span>
            </button>
          </div>
        </form>
      </div>

      {/* Right Column: Live Account Summary & KYC Checklist */}
      <div className="xl:col-span-4 space-y-5">
        <div className="bg-white rounded-[28px] p-6 shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.04] space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-[15px] font-semibold tracking-[-0.015em] text-[#1D1D1F]">
              Account Summary
            </h3>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#ECECEE] text-[#1D1D1F]">
              {form.accountType || 'Savings Account'}
            </span>
          </div>

          <div className="rounded-2xl bg-[#F5F5F7] divide-y divide-black/[0.06] overflow-hidden text-[13px]">
            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <span className="text-[#6E6E73]">Account Holder</span>
              <span className="font-semibold text-[#1D1D1F] truncate">
                {form.customerName?.trim() || '—'}
              </span>
            </div>
            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <span className="text-[#6E6E73]">Email</span>
              <span className="font-medium text-[#007AFF] truncate">
                {form.customerEmail?.trim() || '—'}
              </span>
            </div>
            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <span className="text-[#6E6E73]">Location</span>
              <span className="font-medium text-[#1D1D1F] truncate">
                {[form.city, form.state].filter(Boolean).join(', ') || '—'}
              </span>
            </div>
            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <span className="text-[#6E6E73]">Opening Deposit</span>
              <span className="font-semibold text-[#1D7F3C] tabular-nums">
                ₹{Number(form.initialDepositInr || 0).toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-[28px] p-6 shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.04] space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-[15px] font-semibold tracking-[-0.015em] text-[#1D1D1F]">
              KYC Readiness
            </h3>
            <span className="text-[12px] font-medium text-[#6E6E73] tabular-nums">
              {kycChecks.filter((c) => c.done).length}/{kycChecks.length}
            </span>
          </div>
          <div className="space-y-2">
            {kycChecks.map((item) => (
              <div
                key={item.label}
                className="px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] flex items-center justify-between gap-3 text-[13px]"
              >
                <span className="text-[#1D1D1F] font-medium">{item.label}</span>
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full ${item.done
                    ? 'bg-[#34C759]/12 text-[#1D7F3C]'
                    : 'bg-white text-[#86868B]'
                    }`}
                >
                  <CheckCircle2 size={12} />
                  {item.done ? 'Ready' : 'Pending'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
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
                className={`px-3.5 py-1.5 rounded-full text-[12px] font-medium transition-all ${selectedNetwork === net.id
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
                  className={`text-[12px] font-medium ${!activeCard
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
                className={`relative overflow-hidden rounded-2xl p-5 text-white shadow-[0_18px_40px_rgba(0,0,0,0.22)] flex flex-col justify-between w-full aspect-[1.68/1] transition-all ${
                  isFrozen
                    ? 'bg-gradient-to-br from-[#3A3A3C] via-[#2C2C2E] to-[#1C1C1E]'
                    : 'bg-gradient-to-br from-[#1C1C1E] via-[#111113] to-[#000000]'
                }`}
              >
                {/* Brand + Bank Name + Network Badge (Matches Customer Portal Card UI) */}
                <div className="flex items-center justify-between relative z-10">
                  <span className="text-sm font-semibold tracking-tight">OrbitPay</span>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-white/70 truncate max-w-[170px]">
                      {bank?.bankName || activeCard?.bankName || 'ORBITPAY PRIVATE'}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-white/10 border border-white/20 text-[10px] font-semibold">
                      {netDisplay}
                    </span>
                  </div>
                </div>

                {/* EMV Chip + Contactless Wave */}
                <div className="flex items-center gap-2.5 my-2 relative z-10">
                  <div className="w-9 h-7 rounded-md bg-gradient-to-br from-[#E5E7EB] via-[#D1D5DB] to-[#9CA3AF] opacity-90" />
                  <Wifi size={16} className="rotate-90 text-white/65" />
                </div>

                {/* Card Number (DB-Unique on Publish) */}
                <p className="font-mono text-base sm:text-lg font-semibold tracking-[0.18em] relative z-10">
                  {activeCard
                    ? showSecrets
                      ? formatCardNumber(activeCard.cardNumber)
                      : maskCardNumber(activeCard.cardNumber)
                    : '••••   ••••   ••••   AUTO'}
                </p>

                {/* Footer: Cardholder, EXP, CVV */}
                <div className="flex items-end justify-between pt-2 border-t border-white/10 text-xs relative z-10">
                  <div>
                    <p className="text-[9px] font-mono uppercase tracking-widest text-white/50">
                      Cardholder
                    </p>
                    <p className="font-semibold mt-0.5 truncate max-w-[180px]">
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
                      className={`px-4 py-2 rounded-full text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors ${isFrozen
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
                  className={`px-6 py-4 flex flex-wrap items-center justify-between gap-4 cursor-pointer transition-colors ${isSelected ? 'bg-[#0071E3]/[0.04]' : 'hover:bg-[#F5F5F7]/70'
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
                        className={`px-3.5 py-1.5 rounded-full text-[12px] font-medium transition-colors ${isSelected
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

  const exportPdf = async () => {
    if (!passbook?.entries?.length) return
    await exportLedgerPdf({
      bankName: passbook.bankName || bank?.bankName || 'STATE BANK OF INDIA',
      bankLogo: passbook.bankLogo || bank?.bankLogo || '',
      customerName: passbook.customerName,
      customerEmail: passbook.customerEmail,
      accountNumber: passbook.accountNumber,
      phoneNumber: passbook.phoneNumber,
      accountType: passbook.accountType,
      balanceFormatted: passbook.balanceFormatted,
      entries: passbook.entries,
    })
  }

  return (
    <div className="space-y-6">
      {/* Search Form (Apple / iOS Style) */}
      <form
        onSubmit={handleLookup}
        className="bg-white rounded-[24px] p-6 shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.04] space-y-4"
      >
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-full bg-[#0071E3]/10 text-[#0071E3] flex items-center justify-center">
            <BookOpen size={15} />
          </span>
          <div>
            <h2 className="text-base font-bold tracking-tight text-[#1D1D1F]">
              Customer Passbook Ledger Lookup
            </h2>
            <p className="text-xs text-[#6E6E73]">
              Verify account number and registered mobile to inspect full ledger history.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end">
          <div className="md:col-span-5">
            <label className="block text-xs font-medium text-[#6E6E73] mb-1.5">
              Customer Account Number
            </label>
            <input
              type="text"
              className="w-full rounded-xl bg-[#F5F5F7] border border-transparent focus:bg-white focus:border-[#0071E3] focus:outline-none px-4 py-2.5 text-sm text-[#1D1D1F] transition-colors"
              placeholder="e.g. GP01000001"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
            />
          </div>
          <div className="md:col-span-5">
            <label className="block text-xs font-medium text-[#6E6E73] mb-1.5">
              Registered Phone Number
            </label>
            <input
              type="tel"
              className="w-full rounded-xl bg-[#F5F5F7] border border-transparent focus:bg-white focus:border-[#0071E3] focus:outline-none px-4 py-2.5 text-sm text-[#1D1D1F] transition-colors"
              placeholder="Enter registered mobile number"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
            />
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-[#0071E3] hover:bg-[#0077ED] disabled:opacity-60 text-white text-xs font-semibold py-2.5 px-5 inline-flex items-center justify-center gap-2 transition-colors"
            >
              {loading ? <Spinner size={14} color="white" /> : <Search size={14} />}
              <span>{loading ? 'Loading...' : 'View Passbook'}</span>
            </button>
          </div>
        </div>
        {error && (
          <div className="p-3.5 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#DC2626] font-medium">
            {error}
          </div>
        )}
      </form>

      {/* Passbook Details + Ledger Table (Apple / iOS Style) */}
      {passbook && (
        <div className="space-y-5">
          {/* Passbook Summary Card */}
          <div className="bg-white rounded-[24px] p-6 shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.04]">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <BankLogoBadge bankName={passbook.bankName || bank?.bankName} size={44} />
                <div>
                  <p className="text-xs font-medium text-[#6E6E73]">
                    {passbook.bankName || bank?.bankName} • Official Passbook
                  </p>
                  <h3 className="text-xl font-bold tracking-tight text-[#1D1D1F] mt-0.5">
                    {passbook.customerName}
                  </h3>
                  <p className="text-xs text-[#6E6E73] mt-0.5">
                    A/C {passbook.accountNumber} • Ph {passbook.phoneNumber} • {passbook.accountType}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="text-right">
                  <p className="text-xs font-medium text-[#6E6E73]">
                    Available Balance
                  </p>
                  <p className="text-2xl font-bold text-[#059669] tabular-nums mt-0.5">
                    {passbook.balanceFormatted}
                  </p>
                </div>
                {passbook.entries?.length > 0 && (
                  <button
                    type="button"
                    onClick={exportPdf}
                    className="rounded-full bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F] text-xs font-semibold px-4 py-2 inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Download size={13} />
                    <span>Export PDF</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Ledger Table */}
          <div className="bg-white rounded-[24px] shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.04] overflow-hidden">
            <div className="px-6 py-4 border-b border-black/[0.06] flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#1D1D1F]">
                Statement &amp; Payment History ({passbook.entries?.length || 0} entries)
              </span>
              <span className="text-xs text-[#6E6E73]">
                {passbook.customerEmail}
              </span>
            </div>

            {!passbook.entries || passbook.entries.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#6E6E73]">
                No ledger transactions recorded for this customer account yet.
              </div>
            ) : (
              <div className="overflow-x-auto no-scrollbar">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-black/[0.06] bg-[#F5F5F7]/60 text-xs font-medium text-[#6E6E73]">
                      <th className="py-3 px-5">Date &amp; Time</th>
                      <th className="py-3 px-5">Particulars</th>
                      <th className="py-3 px-5">Ref / UTR</th>
                      <th className="py-3 px-5 text-right">Debit</th>
                      <th className="py-3 px-5 text-right">Credit</th>
                      <th className="py-3 px-5 text-right">Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.06]">
                    {passbook.entries.map((row) => {
                      const dir = String(row.direction || '').toUpperCase()
                      const isCredit = dir === 'CREDIT'
                      const isDebit = dir === 'DEBIT'
                      return (
                        <tr key={row.id} className="hover:bg-[#F5F5F7]/50 transition-colors">
                          <td className="py-3.5 px-5 text-xs text-[#6E6E73] whitespace-nowrap">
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
                          <td className="py-3.5 px-5 text-[13px] font-medium text-[#1D1D1F] max-w-xs">
                            {row.description || row.type || 'Transaction'}
                          </td>
                          <td className="py-3.5 px-5 text-xs text-[#6E6E73] whitespace-nowrap">
                            {row.referenceId || '—'}
                          </td>
                          <td className="py-3.5 px-5 text-right text-[13px] font-semibold text-[#DC2626] tabular-nums whitespace-nowrap">
                            {isDebit && row.amountFormatted ? `−${row.amountFormatted}` : '—'}
                          </td>
                          <td className="py-3.5 px-5 text-right text-[13px] font-semibold text-[#059669] tabular-nums whitespace-nowrap">
                            {isCredit && row.amountFormatted ? `+${row.amountFormatted}` : '—'}
                          </td>
                          <td className="py-3.5 px-5 text-right text-[13px] font-semibold text-[#1D1D1F] tabular-nums whitespace-nowrap">
                            {row.balanceAfterFormatted || '—'}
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
      )}
    </div>
  )
}
