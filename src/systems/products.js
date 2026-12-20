// Prices are simulation values in whole New Taiwan dollars.
// ID, name, category, unit price, opening stock, color, package text, model
const catalog = [
  ['apple','富士蘋果','蔬果',30,12,'#f33635','Apple'],
  ['orange','甜橙','蔬果',22,9,'#ff8821','Orange'],
  ['greenApple','青蘋果','蔬果',28,6,'#9acb32','Green'],
  ['lemon','黃檸檬','蔬果',18,8,'#ffdc29','Lemon'],
  ['peach','水蜜桃','蔬果',55,5,'#ff9183','Peach'],
  ['melon','小西瓜','蔬果',95,4,'#47a75a','Melon'],
  ['banana','香蕉','蔬果',20,8,'#ffda2e','Banana'],
  ['greens','青江菜','蔬果',25,7,'#60ad3b','Greens'],
  ['chips','經典洋芋片','零食',35,6,'#ffb519','Chips','bag'],
  ['cocoa','可可脆片','穀物',85,7,'#b45b3b','Cocoa','box'],
  ['berry','草莓餅乾','零食',42,8,'#f54e76','Berry','box'],
  ['puffs','起司玉米球','零食',32,9,'#f45226','Puffs','bag'],
  ['mint','薄荷糖','零食',25,5,'#14b9af','Mint','box'],
  ['oat','蜂蜜麥片','穀物',99,5,'#f99b33','Oats','box'],
  ['chocolate','牛奶巧克力','零食',39,3,'#743b37','Choco','bar'],
  ['milk','牧場鮮乳','乳品',35,10,'#4998df','Milk','carton'],
  ['straw','草莓牛奶','乳品',36,6,'#fc7492','Berry','carton'],
  ['soy','原味豆漿','飲品',25,9,'#60b874','Soya','carton'],
  ['yogurt','藍莓優酪乳','乳品',32,7,'#9671d4','Yogo','bottle'],
  ['plain','原味優格','乳品',38,6,'#566bc3','Yogurt','cup'],
  ['cheese','起司片','乳品',85,6,'#ec9b17','Cheese','box'],
  ['eggs','雞蛋六入','蛋品',65,6,'#8abbb1','Eggs','eggs'],
  ['ice','香草冰淇淋','冷凍',49,5,'#aa79da','Ice','cup'],
  ['juice','柳橙汁','飲品',40,10,'#ff9228','Juice','bottle'],
  ['water','礦泉水','飲品',15,12,'#70cdee','Aqua','bottle'],
  ['cola','可樂','飲品',25,9,'#dc3847','Cola','bottle'],
  ['tea','冷泡綠茶','飲品',25,8,'#65b444','Tea','bottle'],
  ['bread','奶油餐包','烘焙',45,8,'#df883e','Bread','loaf'],
  ['toast','厚片吐司','烘焙',52,5,'#efae5d','Toast','loaf'],
  ['jam','草莓果醬','抹醬',88,6,'#d94153','Jam','bottle'],
  ['coffee','咖啡豆','飲品',180,5,'#885037','Coffee','bag'],
  ['noodles','香菇泡麵','乾糧',29,8,'#ef6830','Noodle','cup'],
  ['rice','白米','乾糧',115,6,'#36a38b','Rice','bag'],
  ['oil','葵花食用油','調味',129,5,'#dcac18','Oil','bottle']
]
const prices=new Map()
export function setPrice(p,value){
  if(!Number.isSafeInteger(value)||value<=0||value>p.base*2)throw RangeError('Price')
  prices.set(p.id,value)
}
export const products=Object.freeze(Object.fromEntries(catalog.map(
  ([id,name,category,price,stock,color,label,type='fruit'])=>
    [id,Object.freeze({id,name,category,base:price,cost:Math.ceil(price*.58),get price(){return prices.get(id)??price},stock,color,label,type})]
)))
export const money=price=>(price<0?'−':'')+'NT$'+Math.abs(price).toLocaleString('zh-TW')
