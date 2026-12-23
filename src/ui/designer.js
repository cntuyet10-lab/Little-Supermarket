const el=id=>document.getElementById(id)
const clone=plan=>plan.map(v=>v.slice())
const round=n=>Math.round(n*100)/100

export class Designer {
  constructor(hud,layout,commit){
    this.layout=layout
    const dialog=this.dialog=el('designer'),board=el('floorplan')
    const choice=el('fixtureSelect')
    this.items=layout.objects.map((f,i)=>{
      const b=document.createElement('button')
      const name=f.number+' · '+f.name
      choice.append(new Option(name,i))
      const number=document.createElement('span')
      number.textContent=f.number
      b.append(number)
      b.title=name
      b.setAttribute('aria-label',name)
      b.className=f.node.userData.checkout?'till':f.cold?'cold':f.oneSided?'wall':'aisle'
      b.style.width=100*f.width/20+'%'
      b.style.height=100*f.depth/22+'%'
      b.onclick=()=>this.select(i)
      b.onpointerdown=e=>{
        if(e.button!==0)return
        this.select(i)
        const previous=clone(this.plan)
        const [x,z]=previous[i]
        const rect=board.getBoundingClientRect()
        b.setPointerCapture(e.pointerId)
        let moved=false
        b.onpointermove=ev=>{
          if(ev.pointerId!==e.pointerId)return
          if(!moved){this.undo.push(previous);moved=true}
          this.plan[i][0]=round(x+(ev.clientX-e.clientX)*20/rect.width)
          this.plan[i][1]=round(z+(ev.clientY-e.clientY)*22/rect.height)
          this.draw(false)
        }
        b.onlostpointercapture=()=>{
          b.onpointermove=null
          this.draw()
        }
      }
      board.append(b)
      return b
    })
    for(const r of layout.blockers){
      const dot=document.createElement('i')
      dot.style.left=(r.x+10)*5+'%'
      dot.style.top=(r.z+11)*100/22+'%'
      board.append(dot)
    }
    choice.onchange=()=>this.select(Number(choice.value))
    this.show=()=>{
      if(hud.checkout.open)return
      hud.onPause()
      hud.panel.close()
      this.plan=clone(layout.current)
      this.undo=[]
      this.select(0)
      dialog.showModal()
    }
    el('buildSettings').onclick=this.show
    el('buildCancel').onclick=()=>dialog.close()
    el('buildApply').onclick=()=>{
      const issue=layout.apply(this.plan)
      if(issue){this.draw();return}
      dialog.close()
      commit()
    }
    el('buildUndo').onclick=()=>{
      if(!this.undo.length)return
      this.plan=this.undo.pop()
      this.draw()
    }
    el('buildReset').onclick=()=>{
      this.undo.push(clone(this.plan))
      this.plan=clone(layout.defaults)
      this.draw()
    }
    const move=(dx,dz,da)=>{
      this.undo.push(clone(this.plan))
      const [x,z,a]=this.plan[this.index]
      this.plan[this.index]=[round(x+dx),round(z+dz),(a+da)%360]
      this.draw()
    }
    const arrows={ArrowLeft:[-.1,0],ArrowRight:[.1,0],ArrowDown:[0,.1],ArrowUp:[0,-.1]}
    for(const b of dialog.querySelectorAll('[data-arrow]'))b.onclick=()=>move(...arrows[b.dataset.arrow],0)
    for(const b of dialog.querySelectorAll('[data-turn]'))b.onclick=()=>move(0,0,Number(b.dataset.turn))
    el('rotation').oninput=e=>{
      const angle=Number(e.target.value)
      if(!this.turning){this.undo.push(clone(this.plan));this.turning=true}
      this.plan[this.index][2]=angle
      this.draw(false)
    }
    el('rotation').onchange=()=>{this.turning=false;this.draw()}
    dialog.onkeydown=e=>{
      if(e.target===choice||e.target===el('rotation'))return
      if(arrows[e.code]){
        e.preventDefault()
        move(...arrows[e.code],0)
      }
      if(e.code==='KeyR')move(0,0,90)
    }
  }
  get open(){return this.dialog.open}
  select(i){
    this.index=i
    el('fixtureSelect').value=i
    this.draw()
  }
  draw(check=true){
    const issue=this.layout.check(this.plan,check)
    this.items.forEach((b,i)=>{
      const [x,z,a]=this.plan[i]
      b.style.left=(x+10)*5+'%'
      b.style.top=(z+11)*100/22+'%'
      b.style.transform='translate(-50%,-50%) rotate('+a+'deg)'
      b.firstElementChild.style.transform='rotate('+(-a)+'deg)'
      b.setAttribute('aria-pressed',String(i===this.index))
      b.classList.toggle('invalid',i===this.index&&!!issue)
    })
    const [x,z,a]=this.plan[this.index]
    el('buildCoords').textContent='X '+x.toFixed(2)+'　Z '+z.toFixed(2)+'　'+((a+360)%360)+'°'
    el('rotation').value=(a+360)%360
    el('buildHint').textContent=issue||'拖曳設備移動，白線標示正面。'
    el('buildHint').classList.toggle('problem',!!issue)
    el('buildApply').disabled=!!issue
    el('buildUndo').disabled=!this.undo.length
  }
}
