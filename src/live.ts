import {GoogleGenAI,Modality,type Session,type LiveServerMessage} from '@google/genai';
import {AudioIO} from './audio';import {uid,type Interview,type Turn} from './domain';
export type LiveState='connecting'|'listening'|'speaking'|'paused'|'reconnecting'|'error'|'ended';
export class LiveInterview {
 audio=new AudioIO();session?:Session;state:LiveState='paused';handle?:string;stopped=false;generation=0;retries=0;pending={candidate:'',interviewer:''};started=0;timer?:ReturnType<typeof setTimeout>;metrics:{event:string;ms:number}[]=[];
 constructor(public interview:Interview,public onState:(s:LiveState,message?:string)=>void,public onTurn:(t:Turn)=>void){this.handle=sessionStorage.getItem(`resume:${interview.id}`)||undefined;}
 setState(s:LiveState,message?:string){this.state=s;this.onState(s,message);}
 async start(){this.stopped=false;const startGeneration=++this.generation;this.setState('connecting');try{await this.audio.open(data=>{if(this.state==='listening'||this.state==='speaking')this.session?.sendRealtimeInput({audio:{data,mimeType:'audio/pcm;rate=16000'}});});if(this.stopped||startGeneration!==this.generation){this.audio.close();return;}await this.connect();if(this.stopped)return;this.started=Date.now();this.timer=setTimeout(()=>this.stop(),Math.max(1000,this.interview.minutes*60000-(this.interview.elapsedSeconds||0)*1000));}catch(e){this.audio.close();if(this.stopped)return;this.setState('error',e instanceof Error?e.message:'Microphone or connection unavailable.');}}
 async connect(){
  const generation=++this.generation;
  const response=await fetch('/api/live-token',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({interview:{...this.interview,turns:[],assessment:undefined,selfNotes:''},resumeHandle:this.handle}),signal:AbortSignal.timeout(12000)});
  if(!response.ok){
   const detail=await response.json().catch(()=>null);
   throw Error(detail?.error || 'Private voice gateway is unavailable.');
  }
  const {token,model}=await response.json();
  if(this.stopped||generation!==this.generation)return;
  if(typeof token!=='string'||!token.startsWith('auth_tokens/')||typeof model!=='string')throw Error('Voice gateway returned an invalid response.');
  const ai=new GoogleGenAI({apiKey:token,httpOptions:{apiVersion:'v1beta'}});
  this.session=await ai.live.connect({model,config:{responseModalities:[Modality.AUDIO],inputAudioTranscription:{},outputAudioTranscription:{},contextWindowCompression:{slidingWindow:{}},sessionResumption:this.handle?{handle:this.handle}:{}},callbacks:{onmessage:m=>{if(generation===this.generation)this.message(m);},onerror:()=>{if(generation===this.generation){this.pause();this.setState('error','Voice connection error. Your transcript is saved. Resume manually.');}},onclose:e=>{if(generation!==this.generation||this.stopped)return;if(e.code===1008||e.code===1011){this.pause();this.setState('error','Service closed the session. Check quota and access before resuming.');}else void this.reconnect();}}});if(this.stopped||generation!==this.generation){this.session.close();return;}this.setState('listening');if(!this.handle)this.session.sendClientContent({turns:'Begin the practice interview. Ask the first question.',turnComplete:true});}
 message(m:LiveServerMessage){const update=m.sessionResumptionUpdate;if(update?.resumable&&update.newHandle){this.handle=update.newHandle;sessionStorage.setItem(`resume:${this.interview.id}`,this.handle);}const c=m.serverContent;if(c?.interrupted){this.metrics.push({event:'server-interruption-to-clear',ms:this.audio.interrupt()});this.flush();this.setState('listening');}if(c?.inputTranscription?.text)this.pending.candidate+=c.inputTranscription.text;if(c?.outputTranscription?.text)this.pending.interviewer+=c.outputTranscription.text;for(const part of c?.interrupted?[]:c?.modelTurn?.parts||[]){if(part.inlineData?.data){this.audio.play(part.inlineData.data);this.setState('speaking');}}if(c?.turnComplete){this.flush();this.setState('listening');}if(m.goAway)void this.reconnect();}
 flush(){for(const speaker of ['candidate','interviewer'] as const){const text=this.pending[speaker].trim();if(text)this.onTurn({id:uid(),speaker,text,at:Date.now()});this.pending[speaker]='';}}
 async reconnect(){if(this.stopped||this.state==='reconnecting')return;if(!this.handle||this.retries++>=3){this.pause();this.setState('error','Automatic recovery stopped. Transcript saved; resume manually.');return;}this.setState('reconnecting');this.generation++;this.session?.close();this.audio.interrupt();await new Promise(r=>setTimeout(r,Math.min(1000*2**this.retries,8000)));if(this.stopped)return;try{await this.connect();}catch(error){this.pause();this.setState('error',error instanceof Error?error.message:'Session recovery failed. Transcript saved.');}}
 interrupt(){this.metrics.push({event:'manual-interruption-to-clear',ms:this.audio.interrupt()});}
 mute(value:boolean){this.audio.muted=value;if(value)this.session?.sendRealtimeInput({audioStreamEnd:true});}
 pause(){this.stopped=true;this.generation++;this.session?.close();this.audio.close();this.flush();clearTimeout(this.timer);this.setState('paused');}
 stop(){this.pause();sessionStorage.removeItem(`resume:${this.interview.id}`);this.handle=undefined;this.setState('ended');}
}
