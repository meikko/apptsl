import { defineConfig, loadEnv } from 'vite'
import uni from '@dcloudio/vite-plugin-uni'
import { readFileSync } from 'node:fs'
import { brotliCompressSync, constants } from 'node:zlib'
const wx = process.env.UNI_PLATFORM === 'mp-weixin'
function devServer() {
  const dev = loadEnv('development', process.cwd(), 'APPTSL_DEV_')
  const target = dev.APPTSL_DEV_PROXY || 'http://localhost:3001'
  return {
    host: dev.APPTSL_DEV_HOST || 'localhost',
    strictPort: true,
    proxy: { '/api': target, '/.well-known': target },
  }
}

export default defineConfig(({ command }) => ({
  plugins: [
    uni(),
    {
      name: 'model3-asset',
      configResolved(config) {
        if (wx && config.isProduction) {
          const mode = config.env.VITE_DATA_SOURCE || 'mock'
          if (!['mock', 'http'].includes(mode)) throw Error('VITE_DATA_SOURCE must be mock or http')
          if (mode === 'http' && !/^https:\/\/[^/]+$/.test(config.env.VITE_WX_API_BASE || ''))
            throw Error('HTTP mode needs an HTTPS origin in VITE_WX_API_BASE')
          console.info('[mp-weixin] vehicles=%s model=%s', mode, config.env.VITE_3D_MODEL_BASE ? 'remote' : 'bundled')
          console.info('[mp-weixin] minify=%s sourcemap=%s', config.build.minify, config.build.sourcemap)
        }
      },
      generateBundle(_, bundle) {
        // Rollup module lengths are pre-minification diagnostics, not WeChat package sizes.
        if (wx && process.env.NODE_ENV === 'production') {
          for (const chunk of Object.values(bundle)) {
            if (chunk.type !== 'chunk') continue
            for (const [id, info] of Object.entries(chunk.modules)) {
              if (!/\/(three|meshoptimizer)\/|model3\.glb|\/services\/mockData\.ts/.test(id)) continue
              console.info('[mp-weixin] %s <- %s rendered=%d removedExports=%d',
                chunk.fileName, id.split('node_modules/').pop(), info.renderedLength, info.removedExports?.length ?? 0)
            }
          }
        }
        if (wx) {
          this.emitFile({
            type: 'asset',
            fileName: 'subpackages/drives/model-reader.js',
            // Rollup assets bypass the JavaScript chunk minifier.
            source: "module.exports=function(){return new Promise(function(e,r){wx.getFileSystemManager().readCompressedFile({compressionAlgorithm:'br',filePath:'subpackages/drives/model3.br',success:function(t){e(t.data)},fail:r})})};",
          })
          this.emitFile({
            type: 'asset',
            fileName: 'subpackages/drives/model3.br',
            source: brotliCompressSync(readFileSync('assets/model3.glb'), {
              params: { [constants.BROTLI_PARAM_QUALITY]: 6 },
            }),
          })
        }
      },
      // WeChat Canvas owns RAF. Three r160's unused animation loop still calls stop() on dispose.
      transform(code, id) {
        if (wx && id.includes('/three/build/three.module.js'))
          return code.replace(
            'context.cancelAnimationFrame( requestId );',
            'if(context && context.cancelAnimationFrame) context.cancelAnimationFrame( requestId );',
          )
      },
    },
  ],
  server: command === 'serve' ? devServer() : undefined,
}))
