import client from './client'

export const getNotifications = (page = 0, size = 20) =>
  client.get('/api/notifications', { params: { page, size } }).then((r) => r.data)

export const getUnreadCount = () =>
  client.get('/api/notifications/unread-count').then((r) => r.data)

export const markNotificationRead = (id) =>
  client.post(`/api/notifications/${id}/read`).then((r) => r.data)

export const markAllNotificationsRead = () =>
  client.post('/api/notifications/read-all').then((r) => r.data)

export function notifyPortalNotificationsUpdated() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('orbitpay:notifications-updated'))
  }
}
