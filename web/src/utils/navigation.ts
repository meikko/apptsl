// A failed first attempt may still call complete after reLaunch has started.
export function createNavigationGuard(timeout = 1200) {
  let active: ReturnType<typeof setTimeout> | undefined
  type Attempt = (callbacks: {complete: () => void; fail: () => void}) => void
  function cancel() {
    if (active !== undefined) clearTimeout(active)
    active = undefined
  }
  function run(first: Attempt, retry: Attempt) {
    if (active !== undefined) return
    function attempt(start: Attempt, fallback?: Attempt) {
      const timer = setTimeout(complete, timeout)
      active = timer
      function complete() {
        if (active === timer) cancel()
      }
      function fail() {
        if (active !== timer) return
        cancel()
        if (fallback) attempt(fallback)
      }
      try { start({complete, fail}) } catch { fail() }
    }
    attempt(first, retry)
  }
  return { run, cancel }
}
