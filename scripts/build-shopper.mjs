import {writeFile} from 'node:fs/promises'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {makeShopper} from '../src/player/model.js'

// GLTFExporter uses the browser FileReader interface to assemble binary chunks.
globalThis.FileReader=class {
  async readAsArrayBuffer(blob) {
    this.result=await blob.arrayBuffer()
    this.onloadend()
  }
}
const bytes=await new GLTFExporter().parseAsync(makeShopper(),{binary:true})
await writeFile(new URL('../public/shopper.glb',import.meta.url),new Uint8Array(bytes))
