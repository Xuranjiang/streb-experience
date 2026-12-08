// Each track feeds one input bus. Additional sources can share that bus later.
export const bands = [
  {name:'Bass', range:'Below 180 Hz', type:'lowshelf', hz:180},
  {name:'Body', range:'180 Hz – 2.4 kHz', type:'peaking', hz:660},
  {name:'Texture', range:'Above 2.4 kHz', type:'highshelf', hz:2400}
];

export function makeChannel(context, source, volume) {
  const input = context.createGain();
  source.connect(input);
  let tail = input;
  const filters = bands.map(band => {
    const filter = context.createBiquadFilter();
    filter.type = band.type;
    filter.frequency.value = band.hz;
    filter.Q.value = .56;
    tail.connect(filter);
    tail = filter;
    return filter;
  });
  const analyser = context.createAnalyser();
  analyser.fftSize = 2048;
  const output = context.createGain();
  output.gain.value = volume;
  tail.connect(analyser).connect(output).connect(context.destination);
  const freq = new Uint8Array(analyser.frequencyBinCount);
  const wave = new Uint8Array(analyser.fftSize);
  const bin = hz => Math.round(hz * analyser.fftSize / context.sampleRate);
  const edges = [1, bin(180), bin(2400), Math.min(freq.length,bin(16000))];
  const levels = [0,0,0];
  return {
    focus(index, strength=0) {
      // Subtractive EQ keeps the selected band present without boosting peaks.
      filters.forEach((filter,i) => {
        const target = index === null || index === i ? 0 : -20 * strength;
        filter.gain.setTargetAtTime(target,context.currentTime,index===null?.14:.045);
      });
    },
    volume(value) { output.gain.setTargetAtTime(value,context.currentTime,.035); },
    measure() {
      analyser.getByteFrequencyData(freq);
      analyser.getByteTimeDomainData(wave);
      for(let b=0;b<3;b++){
        let sum=0;
        for(let i=edges[b];i<edges[b+1];i++)sum+=freq[i];
        levels[b]=sum/((edges[b+1]-edges[b])*255);
      }
      let squares=0;
      for(const v of wave)squares+=((v-128)/128)**2;
      return {bands:levels,level:Math.min(1,Math.sqrt(squares/wave.length)*2.6),wave};
    }
  };
}
