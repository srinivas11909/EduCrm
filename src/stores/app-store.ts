'use client'

import { create } from 'zustand'

export interface Notification {
  id: string
  title: string
  message: string
  type: 'info' | 'warning' | 'error' | 'success'
  read: boolean
  createdAt: string
  link?: string
}

interface AppState {
  activeModule: string
  sidebarOpen: boolean
  notifications: Notification[]
  unreadCount: number
  searchQuery: string
  setActiveModule: (module: string) => void
  toggleSidebar: () => void
  setSidebarOpen: (open: boolean) => void
  setNotifications: (notifications: Notification[]) => void
  addNotification: (notification: Notification) => void
  markAsRead: (id: string) => void
  markAllAsRead: () => void
  setSearchQuery: (query: string) => void
}

export const useAppStore = create<AppState>((set) => ({
  activeModule: 'dashboard',
  sidebarOpen: false,
  notifications: [
    {
      id: '1',
      title: 'New Lead Assigned',
      message: 'A new lead has been assigned to you: Priya Sharma',
      type: 'info',
      read: false,
      createdAt: new Date(Date.now() - 1000 * 60 * 5).toISOString(),
    },
    {
      id: '2',
      title: 'Application Deadline',
      message: 'University of Melbourne application deadline is in 2 days',
      type: 'warning',
      read: false,
      createdAt: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
    },
    {
      id: '3',
      title: 'Document Verified',
      message: 'Transcript for Rahul Kumar has been verified successfully',
      type: 'success',
      read: true,
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
    },
    {
      id: '4',
      title: 'Payment Received',
      message: 'Commission payment of $2,400 received from University of Toronto',
      type: 'success',
      read: true,
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
    },
  ],
  unreadCount: 2,
  searchQuery: '',

  setActiveModule: (module) => set({ activeModule: module, searchQuery: '' }),

  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),

  setSidebarOpen: (open) => set({ sidebarOpen: open }),

  setNotifications: (notifications) =>
    set({
      notifications,
      unreadCount: notifications.filter((n) => !n.read).length,
    }),

  addNotification: (notification) =>
    set((state) => ({
      notifications: [notification, ...state.notifications],
      unreadCount: state.unreadCount + 1,
    })),

  markAsRead: (id) =>
    set((state) => {
      const notifications = state.notifications.map((n) =>
        n.id === id ? { ...n, read: true } : n
      )
      return {
        notifications,
        unreadCount: notifications.filter((n) => !n.read).length,
      }
    }),

  markAllAsRead: () =>
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, read: true })),
      unreadCount: 0,
    })),

  setSearchQuery: (query) => set({ searchQuery: query }),
}))
