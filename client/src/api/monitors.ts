// API client for monitor operations
const API_BASE_URL = `${import.meta.env.VITE_API_BASE_URL || 'http://localhost:3002'}/api`

/** The settings a user picks when creating or editing a monitor. */
export interface MonitorSettings {
  frequency: {
    value: number
    unit: 'minutes' | 'hours' | 'days'
  }
  duration: {
    type: 'forever' | 'until_date' | 'first_change'
    endDate?: string
  }
  alertsEnabled: boolean
}

export interface Monitor extends Omit<MonitorSettings, 'duration'> {
  duration?: MonitorSettings['duration']
  _id: string
  userId: string
  websiteName: string
  targetType: string
  url: string
  selector?: string | null
  status: 'active' | 'paused' | 'error'
  lastChecked: string
  hasChanged: boolean
  nextCheckAt: string
  createdAt: string
  updatedAt: string
}

export interface CreateMonitorData {
  websiteName: string
  targetType: string
  url: string
  selector?: string
  frequency?: {
    value: number
    unit: 'minutes' | 'hours'
  }
}

export interface UpdateMonitorData extends Partial<MonitorSettings> {
  websiteName?: string
  status?: 'active' | 'paused'
}

// Helper to make authenticated requests
async function fetchWithAuth(url: string, options: RequestInit = {}) {
  const response = await fetch(url, {
    ...options,
    credentials: 'include', // Send cookies with request
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  })

  if (!response.ok) {
    if (response.status === 401) {
      // Redirect to login if unauthorized
      window.location.href = '/login'
      throw new Error('Unauthorized')
    }
    const error = await response.json().catch(() => ({ error: 'Request failed' }))
    throw new Error(error.error || 'Request failed')
  }

  return response
}

export const monitorApi = {
  // Get all monitors for current user
  async getMonitors(): Promise<Monitor[]> {
    const response = await fetchWithAuth(`${API_BASE_URL}/monitors`)
    return response.json()
  },

  // Create a new monitor
  async createMonitor(data: CreateMonitorData): Promise<Monitor> {
    const response = await fetchWithAuth(`${API_BASE_URL}/monitors/create`, {
      method: 'POST',
      body: JSON.stringify(data),
    })
    return response.json()
  },

  // Get single monitor by ID
  async getMonitor(id: string): Promise<Monitor> {
    const response = await fetchWithAuth(`${API_BASE_URL}/monitors/${id}`)
    return response.json()
  },

  // Update monitor
  async updateMonitor(id: string, data: UpdateMonitorData): Promise<Monitor> {
    const response = await fetchWithAuth(`${API_BASE_URL}/monitors/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
    return response.json()
  },

  // Ask for a check to run soon. Resolves once it's queued, not once it's done.
  async checkMonitor(id: string): Promise<Monitor> {
    const response = await fetchWithAuth(`${API_BASE_URL}/monitors/${id}/check`, { method: 'POST' })
    return response.json()
  },

  // Delete monitor
  async deleteMonitor(id: string): Promise<void> {
    await fetchWithAuth(`${API_BASE_URL}/monitors/${id}`, {
      method: 'DELETE',
    })
  },
}
