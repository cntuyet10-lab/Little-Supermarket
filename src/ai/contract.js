import {catalog} from '../education/tasks.js'

// Only a constrained combination of reviewed Traditional Chinese sentences can
// reach children. The model never returns numbers, commands or arbitrary markup.
export const openings={
  tutor:['先圈出關鍵數字。','可以把大問題拆成小步驟。','先確認題目要問的是哪個數量。'],
  scenario:['一位顧客想請你一起核對購物清單。','顧客想學會自己算，請當他的小老師。','一位顧客想確認收據上的數字，請幫忙。'],
  advisor:['先確認這筆決定的限制。','店長想知道怎麼減少浪費。','先分清楚店家的收入和支出。'],
  feedback:['練習後也可以換個方法驗算。','試著回想哪一步需要提示。','把剛才的解法說給同學聽吧。']
}
export const followups=['你會先算哪一步？','可以用另一個方法檢查嗎？','答案的單位是什麼？','你會怎麼解釋這個選擇？']
const keys=(value,fields)=>value&&typeof value==='object'&&!Array.isArray(value)&&
  Object.keys(value).length===fields.length&&fields.every(k=>Object.hasOwn(value,k))
export function validRequest(data){
  return !!(keys(data,['kind','task','topic','attempts','incorrect','hints'])&&
    typeof data.kind==='string'&&Object.hasOwn(openings,data.kind)&&
    typeof data.task==='string'&&Object.hasOwn(catalog,data.task)&&catalog[data.task][0]===data.topic&&
    ['attempts','incorrect','hints'].every(k=>Number.isInteger(data[k])&&data[k]>=0&&data[k]<=9999)
    &&data.incorrect<=data.attempts)
}
export function validReply(data,request){
  return !!(validRequest(request)&&keys(data,['task','topic','opening','question'])&&
    data.task===request.task&&data.topic===request.topic&&
    openings[request.kind].includes(data.opening)&&followups.includes(data.question)&&
    data.opening.length+data.question.length<=80)
}
export function demo(data){
  if(!validRequest(data))throw Error('Invalid task')
  const i=data.incorrect?1:data.attempts?2:0
  return {task:data.task,topic:data.topic,opening:openings[data.kind][i],question:followups[i]}
}
