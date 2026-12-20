import {build} from 'vite'
import {readFile, writeFile} from 'node:fs/promises'

async function dataUrl(file,type) {
  const bytes=await readFile(file)
  return 'data:'+type+';base64,'+bytes.toString('base64')
}

// Keep the regular Vite build modular. Only the standalone version embeds everything.
const result=await build({
  base:'./',
  define:{'import.meta.env.VITE_SHOPPER':JSON.stringify(await dataUrl('public/shopper.glb','model/gltf-binary').catch(()=>''))},
  build:{
    write:false,
    assetsInlineLimit:Infinity,
    modulePreload:false,
    rollupOptions:{output:{inlineDynamicImports:true}}
  }
})
const {output}=Array.isArray(result)?result[0]:result
const js=output.find(o=>o.type==='chunk' && o.isEntry).code
const css=output.find(o=>o.fileName.endsWith('.css')).source
const svg=await dataUrl('public/basket.svg','image/svg+xml')
const html=output.find(o=>o.fileName==='index.html').source
  .replaceAll('./basket.svg',svg)
  .replace(/<link rel="stylesheet"[^>]*>/,()=>'<style>'+css+'</style>')
  .replace(/<script type="module"[^>]*><\/script>/,()=>'<script type="module">'+js.replaceAll('</script','<\\/script')+'</script>')
if (html.includes('src="./assets/')||html.includes('url(./assets/')||html.length<js.length) throw Error('Incomplete offline build')
await writeFile('Little-Supermarket.html',html)
