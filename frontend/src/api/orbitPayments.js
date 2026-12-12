import client from './client'

export const getOrbitContext = () =>
  client.get('/api/orbit-payments/my-context').then((r) => r.data)

export const startOrbitSession = ({ sessionKey, phoneNumber, autoKickoff = false } = {}) =>
  client
    .post('/api/orbit-payments/sessions', { sessionKey, phoneNumber, autoKickoff })
    .then((r) => r.data)

export const getOrbitSession = (sessionKey) =>
  client.get(`/api/orbit-payments/sessions/${sessionKey}`).then((r) => r.data)

export const sendOrbitSmsMessage = (sessionKey, message, phoneNumber) =>
  client
    .post(`/api/orbit-payments/sessions/${sessionKey}/messages`, { message, phoneNumber })
    .then((r) => r.data)

export const sendOrbitSmsWebhook = (from, body) =>
  client.post('/api/orbit-payments/sms/webhook', { from, body }).then((r) => r.data)
