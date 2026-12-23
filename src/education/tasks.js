import {products} from '../systems/products.js'
import {quote} from '../systems/checkout.js'
import {tenderFor} from '../systems/cashier.js'

export const catalog={
  total:['數學','購物總額','基礎','先用單價乘件數，再把不同品項的小計加起來。'],
  change:['數學','現金找零','基礎','用收到的現金減去應付金額，再用加法驗算。'],
  budget:['理財','預算與儲蓄','基礎','比較預算和支出，用較大的數減去較小的數，再判斷是剩餘還是不足。'],
  profit:['理財','收入與毛利','進階','從這批商品的銷售收入扣除進貨成本，才是毛利。'],
  compare:['消費','比較單價','基礎','先將每組的價錢除以件數，再用較高單價減去較低單價。'],
  promo:['消費','選擇優惠','進階','算出原價的一成，四捨五入後，與固定折抵比較。選擇省得多的。'],
  stock:['解題','庫存與分配','基礎','先留下預訂的數量，剩下的才可以分給其他人。'],
  restock:['解題','補貨決策','進階','比較預算能買的整箱數與空位能放的整箱數，選較小的數字。']
}

export function task(id,question,answer,formula){
  const [topic,title,level,hint]=catalog[id]
  return {id,topic,title,level,hint,question,answer,formula}
}
export function changeTask(due,received=tenderFor(due)){
  return task('change','顧客付了 '+received+' 元，應付 '+due+' 元。要找回多少元？',
    received-due,received+' − '+due)
}

// Only read a snapshot. An empty cart gets a clearly described practice basket.
export function exercises(cart,receipt){
  const {milk,bread}=products
  const lines=cart.count?[...cart.items]:[[milk,2],[bread,1]]
  const label=cart.count?'購物車':'練習籃'
  const total=lines.reduce((sum,[p,n])=>sum+p.price*n,0)
  const formula=lines.map(([p,n])=>p.price+' × '+n).join(' + ')
  const description=lines.map(([p,n])=>p.name+'每件 '+p.price+' 元 × '+n).join('、')
  const funds=cart.count?cart.balance:200
  const revenue=receipt?.due??total
  const cost=Math.floor(revenue*.6)
  const available=cart.stock.left(milk)
  const held=Math.min(3,available)
  const percent=quote(total,'percent').discount,fixed=quote(total,'fixed').discount
  const save=Math.max(percent,fixed)
  return [
    task('total',label+'有'+description+'。原價合計多少元？',total,formula),
    changeTask(total),
    total>funds
      ?task('budget','預算 '+funds+' 元，'+label+'原價共 '+total+' 元。還差多少元？',total-funds,total+' − '+funds)
      :task('budget','預算 '+funds+' 元。若按原價買下'+label+'裡 '+total+' 元的商品，還剩多少元？',funds-total,funds+' − '+total),
    task('profit',(receipt?'上一筆實收 ':'假設這次賣得 ')+revenue+' 元。若這批商品進貨花了 '+cost+' 元，毛利是多少元？',revenue-cost,revenue+' − '+cost),
    task('compare','假設需要兩瓶水。單瓶 15 元，兩瓶合購 26 元。合購平均每瓶省幾元？',2,'15 − 26 ÷ 2'),
    task('promo',label+'原價 '+total+' 元，九折與折 20 元只能選一種。折扣四捨五入至整元，最多省多少元？',save,'九折省 '+percent+' 元，固定折抵省 '+fixed+' 元'),
    task('stock','貨架上還有 '+available+' 瓶鮮乳。若先留 '+held+' 瓶給預訂客人，其他人還能買幾瓶？',available-held,available+' − '+held),
    task('restock','有 250 元進貨預算，貨架還能放 14 瓶。每箱 6 瓶、80 元，最多能補幾整箱？',2,'預算可買 3 箱，貨架可放 2 箱')
  ]
}
