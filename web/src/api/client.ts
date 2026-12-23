// 微信请求需要绝对地址。由构建机注入，H5 始终使用同源地址。
let origin = ''
// #ifdef MP-WEIXIN
origin = import.meta.env.VITE_WX_API_BASE || ''
// #endif

const key = 'apptsl-dev-code'
export function setDevCode(code: string) {
  if (code) uni.setStorageSync(key, code)
  else uni.removeStorageSync(key)
}

export function request(path: string, method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' = 'GET', data?: object): Promise<any> {
  if (!path.startsWith('/api/') && path !== '/.well-known/appspecific/com.tesla.3p.public-key.pem') {
    return Promise.reject(new Error('只支持本站接口'))
  }
  // #ifdef MP-WEIXIN
  if (!origin) return Promise.reject(new Error('未配置微信接口域名'))
  // #endif
  const code = uni.getStorageSync(key)
  return new Promise((resolve, reject) => uni.request({
    url: origin + path,
    method,
    data,
    timeout: 8000,
    header: code && path.startsWith('/api/') && path !== '/api/health' ? {'X-Dev-Code': code} : {},
    success(res) {
      if (res.statusCode >= 200 && res.statusCode < 300) resolve(res.data)
      else reject(new Error(res.statusCode === 403 ? '请检查联调码' : 'HTTP ' + res.statusCode))
    },
    fail() { reject(new Error('请求失败，请检查网络和域名配置')) }
  }))
}
