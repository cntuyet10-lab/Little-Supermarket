import * as T from 'three'

const colors=[
  [0x293364,0x8274a1,0xffe4c1,.36],
  [0xf89b80,0xffebac,0xffb476,1.33],
  [0x62cbff,0xfffede,0xfff5e7,1.84],
  [0x8d98db,0xffbc76,0xffa065,1.25],
  [0x647e97,0xb2d7df,0xc0ddff,.88],
  [0xa3cbe5,0xe1ffff,0xd9efff,1.05]
].map(([a,b,s,p])=>[new T.Color(a),new T.Color(b),new T.Color(s),p])

// One animated texture shared by all the windows, behind their frames and shrubs.
export class Sky {
  constructor(clock,sun,ambient,scene){
    Object.assign(this,{clock,sun,ambient,scene})
    this.canvas=document.createElement('canvas')
    this.canvas.width=1024
    this.canvas.height=256
    this.ctx=this.canvas.getContext('2d')
    this.texture=new T.CanvasTexture(this.canvas)
    this.texture.colorSpace=T.SRGBColorSpace
    this.material=new T.MeshBasicMaterial({map:this.texture})
    this.top=new T.Color()
    this.bottom=new T.Color()
    this.update(0,1)
  }
  update(t,dt){
    const {hour,night,weather}=this.clock
    const dusk=hour>=17&&hour<19
    const mode=night?0:weather>=3?weather+1:dusk?3:hour<8?1:2
    const [top,bottom,tint,power]=colors[mode]
    const blend=t===0?1:1-Math.exp(-dt*3)
    this.top.lerp(top,blend)
    this.bottom.lerp(bottom,blend)
    this.scene.fog.color.lerp(bottom,blend)
    this.sun.color.lerp(tint,blend)
    const target=power*(weather===2?.72:1)
    this.sun.intensity+=(target-this.sun.intensity)*blend
    this.ambient.intensity+=((night?1.36:1.66)-this.ambient.intensity)*blend
    if(t<this.nextFrame&&weather===this.lastWeather)return
    this.nextFrame=t+(weather>=3?.065:.16)
    this.lastWeather=weather
    const c=this.ctx
    const gradient=c.createLinearGradient(0,0,0,256)
    gradient.addColorStop(0,this.top.getStyle())
    gradient.addColorStop(1,this.bottom.getStyle())
    c.fillStyle=gradient
    c.fillRect(0,0,1024,256)
    const disc=(x,y,r)=>{
      c.moveTo(x+r,y)
      c.arc(x,y,r,0,2*Math.PI)
    }
    c.beginPath()
    c.fillStyle=night?'#fffade':'#ffef90'
    if(weather<=2)disc(671,mode===1||dusk?137:65,30)
    if(night){
      for(let i=0;i<70;i++)disc((i*337)%1024,(i*i*47)%182,1+i%2)
    }
    c.fill()
    c.beginPath()
    c.fillStyle=night?'#a5abdc66':weather===3?'#c9e0ea99':'#ffffffd9'
    for(let i=0;i<(weather===1?4:11);i++){
      const x=(i*311+t*(weather===1?5:14))%1200-90,y=39+(i*71)%111
      for(let j=-2;j<=2;j++)disc(x+23*j,y+(j%2)*6,35-Math.abs(j)*7)
    }
    c.fill()
    if(weather>=3){
      c.fillStyle='#fff'
      c.strokeStyle='#e9ffff'
      c.lineWidth=2
      c.beginPath()
      for(let i=0;i<205;i++){
        const y=(i*183+t*(weather===3?350:53))%286-15
        const x=(i*571+1024+(weather===3?-y*.23:7*Math.sin(i+t)))%1024
        if(weather===4)disc(x,y,1.8+i%3)
        else{c.moveTo(x,y);c.lineTo(x-4,y+17)}
      }
      if(weather===3)c.stroke()
      else c.fill()
    }
    this.texture.needsUpdate=true
  }
}
