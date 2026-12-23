import {catalog} from '../src/education/tasks.js'
import {openings,followups} from '../src/ai/contract.js'

export const templates={
  tutor:{role:'親切的數學家教',context:'孩子在超市練習計算',objective:'根據嘗試次數，用簡短提問引導下一步'},
  scenario:{role:'前來購物的顧客',context:'孩子正在超市幫忙',objective:'以顧客口吻提出與本題有關的請求，讓孩子解釋'},
  advisor:{role:'超市經營顧問',context:'學生練習衡量成本、庫存和可用預算',objective:'引導學生思考限制，說明理由'},
  feedback:{role:'學習教練',context:'本局只有各題嘗試、錯誤和提示統計',objective:'依學習狀況給予鼓勵與反思問題，不比較學生'}
}

export function prompt(data){
  const [,title,level,strategy]=catalog[data.task]
  return {
    ...templates[data.kind],
    rules:['使用繁體中文，只能組合指定句子。','適合學齡兒童，不給答案、不要求個資，不比較學生。','不得設定價格、庫存、金額或學習成績。'],
    input:{...data,title,level,strategy},
    expected:{task:data.task,topic:data.topic,opening:openings[data.kind],question:followups}
  }
}
