import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Upload, X, Eye, ExternalLink } from 'lucide-react'
import toast from 'react-hot-toast'

function FileTypeIcon({ type = 'pdf' }) {
  const isImg = type === 'img'
  const textLabel = isImg ? 'IMG' : type === 'pdf' ? 'pdf' : 'DOC'
  const textColor = isImg ? '#0071E3' : type === 'pdf' ? '#2563EB' : '#64748B'

  return (
    <svg
      width="42"
      height="46"
      viewBox="0 0 44 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="flex-shrink-0"
      aria-hidden="true"
    >
      <path
        d="M6 3C4.34315 3 3 4.34315 3 6V42C3 43.6569 4.34315 45 6 45H38C39.6569 45 41 43.6569 41 42V14L30 3H6Z"
        fill="#FFFFFF"
        stroke="#D1D5DB"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M30 3V11C30 12.6569 31.3431 14 33 14H41L30 3Z"
        fill="#E5E7EB"
        stroke="#D1D5DB"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <text
        x="22"
        y="29.5"
        textAnchor="middle"
        fill={textColor}
        fontSize={isImg ? '10.5' : '12'}
        fontWeight="600"
        fontFamily="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
      >
        {textLabel}
      </text>
    </svg>
  )
}

function createPreviewUrl(value) {
  if (!value || typeof value !== 'string') return ''
  if (!value.startsWith('data:')) return value
  try {
    const commaIdx = value.indexOf(',')
    if (commaIdx === -1) return value
    const header = value.slice(0, commaIdx)
    const payload = value.slice(commaIdx + 1)
    const mimeMatch = header.match(/data:([^;]+)/)
    const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream'

    if (header.includes(';base64')) {
      const binary = atob(payload)
      const bytes = new Uint8Array(binary.length)
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i)
      }
      return URL.createObjectURL(new Blob([bytes], { type: mime }))
    }

    return URL.createObjectURL(new Blob([decodeURIComponent(payload)], { type: mime }))
  } catch {
    return value
  }
}

export default function DocumentUploadField({
  label,
  value,
  onChange,
  required = false,
  helperText = 'Upload PDF or Image (PNG/JPG, max 2 MB)',
  accept = 'image/*,application/pdf',
}) {
  const inputRef = useRef(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const isPdf = typeof value === 'string' && value.startsWith('data:application/pdf')
  const isImage = typeof value === 'string' && value.startsWith('data:image/')
  const iconType = isPdf ? 'pdf' : isImage ? 'img' : 'doc'

  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

  const handleOpenPreview = () => {
    if (!value) return
    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl)
    }
    setPreviewUrl(createPreviewUrl(value))
  }

  const handleClosePreview = () => {
    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl)
    }
    setPreviewUrl('')
  }

  const handleFile = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 2 * 1024 * 1024) {
      toast.error(`${file.name} exceeds 2 MB limit`)
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      onChange(String(reader.result || ''))
    }
    reader.onerror = () => toast.error('Failed to read file')
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  return (
    <div className="space-y-2">
      {label && (
        <label className="block section-label">
          {label} {required && <span className="text-[#DC2626]">*</span>}
        </label>
      )}

      {value ? (
        <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <FileTypeIcon type={iconType} />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#111827] truncate">
                {isPdf ? 'PDF Document Attached' : isImage ? 'Image Proof Attached' : 'Document Attached'}
              </p>
              <p className="text-[11px] text-[#64748B]">Ready for KYC verification</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              type="button"
              onClick={handleOpenPreview}
              className="px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F1F5F9] text-xs font-semibold text-[#111827] inline-flex items-center gap-1 transition-colors"
            >
              <Eye size={12} />
              <span>View</span>
            </button>
            <button
              type="button"
              onClick={() => {
                handleClosePreview()
                onChange('')
              }}
              className="p-1.5 rounded-lg text-[#DC2626] hover:bg-[#FEF2F2] transition-colors"
              title="Remove file"
            >
              <X size={15} />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="w-full rounded-xl border border-dashed border-[#CBD5E1] hover:border-[#0071E3] bg-[#F8FAFC] hover:bg-[#EFF6FF]/40 px-4 py-3.5 text-center transition-colors"
        >
          <div className="flex flex-col items-center gap-1">
            <Upload size={18} className="text-[#0071E3]" />
            <span className="text-xs font-semibold text-[#111827]">
              Click to upload PDF or Image
            </span>
            <span className="text-[11px] text-[#64748B]">{helperText}</span>
          </div>
        </button>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={handleFile}
      />

      {previewUrl &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={handleClosePreview}
          >
            <div
              className="bg-white rounded-2xl shadow-2xl border border-black/[0.08] max-w-4xl w-full overflow-hidden flex flex-col max-h-[90vh]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-3.5 border-b border-black/[0.06] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileTypeIcon type={iconType} />
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-[#111827] truncate">
                      {label || (isPdf ? 'PDF Document' : isImage ? 'Image Proof' : 'Uploaded Document')}
                    </h3>
                    <p className="text-[11px] text-[#64748B]">
                      {isPdf ? 'PDF Document Preview' : isImage ? 'Image Proof Preview' : 'Document Preview'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <a
                    href={previewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-xs font-semibold text-[#111827] inline-flex items-center gap-1.5 transition-colors"
                  >
                    <ExternalLink size={12} />
                    <span>Open in New Tab</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleClosePreview}
                    className="p-1.5 rounded-lg text-[#64748B] hover:text-[#111827] hover:bg-[#F1F5F9] transition-colors"
                    aria-label="Close preview"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              <div className="p-4 bg-[#F8FAFC] overflow-auto flex-1 flex items-center justify-center">
                {isImage ? (
                  <img
                    src={previewUrl}
                    alt={label || 'Uploaded proof'}
                    className="max-h-[72vh] max-w-full rounded-xl object-contain bg-white border border-black/[0.06]"
                  />
                ) : (
                  <iframe
                    src={previewUrl}
                    title={label || 'Document Preview'}
                    className="w-full h-[72vh] rounded-xl border border-[#E2E8F0] bg-white"
                  />
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  )
}
