// 微信请求需要绝对地址。由构建机注入，H5 始终使用同源地址。
let origin = ''
// #ifdef MP-WEIXIN
origin = import.meta.env.VITE_WX_API_BASE || ''
// #endif

export function request(
  path: string,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' = 'GET',
  data?: object,
): Promise<any> {
  if (!path.startsWith('/api/v1/')) {
    return Promise.reject(new Error('只支持本站接口'))
  }
  // #ifdef MP-WEIXIN
  if (!origin) return Promise.reject(new Error('未配置微信接口域名'))
  // #endif
  return new Promise((resolve, reject) =>
    uni.request({
      url: origin + path,
      method,
      data,
      timeout: 8000,
      success(res) {
        if (res.statusCode >= 200 && res.statusCode < 300) resolve(res.data)
        else
          reject(
            new Error(
              res.statusCode === 401 || res.statusCode === 403
                ? '授权已失效或权限不足'
                : res.statusCode === 404
                  ? '记录不存在或已失效'
                  : '服务暂不可用',
            ),
          )
      },
      fail() {
        reject(new Error('请求失败，请检查网络和域名配置'))
      },
    }),
  )
}
