class CaptureProcessor extends AudioWorkletProcessor {
 constructor(){super();this.buffer=[];this.position=0;}
 process(inputs){const input=inputs[0]?.[0];if(!input)return true;const ratio=sampleRate/16000;for(let i=0;i<input.length;i++){if(this.position<=0){this.buffer.push(Math.max(-32768,Math.min(32767,Math.round(input[i]*32767))));this.position+=ratio;}this.position--;if(this.buffer.length===320){const pcm=new Int16Array(this.buffer);this.port.postMessage(pcm.buffer,[pcm.buffer]);this.buffer=[];}}return true;}
}registerProcessor('pcm-capture',CaptureProcessor);
