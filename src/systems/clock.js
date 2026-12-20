export const weatherNames=['自動','晴天','多雲','下雨','下雪']
export const hours=[6,12,17,21]
const rotation=[1,2,3,2,1,4]
const pad=n=>String(n).padStart(2,'0')

export class GameClock {
  constructor(today=new Date()){
    this.start=new Date(today)
    this.start.setHours(0,0,0,0)
    this.minutes=9*60
    this.mode=0
  }
  advance(seconds){
    this.minutes+=seconds/5
  }
  get day(){return Math.floor(this.minutes/1440)}
  get hour(){return Math.floor(this.minutes/60)%24}
  get time(){return pad(this.hour)+':'+pad(Math.floor(this.minutes)%60)}
  get date(){
    const date=new Date(this.start)
    date.setDate(date.getDate()+this.day)
    date.setHours(this.hour,Math.floor(this.minutes)%60,Math.floor(this.minutes*60)%60)
    return date
  }
  get weather(){return this.mode||rotation[(this.hour+3)%rotation.length]}
  get night(){return this.hour<6||this.hour>=19}
  set(hour,mode){
    if(hours.includes(hour))this.minutes=this.day*1440+hour*60
    if(weatherNames[mode])this.mode=mode
  }
}
