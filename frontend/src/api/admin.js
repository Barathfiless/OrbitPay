import client from './client'

export const getBankApplications = (status) =>
  client
    .get('/api/admin/banks', { params: status ? { status } : {} })
    .then((r) => r.data)

export const reviewBankApplication = (id, approved, rejectionReason = '') =>
  client
    .post(`/api/admin/banks/${id}/review`, { approved, rejectionReason })
    .then((r) => r.data)

export const getRegisteredBanks = () =>
  client.get('/api/admin/registered-banks').then((r) => r.data)

export const setBankServerPaused = (id, paused) =>
  client.post(`/api/admin/banks/${id}/pause`, { paused }).then((r) => r.data)

export const terminateBank = (id, reason = '') =>
  client.post(`/api/admin/banks/${id}/terminate`, { reason }).then((r) => r.data)

export const unterminateBank = (id) =>
  client.post(`/api/admin/banks/${id}/unterminate`).then((r) => r.data)

export const deleteBank = (id) =>
  client.delete(`/api/admin/banks/${id}`).then((r) => r.data)

export const getAdminCustomers = () =>
  client.get('/api/admin/customers').then((r) => r.data)

export const freezeOrUnfreezeCustomer = (userId, freeze, reason = '', days = null) =>
  client
    .post(`/api/admin/customers/${userId}/freeze`, { freeze, reason, days })
    .then((r) => r.data)

export const terminateCustomer = (userId, reason = '') =>
  client.post(`/api/admin/customers/${userId}/terminate`, { reason }).then((r) => r.data)

export const unterminateCustomer = (userId) =>
  client.post(`/api/admin/customers/${userId}/unterminate`).then((r) => r.data)

export const deleteCustomer = (userId) =>
  client.delete(`/api/admin/customers/${userId}`).then((r) => r.data)

export const getAdminSettings = () =>
  client.get('/api/admin/settings').then((r) => r.data)

export const updateAdminSettings = (settings) =>
  client.put('/api/admin/settings', settings).then((r) => r.data)

export const getAdminProfile = () =>
  client.get('/api/users/me').then((r) => r.data)

export const updateAdminProfile = (data) =>
  client.patch('/api/users/me', data).then((r) => r.data)

export const changeAdminPassword = (oldPassword, newPassword) =>
  client.post('/api/users/me/password', { oldPassword, newPassword }).then((r) => r.data)
