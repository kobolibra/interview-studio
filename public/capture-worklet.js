// Integrate over fractional input windows, retaining phase across render quanta.
// 640 signed 16-bit samples per 40 ms frame, including 44.1 kHz input.
class CaptureProcessor extends AudioWorkletProcessor {
 constructor(){
  super();
  this.frame=new Int16Array(640);
  this.offset=0;
  this.ratio=sampleRate/16000;
  this.left=this.ratio;
  this.sum=0;
 }
 process(inputs){
  const input=inputs[0]?.[0];
  if(!input)return true;
  for(const sample of input){
   let remaining=1;
   while(remaining>1e-9){
    const weight=Math.min(remaining,this.left);
    this.sum+=weight*sample;
    this.left-=weight;remaining-=weight;
    if(this.left<1e-9){
     this.frame[this.offset++]=Math.max(-32768,Math.min(32767,Math.round(this.sum*32767/this.ratio)));
     this.sum=0;this.left=this.ratio;
     if(this.offset===640){
      this.port.postMessage(this.frame.buffer,[this.frame.buffer]);
      this.frame=new Int16Array(640);this.offset=0;
     }
    }
   }
  }
  return true;
 }
}
registerProcessor('pcm-capture',CaptureProcessor);
