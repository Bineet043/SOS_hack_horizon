export interface LocationResult {
  latitude: number
  longitude: number
  accuracy: number        // meters — critical for SOS, send this to responders
  source: 'gps' | 'network' | 'ip'
  timestamp: number
}

class LocationService {
  private watchId: number | null = null
  private lastKnown: LocationResult | null = null
  private listeners: ((loc: LocationResult) => void)[] = []

  // Call this on app startup — keeps GPS warm
  startWatching() {
    if (typeof navigator === "undefined" || !navigator.geolocation) return

    this.watchId = navigator.geolocation.watchPosition(
      (pos) => {
        this.lastKnown = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          source: pos.coords.accuracy < 50 ? 'gps' : 'network',
          timestamp: pos.timestamp,
        }
        this.listeners.forEach(fn => fn(this.lastKnown!))
      },
      (err) => console.warn('GPS watch error:', err),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    )
  }

  stopWatching() {
    if (this.watchId !== null && typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.clearWatch(this.watchId)
      this.watchId = null
    }
  }

  // For SOS — get the best location as fast as possible
  async getForSOS(): Promise<LocationResult> {

    // If we already have a fresh location (< 15 seconds old), use it immediately
    if (this.lastKnown && Date.now() - this.lastKnown.timestamp < 15000) {
      return this.lastKnown
    }

    // Race GPS against a 6-second timeout, then fall back to IP
    return Promise.race([
      this.getGPS(),
      this.sleep(6000).then(() => this.getIPLocation())
    ])
  }

  private getGPS(): Promise<LocationResult> {
    if (typeof navigator === "undefined" || !navigator.geolocation) return Promise.reject("No geolocation")
    return new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          source: 'gps',
          timestamp: pos.timestamp,
        }),
        reject,
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
      )
    })
  }

  private async getIPLocation(): Promise<LocationResult> {
    try {
      const res = await fetch('https://ipapi.co/json/')
      const data = await res.json()
      return {
        latitude: data.latitude,
        longitude: data.longitude,
        accuracy: 5000,   // IP is ~5km accurate
        source: 'ip',
        timestamp: Date.now(),
      }
    } catch {
      // Fallback if IP API fails
      return {
        latitude: 22.8046,
        longitude: 86.2029,
        accuracy: 10000,
        source: 'ip',
        timestamp: Date.now(),
      }
    }
  }

  private sleep(ms: number) {
    return new Promise(resolve => setTimeout(resolve, ms))
  }

  onUpdate(fn: (loc: LocationResult) => void) {
    this.listeners.push(fn)
  }
}

export const locationService = new LocationService()
