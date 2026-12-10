import client from './client'

export const getMailContacts = () =>
  client.get('/api/mail/contacts').then((r) => r.data)

export const getMailList = (folder = 'INBOX', q = '') =>
  client
    .get('/api/mail', { params: { folder, ...(q ? { q } : {}) } })
    .then((r) => r.data)

export const getMailThread = (id) =>
  client.get(`/api/mail/${id}/thread`).then((r) => r.data)

export const sendPortalMail = (payload) =>
  client.post('/api/mail', payload).then((r) => r.data)

export const markMailRead = (id, read = true) =>
  client.post(`/api/mail/${id}/read`, { read }).then((r) => r.data)

export const toggleMailStar = (id) =>
  client.post(`/api/mail/${id}/star`).then((r) => r.data)

export const setMailTrash = (id, trashed = true) =>
  client.post(`/api/mail/${id}/trash`, { trashed }).then((r) => r.data)

export const deleteMailForever = (id) =>
  client.delete(`/api/mail/${id}`).then((r) => r.data)
