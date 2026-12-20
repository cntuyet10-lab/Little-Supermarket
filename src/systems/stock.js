import {products} from './products.js'

// A SKU may have several displays. All of them draw from the same stock.
export class Stock {
  #remaining=new Map()
  #displays=new Map()
  constructor() {
    for(const p of Object.values(products)) {
      this.#remaining.set(p,p.stock)
      this.#displays.set(p,[])
    }
  }
  attach(fixtures) {
    for(const fixture of fixtures) {
      for(const slot of fixture.slots) this.#displays.get(slot.product).push(slot)
    }
    for(const p of this.#remaining.keys()) this.#sync(p)
  }
  positions(p) { return this.#displays.get(p).map(s=>s.center.clone()) }
  left(p) { return this.#remaining.get(p)??0 }
  snapshot(guest){
    return Object.fromEntries([...this.#remaining].map(([p,n])=>[p.id,n+(guest?.items.get(p)??0)]))
  }
  load(values){
    for(const p of this.#remaining.keys()){
      this.#remaining.set(p,values[p.id])
      this.#sync(p)
    }
  }
  reserve(p) {
    if (!this.left(p)) throw RangeError('Stock exhausted')
    this.#remaining.set(p,this.left(p)-1)
    this.#sync(p)
  }
  restore(p,quantity) {
    if (!Number.isInteger(quantity)||quantity<1||this.left(p)+quantity>p.stock)
      throw RangeError('Invalid return')
    this.#remaining.set(p,this.left(p)+quantity)
    this.#sync(p)
  }
  #sync(p) {
    // Shelf facings illustrate the fill level. The HUD shows the exact unit count.
    for(const slot of this.#displays.get(p)) {
      const ratio=this.left(p)/p.stock
      const visible=ratio?Math.max(1,Math.floor(slot.units.length*ratio)):0
      slot.units.forEach((unit,i)=>unit.show(i<visible))
    }
  }
}
