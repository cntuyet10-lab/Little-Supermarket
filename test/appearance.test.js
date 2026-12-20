import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {makeShopper} from '../src/player/model.js'
import {Appearance,defaultLook,outfits,dyes,hairNames,genders} from '../src/player/appearance.js'
import {GameClock} from '../src/systems/clock.js'

test('clock and receipts agree through midnight, weather follows game hours',()=>{
  const clock=new GameClock(new Date(2026,11,31))
  assert.equal(clock.time,'09:00')
  assert.equal(clock.weather,1)
  clock.advance(5)
  assert.equal(clock.time,'09:01')
  clock.advance(295)
  assert.equal(clock.weather,2)
  clock.set(21,4)
  assert.ok(clock.night)
  clock.advance(3*60*5)
  assert.equal(clock.day,1)
  assert.equal(clock.time,'00:00')
  assert.equal(clock.date.getFullYear(),2027)
  assert.equal(clock.date.getDate(),1)
  assert.equal(clock.date.getHours(),0)
  assert.equal(clock.weather,4)
  clock.set(undefined,0)
  assert.equal(clock.time,'00:00')
  assert.equal(clock.weather,2)
  clock.set(6,1)
  assert.equal(clock.day,1)
  assert.ok(!clock.night)
})

test('every automatic hour changes weather and all four conditions occur',()=>{
  const clock=new GameClock(),seen=new Set()
  for(let i=0;i<24;i++){
    const previous=clock.weather
    seen.add(previous)
    clock.advance(300)
    assert.notEqual(clock.weather,previous)
  }
  assert.deepEqual([...seen].sort(),[1,2,3,4])
})

for(const fallback of [true,false])test('all looks on '+(fallback?'fallback':'GLB')+' preserve other actors and reset cleanly',async()=>{
  const bytes=await readFile('public/shopper.glb')
  const rig=fallback?makeShopper():(await new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')).scene
  const preview=rig.clone()
  const colors=model=>{
    const values=[]
    model.traverseVisible(m=>{if(m.isMesh)values.push(m.material.color.getHex())})
    return values
  }
  const original=colors(rig)
  const wardrobe=new Appearance(preview)
  const arm=preview.getObjectByName('ArmR')
  for(const gender of genders.keys())for(const hair of hairNames.keys())
    for(const dye of dyes.keys())for(const outfit of outfits.keys()){
      wardrobe.apply({gender,hair,dye,outfit})
      assert.equal(wardrobe.layers.hair.filter(o=>o.visible).length,1)
      assert.ok(wardrobe.layers.hair[hair].visible)
      assert.ok(colors(arm).includes(outfits[outfit].shirt))
      assert.ok(colors(preview).includes(dyes[dye]))
    }
  assert.deepEqual(colors(rig),original)
  wardrobe.apply(defaultLook)
  assert.deepEqual(colors(preview),original)
})
