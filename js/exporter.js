/**
 * Video export module using MediaRecorder API
 */
class Exporter {
    constructor(canvas, audioEngine) {
        this.canvas = canvas;
        this.audioEngine = audioEngine;
        this.recorder = null;
        this.chunks = [];
        this.timerId = null;
        this.startTime = 0;
        this.uiTimerElement = document.getElementById('recording-time');
    }
    
    start() {
        if (!this.audioEngine || !this.audioEngine.context) {
            console.error("AudioEngine is not initialized.");
            return;
        }

        // 1. Get video stream from canvas (target 60fps)
        const canvasStream = this.canvas.captureStream(60);
        
        // 2. Get audio stream from context destination
        // Note: For this to work, the audio source must be CORS friendly or from same origin/blob
        const audioDestination = this.audioEngine.context.createMediaStreamDestination();
        this.audioEngine.analyzer.connect(audioDestination);
        
        const audioStream = audioDestination.stream;
        
        // 3. Combine streams
        const combinedStream = new MediaStream([
            ...canvasStream.getVideoTracks(),
            ...audioStream.getAudioTracks()
        ]);
        
        // 4. Initialize MediaRecorder
        const options = { mimeType: 'video/webm; codecs=vp9' };
        
        try {
            this.recorder = new MediaRecorder(combinedStream, options);
        } catch (e) {
            console.warn("VP9 not supported, falling back to default webm codec");
            try {
                this.recorder = new MediaRecorder(combinedStream, { mimeType: 'video/webm' });
            } catch(e) {
                console.warn("Default webm not supported, using browser default");
                this.recorder = new MediaRecorder(combinedStream);
            }
        }
        
        this.chunks = [];
        
        this.recorder.ondataavailable = (e) => {
            if (e.data && e.data.size > 0) {
                this.chunks.push(e.data);
            }
        };
        
        this.recorder.onstop = () => {
            this.downloadVideo();
            // Disconnect recording destination to not duplicate audio
            this.audioEngine.analyzer.disconnect(audioDestination);
        };
        
        // Start recording
        this.recorder.start(100); // collect 100ms chunks
        this.startTimer();
    }
    
    stop() {
        if (this.recorder && this.recorder.state !== 'inactive') {
            this.recorder.stop();
            this.stopTimer();
        }
    }
    
    downloadVideo() {
        if (this.chunks.length === 0) return;
        
        const blob = new Blob(this.chunks, { type: this.recorder.mimeType || 'video/webm' });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        document.body.appendChild(a);
        a.style.display = 'none';
        a.href = url;
        
        // Format filename with timestamp
        const date = new Date();
        const timestamp = `${date.getFullYear()}${(date.getMonth()+1).toString().padStart(2,'0')}${date.getDate().toString().padStart(2,'0')}_${date.getHours().toString().padStart(2,'0')}${date.getMinutes().toString().padStart(2,'0')}`;
        a.download = `SoniCan_Export_${timestamp}.webm`;
        
        a.click();
        
        // Cleanup
        setTimeout(() => {
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }, 100);
    }

    startTimer() {
        this.startTime = Date.now();
        if(this.uiTimerElement) {
            this.uiTimerElement.textContent = "00:00";
        }
        
        this.timerId = setInterval(() => {
            const elapsed = Math.floor((Date.now() - this.startTime) / 1000);
            const m = Math.floor(elapsed / 60).toString().padStart(2, '0');
            const s = (elapsed % 60).toString().padStart(2, '0');
            
            if(this.uiTimerElement) {
                this.uiTimerElement.textContent = `${m}:${s}`;
            }
        }, 1000);
    }

    stopTimer() {
        if (this.timerId) {
            clearInterval(this.timerId);
            this.timerId = null;
        }
    }
}

window.Exporter = Exporter;
