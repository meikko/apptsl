import { defineConfig } from 'vite'
import uni from '@dcloudio/vite-plugin-uni'
import { readFileSync } from 'node:fs'
const wx = process.env.UNI_PLATFORM === 'mp-weixin'
export default defineConfig({
  plugins: [
    uni(),
    {
      name: 'model3-asset',
      configResolved(config) {
        if (wx && config.isProduction)
          console.info('[mp-weixin] minify=%s sourcemap=%s', config.build.minify, config.build.sourcemap)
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
            source: "module.exports=function(){return new Promise(function(e,r){wx.getFileSystemManager().readFile({filePath:'subpackages/drives/model3.bin',success:function(t){e(t.data)},fail:r})})};",
          })
          this.emitFile({
            type: 'asset',
            fileName: 'subpackages/drives/model3.bin',
            source: readFileSync('assets/model3.glb'),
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
  server: {
    host: '127.0.0.1',
    strictPort: true,
    proxy: { '/api': 'http://127.0.0.1:3001', '/.well-known': 'http://127.0.0.1:3001' },
  },
})
