/**
 * Audio processing module using Web Audio API
 */
class AudioEngine {
    constructor() {
        this.context = null;
        this.analyzer = null;
        this.audioElement = new Audio();
        this.source = null;
        
        // Data arrays for frequency analysis
        this.dataArray = null;
        this.bufferLength = 0;
        this.smoothingTimeConstant = 0.85;

        // Playback state
        this.isInitialized = false;
        
        // Handle audio element events to keep UI in sync if needed
        this.audioElement.addEventListener('ended', () => {
            if(this.onEnded) this.onEnded();
        });
    }

    init() {
        if (this.isInitialized) return;
        
        // Create context on user interaction to comply with browser autoplay policies
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        this.context = new AudioContext();
        
        this.analyzer = this.context.createAnalyser();
        this.analyzer.fftSize = 2048; // Higher size = more frequency detail
        this.analyzer.smoothingTimeConstant = this.smoothingTimeConstant;
        
        this.bufferLength = this.analyzer.frequencyBinCount;
        this.dataArray = new Uint8Array(this.bufferLength);
        
        this.source = this.context.createMediaElementSource(this.audioElement);
        this.source.connect(this.analyzer);
        this.analyzer.connect(this.context.destination);
        
        this.isInitialized = true;
    }

    async load(url) {
        if (!this.isInitialized) this.init();
        
        this.audioElement.src = url;
        this.audioElement.load();
        
        // Resume context if it was suspended (e.g. by browser policy)
        if (this.context.state === 'suspended') {
            await this.context.resume();
        }
        
        return new Promise((resolve, reject) => {
            this.audioElement.oncanplay = resolve;
            this.audioElement.onerror = reject;
        });
    }

    play() {
        if (!this.isInitialized) return;
        this.audioElement.play();
    }

    pause() {
        if (!this.isInitialized) return;
        this.audioElement.pause();
    }

    stop() {
        if (!this.isInitialized) return;
        this.audioElement.pause();
        this.audioElement.currentTime = 0;
    }

    setSmoothing(value) {
        this.smoothingTimeConstant = parseFloat(value);
        if (this.analyzer) {
            this.analyzer.smoothingTimeConstant = this.smoothingTimeConstant;
        }
    }

    getFrequencyData() {
        if (!this.isInitialized) return null;
        this.analyzer.getByteFrequencyData(this.dataArray);
        return this.dataArray;
    }

    getAudioEnergy() {
        if (!this.isInitialized) return { bass: 0, mid: 0, high: 0, raw: 0 };
        
        this.analyzer.getByteFrequencyData(this.dataArray);
        
        let bassSum = 0;
        let midSum = 0;
        let highSum = 0;
        
        // Frequency bands approximation based on 2048 fftSize (1024 bins)
        // Sample rate is usually 44100Hz, so each bin is ~21.5Hz
        const bassEnd = 12; // ~250Hz
        const midEnd = 140; // ~3000Hz
        const highEnd = 512; // ~11000Hz
        
        for (let i = 0; i < highEnd; i++) {
            const value = this.dataArray[i];
            
            if (i < bassEnd) {
                bassSum += value;
            } else if (i < midEnd) {
                midSum += value;
            } else {
                highSum += value;
            }
        }
        
        // Normalize values (0 to 1)
        const bass = bassSum / (bassEnd * 255);
        const mid = midSum / ((midEnd - bassEnd) * 255);
        const high = highSum / ((highEnd - midEnd) * 255);
        
        // Raw overall energy
        let total = 0;
        for(let i=0; i<this.bufferLength; i++) {
            total += this.dataArray[i];
        }
        const raw = total / (this.bufferLength * 255);

        return { bass, mid, high, raw };
    }
}

window.AudioEngine = AudioEngine;
