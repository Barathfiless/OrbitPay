import { useState, useRef, useEffect } from 'react'
import { Upload, Camera, RefreshCw, Trash2, Check, X } from 'lucide-react'
import toast from 'react-hot-toast'

function compressImageFromSource(img) {
  const maxW = 960
  const scale = img.width > maxW ? maxW / img.width : 1
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(img.width * scale)
  canvas.height = Math.round(img.height * scale)
  const ctx = canvas.getContext('2d')
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.82)
}

function readAndCompressFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Failed to read image'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('Invalid image file'))
      img.onload = () => resolve(compressImageFromSource(img))
      img.src = reader.result
    }
    reader.readAsDataURL(file)
  })
}

export default function PhotoUploadField({
  label,
  value,
  onChange,
  required = false,
  helperText = 'JPG, PNG, or WEBP — upload file or capture via camera',
}) {
  const fileInputRef = useRef(null)
  const captureInputRef = useRef(null)
  const videoRef = useRef(null)
  const streamRef = useRef(null)

  const [cameraOpen, setCameraOpen] = useState(false)
  const [cameraReady, setCameraReady] = useState(false)

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    setCameraOpen(false)
    setCameraReady(false)
  }

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop())
      }
    }
  }, [])

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast.error('Please select a valid image file (JPG, PNG, WEBP)')
      return
    }
    try {
      const dataUrl = await readAndCompressFile(file)
      onChange(dataUrl)
      toast.success(value ? 'Photo reuploaded' : 'Photo uploaded')
    } catch {
      toast.error('Could not process the selected image')
    }
  }

  const handleOpenCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      captureInputRef.current?.click()
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      })
      streamRef.current = stream
      setCameraOpen(true)
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          videoRef.current.onloadedmetadata = () => setCameraReady(true)
        }
      }, 50)
    } catch {
      toast('Camera unavailable — opening photo capture/file picker')
      captureInputRef.current?.click()
    }
  }

  const handleSnapPhoto = () => {
    const video = videoRef.current
    if (!video || !video.videoWidth) return
    const maxW = 960
    const scale = video.videoWidth > maxW ? maxW / video.videoWidth : 1
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(video.videoWidth * scale)
    canvas.height = Math.round(video.videoHeight * scale)
    const ctx = canvas.getContext('2d')
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    const dataUrl = canvas.toDataURL('image/jpeg', 0.82)
    onChange(dataUrl)
    toast.success(value ? 'Photo recaptured' : 'Photo captured')
    stopCamera()
  }

  return (
    <div className="space-y-1.5">
      {label && (
        <label className="block text-xs font-medium text-[#6E6E73]">
          {label} {required && <span className="text-[#FF3B30]">*</span>}
        </label>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />
      <input
        ref={captureInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="rounded-xl border border-dashed border-[#D1D5DB] bg-[#F9FAFB] p-4 space-y-3">
        {cameraOpen && (
          <div className="space-y-3">
            <div className="rounded-lg overflow-hidden bg-[#02070B] border border-[#D1D5DB] max-h-72 flex items-center justify-center">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full max-h-72 object-contain"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSnapPhoto}
                disabled={!cameraReady}
                className="btn-teal"
              >
                <Check size={13} />
                {value ? 'Snap & Replace Photo' : 'Snap Photo'}
              </button>
              <button
                type="button"
                onClick={stopCamera}
                className="btn-secondary"
              >
                <X size={13} />
                Cancel Camera
              </button>
            </div>
          </div>
        )}

        {!cameraOpen && value && (
          <div className="space-y-3">
            <img
              src={value}
              alt={label || 'Uploaded photo'}
              className="max-h-52 rounded-lg border border-[#E5E7EB] object-cover bg-white"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="btn-secondary"
              >
                <RefreshCw size={13} />
                Reupload Photo
              </button>
              <button
                type="button"
                onClick={handleOpenCamera}
                className="btn-secondary"
              >
                <Camera size={13} />
                Recapture Photo
              </button>
              <button
                type="button"
                onClick={() => onChange('')}
                className="btn-danger-outline"
              >
                <Trash2 size={13} />
                Remove
              </button>
            </div>
          </div>
        )}

        {!cameraOpen && !value && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="rounded-full bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F] text-xs font-medium px-4 py-2 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Upload size={13} strokeWidth={2} />
              <span>Upload Photo</span>
            </button>
            <button
              type="button"
              onClick={handleOpenCamera}
              className="rounded-full bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F] text-xs font-medium px-4 py-2 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Camera size={13} strokeWidth={2} />
              <span>Capture Photo</span>
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
