import { useState, useEffect, useCallback, useMemo } from 'react'
import {
  Home,
  FileSpreadsheet,
  Inbox,
  UserPlus,
  UserMinus,
  Users,
  CreditCard,
  BookOpen,
  Mail,
  Settings,
  CheckCircle2,
  Clock,
  Save,
  Landmark,
  Pencil,
  X,
  Lock,
  MapPin,
  LogOut,
  FileText,
  ClipboardCheck,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuth } from '../store/authStore.jsx'
import { lookupIndianPincode } from '../utils/pincodeLookup.js'
import PortalHeader from '../components/PortalHeader.jsx'
import BankingLoader from '../components/BankingLoader.jsx'
import MailWorkspace from '../components/MailWorkspace.jsx'
import PhotoUploadField from '../components/PhotoUploadField.jsx'
import Spinner from '../components/Spinner.jsx'
import {
  BankCreationFormView,
  BankRequestApprovalView,
  BankAccountCreationView,
  BankAccountDeletionView,
  BankCustomersAccountDetailsView,
  BankVirtualCardPublishView,
  BankPassbookLedgerView,
} from '../components/BankManagementViews.jsx'
import {
  getMyBank,
  registerBank,
  updateBankSettings,
  updateFormSchema,
  getBankAccountRequests,
  reviewAccountRequest,
  createCustomerAccountDirectly,
  deleteCustomerAccount,
  getBankVirtualCards,
  publishVirtualCard,
  toggleVirtualCardStatus,
  rotateVirtualCardToken,
} from '../api/bank'
import { notifyPortalNotificationsUpdated } from '../api/notifications'

const DEFAULT_KYC_TEMPLATE = [
  { name: 'full_name', label: 'Full Legal Name', type: 'text', required: true, placeholder: 'As per PAN / Aadhaar', options: [] },
  { name: 'pan_number', label: 'PAN Card', type: 'text', required: true, placeholder: 'ABCDE1234F', options: [] },
  { name: 'aadhaar_number', label: 'Aadhaar', type: 'text', required: true, placeholder: 'XXXX-XXXX-XXXX', options: [] },
  {
    name: 'mobile_number',
    label: 'Mobile Number',
    type: 'tel',
    required: true,
    placeholder: 'Active mobile number (ideally linked to Aadhaar for faster e-KYC/OTPs)',
    options: [],
  },
  { name: 'residential_address', label: 'Address', type: 'textarea', required: true, placeholder: 'Door No, Street, Locality', options: [] },
  { name: 'pincode', label: 'Pincode', type: 'text', required: true, placeholder: '6-digit Pincode (auto-detects State, District, City)', options: [] },
  { name: 'state', label: 'State', type: 'text', required: true, placeholder: 'Auto-detected from Pincode', options: [] },
  { name: 'district', label: 'District', type: 'text', required: true, placeholder: 'Auto-detected from Pincode', options: [] },
  { name: 'city', label: 'City', type: 'text', required: true, placeholder: 'Auto-detected from Pincode', options: [] },
  { name: 'account_type', label: 'Account Type', type: 'select', required: true, placeholder: '', options: ['Savings Account', 'Current Account'] },
  { name: 'passport_photo', label: 'Passport Photo (PDF or Image)', type: 'document', required: true, placeholder: 'Upload Passport Photo (PDF or Image)', options: [] },
  { name: 'pan_proof', label: 'PAN Card Proof (PDF or Image)', type: 'document', required: true, placeholder: 'Upload PAN Card (PDF or Image)', options: [] },
  { name: 'aadhaar_proof', label: 'Aadhaar Proof (PDF or Image)', type: 'document', required: true, placeholder: 'Upload Aadhaar (PDF or Image)', options: [] },
]

const SIDEBAR_ITEMS = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'creation-form', label: 'Creation Form', icon: FileSpreadsheet },
  { id: 'request-approval', label: 'Request Approval', icon: Inbox },
  { id: 'account-creation', label: 'Account Creation', icon: UserPlus },
  { id: 'account-deletion', label: 'Account Deletion', icon: UserMinus },
  { id: 'customers-details', label: 'Customers Account Details', icon: Users },
  { id: 'virtual-card', label: 'Virtual Card / Publish', icon: CreditCard },
  { id: 'passbook', label: 'Passbook Ledger', icon: BookOpen },
  { id: 'mail', label: 'Mails', icon: Mail },
  { id: 'settings', label: 'Settings', icon: Settings },
]

function StatusTag({ status }) {
  const raw = String(status || '').replace(/_/g, ' ').trim()
  const s = raw.toUpperCase()
  const label = raw ? raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase() : ''
  const dotColor =
    s === 'APPROVED' || s === 'ACTIVE'
      ? 'bg-[#10B981]'
      : s === 'REJECTED' || s === 'TERMINATED'
      ? 'bg-[#EF4444]'
      : 'bg-[#F59E0B]'

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F5F7] text-[#1D1D1F] px-3 py-1 text-xs font-medium">
      <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
      <span>{label}</span>
    </span>
  )
}

export default function BankManagementDashboard() {
  const { user, logout } = useAuth()
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [bank, setBank] = useState(null)
  const [activeNav, setActiveNav] = useState('home')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [mailUnreadCount, setMailUnreadCount] = useState(0)

  // Bank Onboarding / Settings state
  const [bankName, setBankName] = useState('')
  const [organizationEmail, setOrganizationEmail] = useState('')
  const [address, setAddress] = useState('')
  const [locationImageProof, setLocationImageProof] = useState('')
  const [submittingBank, setSubmittingBank] = useState(false)
  const [savingSettings, setSavingSettings] = useState(false)
  const [editingSettings, setEditingSettings] = useState(false)

  // Creation Form state
  const [fields, setFields] = useState([])
  const [savingSchema, setSavingSchema] = useState(false)

  // Requests, Accounts & Virtual Cards state
  const [requests, setRequests] = useState([])
  const [virtualCards, setVirtualCards] = useState([])
  const [reqFilter, setReqFilter] = useState('')
  const [reviewingId, setReviewingId] = useState(null)
  const [deletingId, setDeletingId] = useState(null)
  const [busyCardReqId, setBusyCardReqId] = useState(null)
  const [publishingAllCards, setPublishingAllCards] = useState(false)

  // Manual Account Creation state
  const [directForm, setDirectForm] = useState({
    customerName: '',
    customerEmail: '',
    customerPhone: '',
    panNumber: '',
    aadhaarNumber: '',
    address: '',
    pincode: '',
    state: '',
    district: '',
    city: '',
    accountType: 'Savings Account',
    initialDepositInr: '10000',
    passportPhoto: '',
    panProof: '',
    aadhaarProof: '',
  })
  const [bankLogo, setBankLogo] = useState('')
  const [streetAddress, setStreetAddress] = useState('')
  const [bankPincode, setBankPincode] = useState('')
  const [bankState, setBankState] = useState('')
  const [bankDistrict, setBankDistrict] = useState('')
  const [bankTaluk, setBankTaluk] = useState('')
  const [lookingUpBankPin, setLookingUpBankPin] = useState(false)
  const [geoTag, setGeoTag] = useState('')
  const [capturingGeo, setCapturingGeo] = useState(false)
  const [creatingDirect, setCreatingDirect] = useState(false)
  const [rotatingCardId, setRotatingCardId] = useState(null)

  const loadBankAndRequests = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true)
    else setLoading(true)
    try {
      const data = await getMyBank()
      if (data && data.registered === false) {
        setBank(null)
        if (user?.displayName) setBankName(user.displayName)
        if (user?.email) setOrganizationEmail(user.email)
      } else {
        const logoCacheKey = `orbitpay_bank_logo_${data.id || user?.email || 'default'}`
        const cachedLogo = localStorage.getItem(logoCacheKey) || ''
        const resolvedLogo = data.bankLogo || cachedLogo
        if (data.bankLogo) {
          localStorage.setItem(logoCacheKey, data.bankLogo)
        }
        setBank({ ...data, bankLogo: resolvedLogo })
        setBankName(data.bankName || '')
        setOrganizationEmail(data.organizationEmail || '')
        setAddress(data.address || '')
        setLocationImageProof(data.locationImageProof || '')
        setBankLogo(resolvedLogo)
        setFields(data.formSchema?.length ? data.formSchema : DEFAULT_KYC_TEMPLATE)
        if (data.status === 'APPROVED') {
          const [reqs, cards] = await Promise.all([
            getBankAccountRequests(),
            getBankVirtualCards().catch(() => []),
          ])
          setRequests(Array.isArray(reqs) ? reqs : [])
          setVirtualCards(Array.isArray(cards) ? cards : [])
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load institution profile')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    loadBankAndRequests(false)
  }, [loadBankAndRequests])

  const handleBankPincodeChange = async (rawVal) => {
    const clean = String(rawVal || '').replace(/[^0-9]/g, '').slice(0, 6)
    setBankPincode(clean)
    if (clean.length === 6) {
      setLookingUpBankPin(true)
      const geo = await lookupIndianPincode(clean)
      setLookingUpBankPin(false)
      if (geo) {
        setBankState(geo.state || '')
        setBankDistrict(geo.district || '')
        setBankTaluk(geo.taluk || geo.city || '')
      } else {
        setBankState('')
        setBankDistrict('')
        setBankTaluk('')
        toast.error('Could not detect location for this pincode')
      }
    } else {
      setBankState('')
      setBankDistrict('')
      setBankTaluk('')
    }
  }

  const handleCaptureGeoTag = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser')
      return
    }
    setCapturingGeo(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = `${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`
        setGeoTag(coords)
        setCapturingGeo(false)
        toast.success(`Geo-tag captured: ${coords}`)
      },
      (err) => {
        setCapturingGeo(false)
        toast.error(err.message || 'Failed to capture GPS location')
      },
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }

  const handleRegisterBank = async (e) => {
    e.preventDefault()
    const resolvedName = (user?.displayName || bankName).trim()
    const resolvedEmail = (user?.email || organizationEmail).trim()
    if (!resolvedName || !resolvedEmail) {
      toast.error('Organization Name and Email are required')
      return
    }
    if (!streetAddress.trim() || bankPincode.length !== 6) {
      toast.error('Enter Branch Address and a valid 6-digit Pincode')
      return
    }
    if (!locationImageProof) {
      toast.error('Upload or capture Location Image Proof')
      return
    }
    const locationParts = [
      streetAddress.trim(),
      bankTaluk && `Taluk: ${bankTaluk}`,
      bankDistrict && `District: ${bankDistrict}`,
      bankState && `State: ${bankState}`,
      `PIN: ${bankPincode}`,
      geoTag && `Geo-Tag: ${geoTag}`,
    ].filter(Boolean)
    const combinedAddress = locationParts.join(', ')
    setSubmittingBank(true)
    try {
      const saved = await registerBank({
        bankName: resolvedName,
        organizationEmail: resolvedEmail,
        address: combinedAddress,
        locationImageProof,
        bankLogo: bankLogo || undefined,
      })
      const savedLogo = saved.bankLogo || bankLogo || ''
      const logoCacheKey = `orbitpay_bank_logo_${saved.id || user?.email || 'default'}`
      if (savedLogo) {
        localStorage.setItem(logoCacheKey, savedLogo)
      }
      setBank({ ...saved, bankLogo: savedLogo })
      setBankLogo(savedLogo)
      setAddress(combinedAddress)
      notifyPortalNotificationsUpdated()
      toast.success('Institution submitted to Super Admin for validation')
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit bank registration')
    } finally {
      setSubmittingBank(false)
    }
  }

  const handleSaveSettings = async (e) => {
    e.preventDefault()
    if (!bankName.trim() || !organizationEmail.trim() || !address.trim()) {
      toast.error('Fill Bank Name, Organization Email, and Address')
      return
    }
    if (!locationImageProof) {
      toast.error('Location Image Proof is required')
      return
    }
    setSavingSettings(true)
    try {
      const updated = await updateBankSettings({
        bankName: bankName.trim(),
        organizationEmail: organizationEmail.trim(),
        address: address.trim(),
        locationImageProof,
        bankLogo: bankLogo || '',
      })
      const savedLogo = updated.bankLogo || bankLogo || ''
      const logoCacheKey = `orbitpay_bank_logo_${updated.id || bank?.id || user?.email || 'default'}`
      if (savedLogo) {
        localStorage.setItem(logoCacheKey, savedLogo)
      } else {
        localStorage.removeItem(logoCacheKey)
      }
      setBank({ ...updated, bankLogo: savedLogo })
      setBankLogo(savedLogo)
      setEditingSettings(false)
      notifyPortalNotificationsUpdated()
      toast.success('Bank details and location image updated!')
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update bank settings')
    } finally {
      setSavingSettings(false)
    }
  }

  const handleSaveFormSchema = async () => {
    const validFields = fields.filter((f) => f.label && f.label.trim())
    if (validFields.length === 0) {
      toast.error('Add at least one field with a label')
      return
    }
    setSavingSchema(true)
    try {
      const updated = await updateFormSchema(validFields)
      setBank(updated)
      setFields(updated.formSchema)
      notifyPortalNotificationsUpdated()
      toast.success('Customer onboarding form published')
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save form schema')
    } finally {
      setSavingSchema(false)
    }
  }

  const handleApproveAndMoveToCards = async (req) => {
    setReviewingId(req.id)
    try {
      await reviewAccountRequest(req.id, true, '')
      notifyPortalNotificationsUpdated()
      toast.success(`Approved ${req.customerName} — moved to Virtual Card / Publish`)
      await loadBankAndRequests(true)
      setActiveNav('virtual-card')
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to approve request')
    } finally {
      setReviewingId(null)
    }
  }

  const handleRejectWithIssue = async (id, issueText) => {
    setReviewingId(id)
    try {
      await reviewAccountRequest(id, false, issueText)
      notifyPortalNotificationsUpdated()
      toast.success('Request rejected with issue details sent to customer')
      await loadBankAndRequests(true)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to reject request')
    } finally {
      setReviewingId(null)
    }
  }

  const handleDirectAccountCreate = async (e) => {
    e.preventDefault()
    if (!directForm.customerName.trim() || !directForm.customerEmail.trim()) {
      toast.error('Enter customer full name and email')
      return
    }
    const dep = parseFloat(directForm.initialDepositInr) || 0
    setCreatingDirect(true)
    try {
      const created = await createCustomerAccountDirectly({
        customerName: directForm.customerName.trim(),
        customerEmail: directForm.customerEmail.trim(),
        customerPhone: directForm.customerPhone.trim() || undefined,
        initialDepositMinor: dep > 0 ? Math.round(dep * 100) : 1000000,
        formData: {
          full_name: directForm.customerName.trim(),
          pan_number: directForm.panNumber.trim(),
          aadhaar_number: directForm.aadhaarNumber.trim(),
          mobile_number: directForm.customerPhone.trim(),
          residential_address: directForm.address.trim(),
          pincode: directForm.pincode.trim(),
          state: directForm.state.trim(),
          district: directForm.district.trim(),
          city: directForm.city.trim(),
          account_type: directForm.accountType,
          ...(directForm.passportPhoto ? { passport_photo: directForm.passportPhoto } : {}),
          ...(directForm.panProof ? { pan_proof: directForm.panProof } : {}),
          ...(directForm.aadhaarProof ? { aadhaar_proof: directForm.aadhaarProof } : {}),
          created_by: 'Manual Bank Onboarding',
        },
      })
      toast.success(`Account ${created.accountNumber} created for ${created.customerName}`)
      notifyPortalNotificationsUpdated()
      setDirectForm({
        customerName: '',
        customerEmail: '',
        customerPhone: '',
        panNumber: '',
        aadhaarNumber: '',
        address: '',
        pincode: '',
        state: '',
        district: '',
        city: '',
        accountType: 'Savings Account',
        initialDepositInr: '10000',
        passportPhoto: '',
        panProof: '',
        aadhaarProof: '',
      })
      await loadBankAndRequests(true)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create customer account')
    } finally {
      setCreatingDirect(false)
    }
  }

  const handleDeleteAccount = async (requestId) => {
    setDeletingId(requestId)
    try {
      await deleteCustomerAccount(requestId)
      notifyPortalNotificationsUpdated()
      toast.success('Customer bank account deleted')
      await loadBankAndRequests(true)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete account')
    } finally {
      setDeletingId(null)
    }
  }

  const handlePublishCard = async (requestId, network) => {
    setBusyCardReqId(requestId)
    try {
      const card = await publishVirtualCard(requestId, network)
      notifyPortalNotificationsUpdated()
      toast.success(`Published unique ${card.network} card ending in ${card.cardNumber.slice(-4)}`)
      await loadBankAndRequests(true)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to publish virtual card')
    } finally {
      setBusyCardReqId(null)
    }
  }

  const handlePublishAllCards = async (requestIds, network) => {
    if (!requestIds?.length) return
    setPublishingAllCards(true)
    let issuedCount = 0
    try {
      for (const reqId of requestIds) {
        await publishVirtualCard(reqId, network)
        issuedCount += 1
      }
      notifyPortalNotificationsUpdated()
      toast.success(`Published ${issuedCount} unique ${network} virtual card${issuedCount === 1 ? '' : 's'}`)
      await loadBankAndRequests(true)
    } catch (err) {
      toast.error(err.response?.data?.message || `Published ${issuedCount} card(s) before an error occurred`)
      if (issuedCount > 0) await loadBankAndRequests(true)
    } finally {
      setPublishingAllCards(false)
    }
  }

  const handleToggleCardStatus = async (cardId, freeze) => {
    try {
      await toggleVirtualCardStatus(cardId, freeze)
      toast.success(freeze ? 'Virtual card frozen' : 'Virtual card activated')
      await loadBankAndRequests(true)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update card status')
    }
  }

  const handleRotateCardToken = async (cardId) => {
    setRotatingCardId(cardId)
    try {
      const updated = await rotateVirtualCardToken(cardId)
      toast.success(`Rotated card token — new ending ${updated.cardNumber.slice(-4)}`)
      await loadBankAndRequests(true)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to rotate card token')
    } finally {
      setRotatingCardId(null)
    }
  }

  const analytics = useMemo(() => {
    const total = requests.length
    const approved = requests.filter((r) => r.status === 'APPROVED').length
    const pending = requests.filter((r) => r.status === 'PENDING').length
    const rejected = requests.filter((r) => r.status === 'REJECTED').length
    return { total, approved, pending, rejected }
  }, [requests])

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f5f5f7]">
        <PortalHeader onRefresh={() => loadBankAndRequests(true)} refreshing={refreshing} />
        <BankingLoader
          title="Institution Workspace"
          subtitle="Loading bank profile and account records..."
        />
      </div>
    )
  }

  const needsOnboarding = !bank || bank.status === 'REJECTED'
  const isApproved = bank?.status === 'APPROVED'
  const pendingCount = requests.filter((r) => r.status === 'PENDING').length

  return (
    <div className="min-h-screen bg-[#f5f5f7] flex flex-col">
      <PortalHeader
        onToggleSidebar={() => setMobileMenuOpen((v) => !v)}
        onRefresh={() => loadBankAndRequests(true)}
        refreshing={refreshing}
      />

      {needsOnboarding ? (
        <main className="max-w-4xl w-full mx-auto px-4 sm:px-8 py-10 space-y-6">
          {bank?.status === 'REJECTED' && (
            <div className="bg-white rounded-[24px] p-5 shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.05] flex items-start gap-3.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#EF4444] mt-1.5 flex-shrink-0" />
              <div>
                <p className="text-sm font-semibold text-[#1D1D1F]">Previous Registration Rejected</p>
                <p className="text-sm text-[#6E6E73] mt-0.5">
                  {bank.rejectionReason || 'Please update your details and resubmit.'}
                </p>
              </div>
            </div>
          )}

          <div className="bg-white rounded-[28px] p-7 sm:p-9 shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.05]">
            <form onSubmit={handleRegisterBank} className="space-y-6">
              {/* Locked Organization Details from Sign Up */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#6E6E73] mb-1.5">
                    Organization Name
                  </label>
                  <input
                    type="text"
                    readOnly
                    disabled
                    className="w-full rounded-xl bg-[#F5F5F7] border border-transparent px-4 py-2.5 text-sm text-[#6E6E73] cursor-not-allowed"
                    value={user?.displayName || bankName}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#6E6E73] mb-1.5">
                    Organization Email
                  </label>
                  <input
                    type="email"
                    readOnly
                    disabled
                    className="w-full rounded-xl bg-[#F5F5F7] border border-transparent px-4 py-2.5 text-sm text-[#6E6E73] cursor-not-allowed"
                    value={user?.email || organizationEmail}
                  />
                </div>
              </div>

              {/* Address + Pincode + Auto-Detected Read-Only State/District/Taluk */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-8">
                  <label className="block text-xs font-medium text-[#6E6E73] mb-1.5">
                    Address <span className="text-[#FF3B30]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Street address"
                    className="w-full rounded-xl bg-[#F5F5F7] border border-transparent focus:bg-white focus:border-[#0071E3] focus:outline-none px-4 py-2.5 text-sm text-[#1D1D1F] transition-colors"
                    value={streetAddress}
                    onChange={(e) => setStreetAddress(e.target.value)}
                  />
                </div>
                <div className="md:col-span-4">
                  <label className="block text-xs font-medium text-[#6E6E73] mb-1.5">
                    Pincode <span className="text-[#FF3B30]">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      maxLength={6}
                      placeholder="6-digit pincode"
                      className="w-full rounded-xl bg-[#F5F5F7] border border-transparent focus:bg-white focus:border-[#0071E3] focus:outline-none px-4 py-2.5 text-sm text-[#1D1D1F] transition-colors"
                      value={bankPincode}
                      onChange={(e) => handleBankPincodeChange(e.target.value)}
                    />
                    {lookingUpBankPin && (
                      <span className="absolute right-3 top-1/2 -translate-y-1/2">
                        <Spinner size={14} />
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#6E6E73] mb-1.5">State</label>
                  <input
                    type="text"
                    readOnly
                    disabled
                    placeholder="State"
                    className="w-full rounded-xl bg-[#F5F5F7] border border-transparent px-4 py-2.5 text-sm text-[#6E6E73] cursor-not-allowed"
                    value={bankState}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#6E6E73] mb-1.5">District</label>
                  <input
                    type="text"
                    readOnly
                    disabled
                    placeholder="District"
                    className="w-full rounded-xl bg-[#F5F5F7] border border-transparent px-4 py-2.5 text-sm text-[#6E6E73] cursor-not-allowed"
                    value={bankDistrict}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#6E6E73] mb-1.5">Taluk</label>
                  <input
                    type="text"
                    readOnly
                    disabled
                    placeholder="Taluk"
                    className="w-full rounded-xl bg-[#F5F5F7] border border-transparent px-4 py-2.5 text-sm text-[#6E6E73] cursor-not-allowed"
                    value={bankTaluk}
                  />
                </div>
              </div>

              {/* Separate Geo-Tag Option */}
              <div className="px-4 py-3.5 rounded-2xl bg-[#F5F5F7] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-full border-[1.5px] border-[#1D1D1F]/70 text-[#1D1D1F] flex items-center justify-center flex-shrink-0">
                    <MapPin size={14} strokeWidth={2} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#1D1D1F]">Geo-Tag Location</p>
                    <p className="text-xs text-[#6E6E73] truncate">
                      {geoTag || 'No coordinates captured'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={capturingGeo}
                  onClick={handleCaptureGeoTag}
                  className="rounded-full bg-white hover:bg-[#E8E8ED] border border-black/[0.08] text-[#1D1D1F] text-xs font-medium px-4 py-2 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  {capturingGeo ? <Spinner size={13} /> : <MapPin size={13} strokeWidth={2} />}
                  <span>{geoTag ? 'Recapture Geo-Tag' : 'Capture Geo-Tag'}</span>
                </button>
              </div>

              {/* Separate Location Proof & Bank Logo Options (Full Width, No Wrapping) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <PhotoUploadField
                  label="Location Image Proof"
                  required
                  value={locationImageProof}
                  onChange={setLocationImageProof}
                />
                <PhotoUploadField
                  label="Bank Logo"
                  value={bankLogo}
                  onChange={setBankLogo}
                />
              </div>

              <div className="pt-2 flex justify-center">
                <button
                  type="submit"
                  disabled={submittingBank}
                  className="rounded-full bg-[#0071E3] hover:bg-[#0077ED] disabled:opacity-60 text-white text-sm font-medium py-2.5 px-7 inline-flex items-center gap-2 transition-colors shadow-sm"
                >
                  {submittingBank ? <Spinner size={15} color="white" /> : <Landmark size={15} />}
                  <span>{bank?.status === 'REJECTED' ? 'Resubmit Bank Details' : 'Submit Bank Details'}</span>
                </button>
              </div>
            </form>
          </div>
        </main>
      ) : (
        <div className="flex-1 flex relative">
          {mobileMenuOpen && (
            <div
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 z-30 bg-black/30 lg:hidden"
            />
          )}

          {/* Left Sidebar (Clean — no Institution box, no Refresh button) */}
          <aside
            className={`fixed lg:sticky top-12 left-0 z-30 h-[calc(100vh-3rem)] w-64 bg-[#f5f5f7] text-[#1d1d1f] border-r border-black/[0.08] flex flex-col transition-transform duration-200 flex-shrink-0 ${
              mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
            }`}
          >
            <div className="p-3 overflow-y-auto flex-1">
              <nav className="space-y-0.5">
                {SIDEBAR_ITEMS.map(({ id, label, icon: Icon }) => {
                  const isActive = activeNav === id
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setActiveNav(id)
                        setMobileMenuOpen(false)
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-[13px] transition-colors ${
                        isActive
                          ? 'bg-[#0071e3] text-white'
                          : 'text-[#1d1d1f] hover:bg-black/[0.05]'
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Icon size={17} strokeWidth={1.75} className="flex-shrink-0" />
                        <span className="truncate">{label}</span>
                      </span>
                      {id === 'request-approval' && pendingCount > 0 && (
                        <span className={`text-[11px] px-2 py-0.5 rounded-full ${isActive ? 'bg-white/20 text-white' : 'bg-[#0071e3] text-white'}`}>
                          {pendingCount}
                        </span>
                      )}
                      {id === 'mail' && mailUnreadCount > 0 && (
                        <span className={`text-[11px] px-2 py-0.5 rounded-full ${isActive ? 'bg-white/20 text-white' : 'bg-[#0071e3] text-white'}`}>
                          {mailUnreadCount}
                        </span>
                      )}
                    </button>
                  )
                })}
              </nav>
            </div>

            <div className="p-3 border-t border-black/[0.06]">
              <button
                type="button"
                onClick={logout}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] font-medium text-[#DC2626] hover:bg-[#FEF2F2] transition-colors"
              >
                <LogOut size={16} strokeWidth={1.85} className="flex-shrink-0" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>

          {/* Main Content Area (No Page Headings) */}
          <main
            className={
              activeNav === 'mail'
                ? 'flex-1 min-w-0 p-0'
                : 'flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-6 space-y-5'
            }
          >
            {bank.status === 'PENDING_APPROVAL' && (
              <div className="bg-white rounded-[24px] p-5 shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.05] flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-[#ECECEE] flex items-center justify-center flex-shrink-0">
                  <span className="w-7 h-7 rounded-full border-[1.5px] border-[#1D1D1F]/75 text-[#1D1D1F] flex items-center justify-center">
                    <Clock size={14} strokeWidth={2.1} />
                  </span>
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-[#1D1D1F]">
                    Awaiting Super Admin Approval
                  </h2>
                  <p className="text-xs text-[#6E6E73] mt-0.5">
                    You can review Home or update Settings. Creation Form, Request Approval, Accounts, and Virtual Cards unlock once approved.
                  </p>
                </div>
              </div>
            )}

            {/* 1. HOME (IOS / APPLE WIDGET LAYOUT) */}
            {activeNav === 'home' && (
              <div className="w-full space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  {[
                    { label: 'Total Applications', value: analytics.total, color: 'text-[#1D1D1F]' },
                    { label: 'Pending Approval', value: analytics.pending, color: 'text-[#B25000]' },
                    { label: 'Created Accounts', value: analytics.approved, color: 'text-[#1D7F3C]' },
                    { label: 'Published Virtual Cards', value: virtualCards.length, color: 'text-[#007AFF]' },
                  ].map((kpi) => (
                    <div
                      key={kpi.label}
                      className="bg-white rounded-[24px] p-5 shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.04]"
                    >
                      <p className="text-[12px] font-medium text-[#6E6E73]">{kpi.label}</p>
                      <p className={`text-[32px] font-semibold tracking-[-0.02em] tabular-nums mt-2 ${kpi.color}`}>
                        {kpi.value}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="bg-white rounded-[28px] p-6 sm:p-7 shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.04] space-y-5">
                  <div className="flex items-center justify-between gap-3 pb-4 border-b border-black/[0.06]">
                    <div className="flex items-center gap-3 min-w-0">
                      {bank.bankLogo ? (
                        <img
                          src={bank.bankLogo}
                          alt={`${bank.bankName} Logo`}
                          className="w-11 h-11 rounded-full object-cover shadow-sm border border-black/[0.08] flex-shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-full bg-[#F5F5F7] flex items-center justify-center text-[#86868B] flex-shrink-0">
                          <Landmark size={18} />
                        </div>
                      )}
                      <div className="min-w-0">
                        <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-[#1D1D1F] truncate">
                          Institution Details
                        </h2>
                        <p className="text-[12px] text-[#6E6E73] truncate">
                          {bank.bankName}
                        </p>
                      </div>
                    </div>
                    <StatusTag status={bank.status} />
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                    <div className="lg:col-span-7 flex flex-col justify-between gap-5">
                      <div className="rounded-2xl bg-[#F5F5F7] divide-y divide-black/[0.06] overflow-hidden">
                        <div className="px-4 py-3.5 flex items-center justify-between gap-4 text-[13px]">
                          <span className="text-[#6E6E73]">Organization Name</span>
                          <span className="font-semibold text-[#1D1D1F] text-right">
                            {bank.bankName || '—'}
                          </span>
                        </div>
                        <div className="px-4 py-3.5 flex items-center justify-between gap-4 text-[13px]">
                          <span className="text-[#6E6E73]">Organization Email</span>
                          <span className="font-medium text-[#007AFF] text-right">
                            {bank.organizationEmail || '—'}
                          </span>
                        </div>
                        <div className="px-4 py-3.5 space-y-1 text-[13px]">
                          <p className="text-[#6E6E73]">Registered Address</p>
                          <p className="font-medium text-[#1D1D1F] leading-relaxed">
                            {bank.address || '—'}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setActiveNav('settings')}
                          className="rounded-full bg-[#ECECEE] hover:bg-[#E2E2E6] text-[#1D1D1F] text-[13px] font-medium px-5 py-2.5 inline-flex items-center gap-1.5 transition-colors"
                        >
                          <span>Update Details &amp; Image</span>
                          <span aria-hidden="true">→</span>
                        </button>
                        {isApproved && (
                          <button
                            type="button"
                            onClick={() => setActiveNav('account-creation')}
                            className="rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-[13px] font-medium px-5 py-2.5 inline-flex items-center gap-1.5 shadow-sm transition-colors"
                          >
                            <span>Create Customer Account</span>
                            <span aria-hidden="true">→</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="lg:col-span-5 flex flex-col justify-between gap-4">
                      <div>
                        <p className="text-[12px] font-medium text-[#6E6E73] mb-2">
                          Location Image Proof
                        </p>
                        {bank.locationImageProof ? (
                          <img
                            src={bank.locationImageProof}
                            alt={bank.bankName}
                            className="w-full h-44 object-cover rounded-2xl border border-black/[0.06]"
                          />
                        ) : (
                          <div className="h-44 rounded-2xl border border-dashed border-black/15 bg-[#F5F5F7]/60 flex items-center justify-center text-[12px] text-[#86868B]">
                            No location image uploaded
                          </div>
                        )}
                      </div>

                      <div className="rounded-2xl bg-[#F5F5F7] px-4 py-3 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-[12px] font-medium text-[#1D1D1F]">Bank Logo</p>
                          <p className="text-[11px] text-[#6E6E73]">
                            {bank.bankLogo ? 'Active institution badge' : 'Upload in Settings'}
                          </p>
                        </div>
                        {bank.bankLogo ? (
                          <img
                            src={bank.bankLogo}
                            alt={`${bank.bankName} Logo`}
                            className="w-12 h-12 rounded-full object-cover shadow-sm border border-black/[0.08] flex-shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-full border border-dashed border-black/15 bg-white flex items-center justify-center text-[10px] text-[#86868B] flex-shrink-0">
                            No Logo
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom Row: Quick Workspace Actions + Recent Account Applications */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                  <div className="lg:col-span-5 bg-white rounded-[28px] p-6 shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.04] flex flex-col justify-between gap-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-[16px] font-semibold tracking-[-0.015em] text-[#1D1D1F]">
                        Quick Actions
                      </h3>
                      <span className="text-[12px] text-[#86868B]">Workspace</span>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      {[
                        {
                          id: 'creation-form',
                          label: 'Creation Form',
                          meta: `${fields.length} fields`,
                          icon: FileText,
                        },
                        {
                          id: 'request-approval',
                          label: 'Request Approval',
                          meta: `${analytics.pending} pending`,
                          icon: ClipboardCheck,
                        },
                        {
                          id: 'account-creation',
                          label: 'Account Creation',
                          meta: 'Manual KYC',
                          icon: UserPlus,
                        },
                        {
                          id: 'customers-details',
                          label: 'Customer Details',
                          meta: `${analytics.approved} active`,
                          icon: Users,
                        },
                        {
                          id: 'virtual-cards',
                          label: 'Virtual Cards',
                          meta: `${virtualCards.length} issued`,
                          icon: CreditCard,
                        },
                        {
                          id: 'mail',
                          label: 'Mails',
                          meta: `${mailUnreadCount} unread`,
                          icon: Mail,
                        },
                      ].map((item) => {
                        const ItemIcon = item.icon
                        const locked = !isApproved && !['home', 'mail', 'settings'].includes(item.id)
                        return (
                          <button
                            key={item.id}
                            type="button"
                            disabled={locked}
                            onClick={() => setActiveNav(item.id)}
                            className="text-left p-3.5 rounded-2xl bg-[#F5F5F7] hover:bg-[#ECECEE] disabled:opacity-50 disabled:cursor-not-allowed transition-colors space-y-1.5"
                          >
                            <div className="flex items-center justify-between">
                              <span className="w-8 h-8 rounded-full bg-white text-[#007AFF] flex items-center justify-center shadow-sm">
                                <ItemIcon size={15} />
                              </span>
                              <span className="text-[11px] font-medium text-[#6E6E73] tabular-nums">
                                {item.meta}
                              </span>
                            </div>
                            <p className="text-[13px] font-semibold text-[#1D1D1F] truncate">
                              {item.label}
                            </p>
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <div className="lg:col-span-7 bg-white rounded-[28px] p-6 shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.04] flex flex-col justify-between gap-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-[16px] font-semibold tracking-[-0.015em] text-[#1D1D1F]">
                          Recent Account Applications
                        </h3>
                        <p className="text-[12px] text-[#6E6E73] mt-0.5">
                          Latest customer onboarding requests and issued accounts
                        </p>
                      </div>
                      {isApproved && (
                        <button
                          type="button"
                          onClick={() => setActiveNav('request-approval')}
                          className="text-[12px] font-medium text-[#007AFF] hover:underline"
                        >
                          View All →
                        </button>
                      )}
                    </div>

                    {requests.length === 0 ? (
                      <div className="flex-1 rounded-2xl bg-[#F5F5F7] p-8 flex flex-col items-center justify-center text-center space-y-2">
                        <Users size={24} className="text-[#86868B]" />
                        <p className="text-[14px] font-semibold text-[#1D1D1F]">
                          No account applications yet
                        </p>
                        <p className="text-[12px] text-[#6E6E73] max-w-sm">
                          Customer requests submitted through your Creation Form or manual accounts will appear here.
                        </p>
                      </div>
                    ) : (
                      <div className="rounded-2xl bg-[#F5F5F7] divide-y divide-black/[0.06] overflow-hidden">
                        {requests.slice(0, 5).map((req) => (
                          <div
                            key={req.id}
                            className="px-4 py-3 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-[13px] font-semibold text-[#1D1D1F] truncate">
                                {req.customerName}
                              </p>
                              <p className="text-[11px] text-[#6E6E73] truncate tabular-nums">
                                {req.accountNumber ? `A/C: ${req.accountNumber} • ` : ''}
                                {req.customerEmail}
                              </p>
                            </div>
                            <div className="flex items-center gap-2.5 flex-shrink-0">
                              <StatusTag status={req.status} />
                              {isApproved && (
                                <button
                                  type="button"
                                  onClick={() => setActiveNav('request-approval')}
                                  className="px-3 py-1 rounded-full bg-white hover:bg-[#ECECEE] text-[11px] font-medium text-[#1D1D1F] shadow-sm transition-colors"
                                >
                                  Review
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Locked Gate for Unapproved Banks */}
            {!isApproved && !['home', 'mail', 'settings'].includes(activeNav) && (
              <div className="bg-white rounded-[24px] p-10 shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.05] text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-[#ECECEE] flex items-center justify-center mx-auto">
                  <span className="w-8 h-8 rounded-full border-[1.5px] border-[#1D1D1F]/75 text-[#1D1D1F] flex items-center justify-center">
                    <Lock size={15} strokeWidth={2.1} />
                  </span>
                </div>
                <h2 className="text-lg font-semibold text-[#1D1D1F]">Pending Super Admin Validation</h2>
                <p className="text-sm text-[#6E6E73] max-w-md mx-auto">
                  This module unlocks automatically once Super Admin approves your institution profile.
                </p>
              </div>
            )}

            {/* 2. CREATION FORM */}
            {isApproved && activeNav === 'creation-form' && (
              <BankCreationFormView
                fields={fields}
                setFields={setFields}
                defaultTemplate={DEFAULT_KYC_TEMPLATE}
                savingSchema={savingSchema}
                onSaveSchema={handleSaveFormSchema}
              />
            )}

            {/* 3. REQUEST APPROVAL */}
            {isApproved && activeNav === 'request-approval' && (
              <BankRequestApprovalView
                requests={requests}
                reqFilter={reqFilter}
                setReqFilter={setReqFilter}
                onApproveAndMoveToCards={handleApproveAndMoveToCards}
                onRejectWithIssue={handleRejectWithIssue}
                busyId={reviewingId}
              />
            )}

            {/* 4. ACCOUNT CREATION */}
            {isApproved && activeNav === 'account-creation' && (
              <BankAccountCreationView
                form={directForm}
                setForm={setDirectForm}
                creating={creatingDirect}
                onSubmit={handleDirectAccountCreate}
              />
            )}

            {/* 5. ACCOUNT DELETION */}
            {isApproved && activeNav === 'account-deletion' && (
              <BankAccountDeletionView
                requests={requests}
                onDeleteAccount={handleDeleteAccount}
                deletingId={deletingId}
              />
            )}

            {/* 6. CUSTOMERS ACCOUNT DETAILS */}
            {isApproved && activeNav === 'customers-details' && (
              <BankCustomersAccountDetailsView
                requests={requests}
                virtualCards={virtualCards}
              />
            )}

            {/* 7. VIRTUAL CARD / PUBLISH */}
            {isApproved && activeNav === 'virtual-card' && (
              <BankVirtualCardPublishView
                bank={bank}
                requests={requests}
                virtualCards={virtualCards}
                onPublishCard={handlePublishCard}
                onPublishAllCards={handlePublishAllCards}
                onToggleCardStatus={handleToggleCardStatus}
                onRotateCard={handleRotateCardToken}
                busyCardReqId={busyCardReqId}
                publishingAllCards={publishingAllCards}
                rotatingCardId={rotatingCardId}
              />
            )}

            {/* 8. PASSBOOK LEDGER */}
            {isApproved && activeNav === 'passbook' && (
              <BankPassbookLedgerView bank={bank} />
            )}

            {/* 9. MAILS */}
            {activeNav === 'mail' && (
              <MailWorkspace onUnreadChange={setMailUnreadCount} />
            )}

            {/* 9. SETTINGS (APPLE GROUPED LIST) */}
            {activeNav === 'settings' && (
              <div className="mx-auto space-y-7 max-w-5xl">
                {/* Group 1: Large Bank Logo (Left) + Institution Summary List (Right) */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between px-1">
                    <p className="text-xs font-semibold text-[#6E6E73]">
                      Institution Summary
                    </p>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          if (editingSettings && bank) {
                            setBankName(bank.bankName || '')
                            setOrganizationEmail(bank.organizationEmail || '')
                            setAddress(bank.address || '')
                            setLocationImageProof(bank.locationImageProof || '')
                            setBankLogo(bank.bankLogo || '')
                          }
                          setEditingSettings((v) => !v)
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#0071E3] hover:underline"
                      >
                        {editingSettings ? <X size={13} /> : <Pencil size={12} />}
                        <span>{editingSettings ? 'Cancel' : 'Edit'}</span>
                      </button>
                      <span className="text-black/15">|</span>
                      <button
                        type="button"
                        onClick={() => setActiveNav('home')}
                        className="text-xs font-semibold text-[#0071E3] hover:underline"
                      >
                        View Home
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                    {/* Left: Large Rounded Bank Logo (no square box container) */}
                    <div className="lg:col-span-4 flex flex-col items-center justify-center gap-3 py-2">
                      {bank?.bankLogo || bankLogo ? (
                        <img
                          src={bank?.bankLogo || bankLogo}
                          alt={`${bank?.bankName || bankName} Logo`}
                          className="w-44 h-44 rounded-full object-cover shadow-[0_8px_28px_rgba(0,0,0,0.12)] border border-black/[0.08]"
                        />
                      ) : (
                        <div className="w-44 h-44 rounded-full border border-dashed border-black/15 flex flex-col items-center justify-center text-xs text-[#86868B] gap-1.5">
                          <Landmark size={28} className="text-[#86868B]" />
                          <span>No Bank Logo</span>
                        </div>
                      )}
                      <p className="text-xs font-semibold text-[#6E6E73] text-center">
                        Bank Logo
                      </p>
                    </div>

                    {/* Right: Institution Summary List */}
                    <div className="lg:col-span-8 bg-white rounded-[24px] shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.04] divide-y divide-black/[0.06] overflow-hidden flex flex-col justify-center">
                      <div className="px-6 py-4 flex items-center justify-between gap-4 text-sm">
                        <span className="text-[#6E6E73]">Organization Name</span>
                        <span className="font-semibold text-[#1D1D1F]">{bank?.bankName || bankName || '—'}</span>
                      </div>
                      <div className="px-6 py-4 flex items-center justify-between gap-4 text-sm">
                        <span className="text-[#6E6E73]">Organization Email</span>
                        <span className="font-medium text-[#0071E3]">{bank?.organizationEmail || organizationEmail || '—'}</span>
                      </div>
                      <div className="px-6 py-4 flex items-center justify-between gap-4 text-sm">
                        <span className="text-[#6E6E73]">Validation Status</span>
                        <StatusTag status={bank?.status || 'PENDING_APPROVAL'} />
                      </div>
                      <div className="px-6 py-4 flex items-center justify-between gap-4 text-sm">
                        <span className="text-[#6E6E73]">Created Customer Accounts</span>
                        <span className="font-semibold text-[#1D1D1F] tabular-nums">{analytics.approved}</span>
                      </div>
                      <div className="px-6 py-4 flex items-center justify-between gap-4 text-sm">
                        <span className="text-[#6E6E73]">Published Virtual Cards</span>
                        <span className="font-semibold text-[#1D1D1F] tabular-nums">{virtualCards.length}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Group 2: Institution Details & Proof */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between px-1">
                    <p className="text-xs font-semibold text-[#6E6E73]">
                      Institution Details &amp; Proof
                    </p>
                  </div>

                  <form
                    onSubmit={handleSaveSettings}
                    className="bg-white rounded-[24px] shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.04] divide-y divide-black/[0.06] overflow-hidden"
                  >
                    <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-[#1D1D1F]">Bank / Institution Name</p>
                        <p className="text-xs text-[#6E6E73] mt-0.5">
                          Official organization name displayed to customers.
                        </p>
                      </div>
                      <input
                        type="text"
                        required
                        disabled={!editingSettings}
                        className="rounded-full bg-[#F5F5F7] border border-transparent focus:bg-white focus:border-[#0071E3] focus:outline-none disabled:opacity-75 disabled:cursor-not-allowed px-4 py-2 text-xs font-medium text-[#1D1D1F] w-full sm:w-72"
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                      />
                    </div>

                    <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-[#1D1D1F]">Organization Email</p>
                        <p className="text-xs text-[#6E6E73] mt-0.5">
                          Official contact email used for institution verification.
                        </p>
                      </div>
                      <input
                        type="email"
                        required
                        disabled={!editingSettings}
                        className="rounded-full bg-[#F5F5F7] border border-transparent focus:bg-white focus:border-[#0071E3] focus:outline-none disabled:opacity-75 disabled:cursor-not-allowed px-4 py-2 text-xs font-medium text-[#1D1D1F] w-full sm:w-72"
                        value={organizationEmail}
                        onChange={(e) => setOrganizationEmail(e.target.value)}
                      />
                    </div>

                    <div className="px-6 py-4 space-y-2.5">
                      <div>
                        <p className="text-sm font-semibold text-[#1D1D1F]">Registered Address</p>
                        <p className="text-xs text-[#6E6E73] mt-0.5">
                          Headquarters or branch address with pincode and geo-tag.
                        </p>
                      </div>
                      <textarea
                        required
                        rows={2}
                        disabled={!editingSettings}
                        className="w-full rounded-2xl bg-[#F5F5F7] border border-transparent focus:bg-white focus:border-[#0071E3] focus:outline-none disabled:opacity-75 disabled:cursor-not-allowed px-4 py-2.5 text-xs font-medium text-[#1D1D1F]"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                      />
                    </div>

                    <div className="px-6 py-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                      {editingSettings ? (
                        <>
                          <PhotoUploadField
                            label="Location Image Proof"
                            required
                            value={locationImageProof}
                            onChange={setLocationImageProof}
                          />
                          <PhotoUploadField
                            label="Bank Logo"
                            value={bankLogo}
                            onChange={setBankLogo}
                          />
                        </>
                      ) : (
                        <>
                          <div>
                            <p className="text-xs font-semibold text-[#6E6E73] mb-2">Location Image Proof</p>
                            {locationImageProof ? (
                              <img
                                src={locationImageProof}
                                alt="Location proof"
                                className="w-full h-36 object-cover rounded-2xl border border-black/[0.06]"
                              />
                            ) : (
                              <div className="h-36 rounded-2xl border border-dashed border-black/15 flex items-center justify-center text-xs text-[#86868B]">
                                No location image uploaded
                              </div>
                            )}
                          </div>
                          <div className="flex flex-col items-center">
                            <p className="text-xs font-semibold text-[#6E6E73] mb-2 text-center">Bank Logo</p>
                            {bankLogo ? (
                              <img
                                src={bankLogo}
                                alt="Bank Logo"
                                className="w-36 h-36 rounded-full object-cover shadow-sm border border-black/[0.08]"
                              />
                            ) : (
                              <div className="w-36 h-36 rounded-full border border-dashed border-black/15 flex items-center justify-center text-xs text-[#86868B]">
                                No bank logo uploaded
                              </div>
                            )}
                          </div>
                        </>
                      )}
                    </div>

                    {editingSettings && (
                      <div className="px-6 py-4 bg-[#F5F5F7]/50 flex items-center justify-end gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            if (bank) {
                              setBankName(bank.bankName || '')
                              setOrganizationEmail(bank.organizationEmail || '')
                              setAddress(bank.address || '')
                              setLocationImageProof(bank.locationImageProof || '')
                              setBankLogo(bank.bankLogo || '')
                            }
                            setEditingSettings(false)
                          }}
                          className="rounded-full bg-[#ECECEE] hover:bg-[#E2E2E7] text-[#1D1D1F] text-xs font-semibold px-5 py-2.5 transition-colors"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={savingSettings}
                          className="rounded-full bg-[#0071E3] hover:bg-[#0077ED] disabled:opacity-60 text-white text-xs font-semibold px-6 py-2.5 inline-flex items-center gap-2 transition-colors"
                        >
                          {savingSettings ? <Spinner size={14} color="white" /> : <Save size={14} />}
                          <span>Save Institution Details</span>
                        </button>
                      </div>
                    )}
                  </form>
                </div>
              </div>
            )}
          </main>
        </div>
      )}
    </div>
  )
}
