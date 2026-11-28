type Listener = (count: number) => void

let activeRequests = 0
const listeners = new Set<Listener>()

function emit() {
  for (const listener of listeners) listener(activeRequests)
}

export function beginServerRequest() {
  activeRequests += 1
  emit()
}

export function endServerRequest() {
  activeRequests = Math.max(0, activeRequests - 1)
  emit()
}

export function subscribeServerActivity(listener: Listener) {
  listeners.add(listener)
  listener(activeRequests)
  return () => {
    listeners.delete(listener)
  }
}
