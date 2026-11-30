import { onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'

const ACTIVITY_EVENTS = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart']
const STORAGE_KEY = 'sipanda_last_activity'
const CHANNEL_NAME = 'sipanda_auth_sync'

export function useIdleLogout(supabase, options = {}) {
  const router = useRouter()
  const timeoutMs = options.timeoutMs ?? 15 * 60 * 1000 // 15 menit
  const loginRoute = options.loginRoute ?? '/login'

  let timerId = null
  let isLoggingOut = false
  let channel = null

  const clearTimer = () => {
    if (timerId) {
      clearTimeout(timerId)
      timerId = null
    }
  }

  const executeLogout = async (fromBroadcast = false) => {
    if (isLoggingOut) return
    isLoggingOut = true
    clearTimer()

    if (!fromBroadcast && channel) {
      channel.postMessage({ type: 'LOGOUT' })
    }

    localStorage.removeItem(STORAGE_KEY)
    await supabase.auth.signOut()

    if (router.currentRoute.value.path !== loginRoute) {
      await router.replace(loginRoute)
    }

    isLoggingOut = false
  }

  const scheduleFromTimestamp = (lastActive) => {
    clearTimer()
    const elapsed = Date.now() - lastActive
    const remaining = timeoutMs - elapsed

    if (remaining <= 0) {
      executeLogout()
      return
    }

    timerId = setTimeout(() => {
      executeLogout()
    }, remaining)
  }

  const recordActivity = (broadcast = true) => {
    const now = Date.now()
    localStorage.setItem(STORAGE_KEY, String(now))
    scheduleFromTimestamp(now)

    if (broadcast && channel) {
      channel.postMessage({ type: 'ACTIVITY', timestamp: now })
    }
  }

  const onUserActivity = () => recordActivity(true)

  const handleStorageEvent = (event) => {
    if (event.key === STORAGE_KEY && event.newValue) {
      scheduleFromTimestamp(Number(event.newValue))
    }
  }

  const handleChannelMessage = (event) => {
    if (event.data?.type === 'ACTIVITY' && typeof event.data.timestamp === 'number') {
      scheduleFromTimestamp(event.data.timestamp)
    } else if (event.data?.type === 'LOGOUT') {
      executeLogout(true)
    }
  }

  const handleVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      const stored = Number(localStorage.getItem(STORAGE_KEY) || Date.now())
      scheduleFromTimestamp(stored)
    }
  }

  onMounted(() => {
    if ('BroadcastChannel' in window) {
      channel = new BroadcastChannel(CHANNEL_NAME)
      channel.onmessage = handleChannelMessage
    }

    const stored = Number(localStorage.getItem(STORAGE_KEY))
    if (stored) {
      scheduleFromTimestamp(stored)
    } else {
      recordActivity(false)
    }

    ACTIVITY_EVENTS.forEach((eventName) => {
      window.addEventListener(eventName, onUserActivity, { passive: true })
    })
    window.addEventListener('storage', handleStorageEvent)
    document.addEventListener('visibilitychange', handleVisibilityChange)
  })

  onUnmounted(() => {
    clearTimer()
    ACTIVITY_EVENTS.forEach((eventName) => {
      window.removeEventListener(eventName, onUserActivity)
    })
    window.removeEventListener('storage', handleStorageEvent)
    document.removeEventListener('visibilitychange', handleVisibilityChange)
    if (channel) {
      channel.close()
      channel = null
    }
  })
}