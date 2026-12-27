// A native canvas may mount after its Vue component. Discard callbacks from old queries.
export function queryCanvas(owner: any, selector: string, ready: (info: any) => void, failed: () => void) {
  let stopped = false
  let timer: ReturnType<typeof setTimeout>
  let attempts = 0
  function cancel() {
    stopped = true
    clearTimeout(timer)
  }
  function query() {
    if (stopped) return
    const id = ++attempts
    let settled = false
    function receive(info?: any) {
      if (stopped || settled || id !== attempts) return
      settled = true
      clearTimeout(timer)
      if (info?.node && info.width > 0 && info.height > 0) {
        cancel()
        ready(info)
      } else if (id < 5) timer = setTimeout(query, 50 * id)
      else {
        cancel()
        failed()
      }
    }
    timer = setTimeout(receive, 500)
    uni.createSelectorQuery().in(owner).select(selector)
      .fields({ node: true, size: true, rect: true }, receive).exec()
  }
  query()
  return cancel
}
