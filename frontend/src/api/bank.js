import client from './client'

export const getMyBank = () =>
  client.get('/api/bank/me').then((r) => r.data)

export const registerBank = (data) =>
  client.post('/api/bank/register', data).then((r) => r.data)

export const updateBankSettings = (data) =>
  client.put('/api/bank/me', data).then((r) => r.data)

export const updateFormSchema = (fields) =>
  client.put('/api/bank/form-schema', { fields }).then((r) => r.data)

export const getBankAccountRequests = (status) =>
  client
    .get('/api/bank/account-requests', { params: status ? { status } : {} })
    .then((r) => r.data)

export const reviewAccountRequest = (id, approved, rejectionReason = '') =>
  client
    .post(`/api/bank/account-requests/${id}/review`, { approved, rejectionReason })
    .then((r) => r.data)

export const createCustomerAccountDirectly = (data) =>
  client.post('/api/bank/accounts/create', data).then((r) => r.data)

export const deleteCustomerAccount = (requestId) =>
  client.delete(`/api/bank/accounts/${requestId}`).then((r) => r.data)

export const getBankVirtualCards = () =>
  client.get('/api/bank/virtual-cards').then((r) => r.data)

export const publishVirtualCard = (requestId, network = 'RUPAY') =>
  client
    .post(`/api/bank/virtual-cards/${requestId}/publish`, { network })
    .then((r) => r.data)

export const toggleVirtualCardStatus = (cardId, freeze) =>
  client
    .post(`/api/bank/virtual-cards/${cardId}/status`, { freeze })
    .then((r) => r.data)

export const rotateVirtualCardToken = (cardId) =>
  client.post(`/api/bank/virtual-cards/${cardId}/rotate`).then((r) => r.data)

export const getBankCustomerPassbook = (accountNumber, phoneNumber) =>
  client
    .get('/api/bank/passbook', { params: { accountNumber, phoneNumber } })
    .then((r) => r.data)
