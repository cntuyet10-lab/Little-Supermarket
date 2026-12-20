import { Stock } from './stock.js'

export class Cart {
  constructor(budget=2000,stock=new Stock()) {
    this.balance=budget
    this.stock=stock
    this.items=new Map()
  }
  get count() {
    return [...this.items.values()].reduce((n,q)=>n+q,0)
  }
  get total() {
    let sum=0
    for (const [product,q] of this.items) sum+=product.price*q
    return sum
  }
  issue(product) {
    if (!this.stock.left(product)) return '已售完'
    if (this.total+product.price>this.balance) return '餘額不足'
    return ''
  }
  add(product) {
    if (this.issue(product)) return false
    this.stock.reserve(product)
    this.items.set(product,(this.items.get(product)??0)+1)
    return true
  }
  remove(product) {
    const q=this.items.get(product)
    if (!q) return false
    this.stock.restore(product,1)
    if (q===1) this.items.delete(product)
    else this.items.set(product,q-1)
    return true
  }
  clear() {
    for(const [p,q] of this.items) this.stock.restore(p,q)
    this.items.clear()
  }
  checkout(due=this.total) {
    if (!this.count||!Number.isSafeInteger(due)||due<0||due>this.total||due>this.balance) return false
    this.balance-=due
    // Reserved units have already left the shelf. Only cancelled units return.
    this.items.clear()
    return true
  }
}
