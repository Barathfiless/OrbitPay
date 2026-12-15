import client from './client'

export const getApprovedBanks = () =>
  client.get('/api/customer/banks').then((r) => r.data)

export const applyForBankAccount = (bankId, formData) =>
  client
    .post(`/api/customer/banks/${bankId}/apply`, { formData })
    .then((r) => r.data)

export const getMyBankRequests = () =>
  client.get('/api/customer/banks/my-requests').then((r) => r.data)

export const getMyVirtualCards = () =>
  client.get('/api/customer/banks/virtual-cards').then((r) => r.data)

export const getMyWallet = () =>
  client.get('/api/accounts/me').then((r) => r.data)

export const addTestFunds = (amountMinor) =>
  client
    .post('/api/wallet/add-funds', amountMinor ? { amountMinor } : {})
    .then((r) => r.data)

export const getLedgerStatement = (page = 0, size = 30) =>
  client.get('/api/accounts/me/ledger', { params: { page, size } }).then((r) => r.data)

export const exportLedgerCsv = () =>
  client.get('/api/accounts/me/ledger/export', { responseType: 'blob' }).then((r) => r.data)

export const sendMoney = (data, idempotencyKey) =>
  client
    .post('/api/transfers', data, {
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {},
    })
    .then((r) => r.data)

export const getTransfers = (params = {}) =>
  client.get('/api/transfers', { params }).then((r) => r.data)

export const lookupUser = (paymentId) =>
  client.get('/api/users/lookup', { params: { paymentId } }).then((r) => r.data)

export const getMyProfile = () =>
  client.get('/api/users/me').then((r) => r.data)

export const updateMyProfile = (data) =>
  client.patch('/api/users/me', data).then((r) => r.data)

export const setUserPin = (pin, oldPin = null) =>
  client
    .post('/api/users/me/pin', oldPin ? { pin, oldPin } : { pin })
    .then((r) => r.data)

export const setSecurityPin = (pin, oldPin = null) =>
  client
    .post('/api/users/me/security-pin', oldPin ? { pin, oldPin } : { pin })
    .then((r) => r.data)

export const verifySecurityPin = (pin) =>
  client.post('/api/users/me/security-pin/verify', { pin }).then((r) => r.data)

export const setAtmPin = (pin, oldPin = null) =>
  client
    .post('/api/users/me/atm-pin', oldPin ? { pin, oldPin } : { pin })
    .then((r) => r.data)

export const changePassword = (oldPassword, newPassword) =>
  client
    .post('/api/users/me/password', { oldPassword, newPassword })
    .then((r) => r.data)

// ─── UPI & OPay-Style Chats / Payments ───────────────────────────────────────

export const getMyUpiProfile = () =>
  client.get('/api/upi/me').then((r) => r.data)

export const getUpiBanks = () =>
  client.get('/api/upi/banks').then((r) => r.data)

export const setupUpi = (bankId, phoneNumber) =>
  client.post('/api/upi/setup', { bankId, phoneNumber }).then((r) => r.data)

export const resolveUpiRecipient = (query) =>
  client.get('/api/upi/resolve', { params: { query } }).then((r) => r.data)

export const getUpiContacts = () =>
  client.get('/api/upi/contacts').then((r) => r.data)

export const getUpiConversation = (peerUserId) =>
  client.get(`/api/upi/chats/${peerUserId}`).then((r) => r.data)

export const sendUpiChatText = (peerUserId, text) =>
  client.post('/api/upi/chats', { peerUserId, text }).then((r) => r.data)

export const payViaUpi = (data, idempotencyKey) =>
  client
    .post('/api/upi/pay', data, {
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {},
    })
    .then((r) => r.data)

export const requestViaUpi = (data) =>
  client.post('/api/upi/request', data).then((r) => r.data)

export const approveMoneyRequest = (id, pin, idempotencyKey) =>
  client
    .post(
      `/api/requests/${id}/approve`,
      { pin },
      { headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {} }
    )
    .then((r) => r.data)

export const declineMoneyRequest = (id) =>
  client.post(`/api/requests/${id}/decline`).then((r) => r.data)
