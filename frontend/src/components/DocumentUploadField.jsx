import { useRef } from 'react'
import { Upload, FileText, X, Eye } from 'lucide-react'
import toast from 'react-hot-toast'

export default function DocumentUploadField({
  label,
  value,
  onChange,
  required = false,
  helperText = 'Upload PDF or Image (PNG/JPG, max 2 MB)',
  accept = 'image/*,application/pdf',
}) {
  const inputRef = useRef(null)
  const isPdf = typeof value === 'string' && value.startsWith('data:application/pdf')
  const isImage = typeof value === 'string' && value.startsWith('data:image/')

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
            {isImage ? (
              <img
                src={value}
                alt={label || 'Uploaded proof'}
                className="w-12 h-12 rounded-lg object-cover border border-[#E2E8F0] flex-shrink-0 bg-white"
              />
            ) : (
              <div className="w-12 h-12 rounded-lg bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center flex-shrink-0 border border-[#FECACA]">
                <FileText size={20} />
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#111827] truncate">
                {isPdf ? 'PDF Document Attached' : isImage ? 'Image Proof Attached' : 'Document Attached'}
              </p>
              <p className="text-[11px] text-[#64748B]">Ready for KYC verification</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            <a
              href={value}
              target="_blank"
              rel="noreferrer"
              className="px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F1F5F9] text-xs font-semibold text-[#111827] inline-flex items-center gap-1"
            >
              <Eye size={12} />
              <span>View</span>
            </a>
            <button
              type="button"
              onClick={() => onChange('')}
              className="p-1.5 rounded-lg text-[#DC2626] hover:bg-[#FEF2F2]"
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
    </div>
  )
}
