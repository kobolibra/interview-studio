import {afterEach, expect, it, vi} from 'vitest';
import {AudioIO} from '../src/audio';

afterEach(() => vi.unstubAllGlobals());

it('stops a microphone track granted after the session has been paused', async () => {
 const stop = vi.fn();
 let grant!: (stream: MediaStream) => void;
 const permission = new Promise<MediaStream>(resolve => { grant = resolve; });
 const requestMicrophone = vi.fn(() => permission);
 class MockContext {
  state = 'running';
  async resume() {}
  async close() { this.state = 'closed'; }
 }
 vi.stubGlobal('AudioContext', MockContext);
 vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: requestMicrophone } });
 const audio = new AudioIO();
 const onPCM = vi.fn();
 const opening = audio.open(onPCM);
 await vi.waitFor(() => expect(requestMicrophone).toHaveBeenCalledOnce());
 audio.close();
 grant({ getTracks: () => [{ stop }] } as unknown as MediaStream);
 await opening;
 expect(stop).toHaveBeenCalledOnce();
 expect(onPCM).not.toHaveBeenCalled();
});
