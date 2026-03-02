/**
 * Canvas based visualizer module
 */
class Visualizer {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.animationId = null;
        
        // State
        this.audioEngine = null;
        this.isRunning = false;
        
        // Settings with defaults
        this.settings = {
            bgColor: '#000000',
            mainColor: '#ffffff',
            subColor: '#ffffff',
            sensitivity: 1.0,
            shape: 'circle',
            glow: true
        };
        
        this.resize();
    }
    
    resize() {
        // Handle DPI scaling for crisp rendering
        const dpr = window.devicePixelRatio || 1;
        const rect = this.canvas.parentElement.getBoundingClientRect();
        
        this.canvas.width = rect.width * dpr;
        this.canvas.height = rect.height * dpr;
        this.ctx.scale(dpr, dpr);
        
        this.width = rect.width;
        this.height = rect.height;
    }
    
    // --- Settings Updates ---
    
    setColors(bg, main, sub) {
        if(bg) this.settings.bgColor = bg;
        if(main) this.settings.mainColor = main;
        if(sub) this.settings.subColor = sub;
    }
    
    setSensitivity(value) {
        this.settings.sensitivity = parseFloat(value);
    }
    
    setShape(type) {
        this.settings.shape = type;
    }
    
    setGlow(enabled) {
        this.settings.glow = enabled;
    }
    
    // --- Playback Controls ---
    
    start(audioEngine) {
        this.audioEngine = audioEngine;
        this.isRunning = true;
        this.draw();
    }
    
    stop() {
        this.isRunning = false;
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
        
        // Clear canvas gracefully
        this.ctx.clearRect(0, 0, this.width, this.height);
    }
    
    // --- Render Loop ---
    
    draw() {
        if (!this.isRunning) return;
        
        this.animationId = requestAnimationFrame(() => this.draw());
        
        // Fade background for trail effect. Convert hex to rgba for trail effect
        const bgRgba = this.hexToRgba(this.settings.bgColor, 0.2);
        this.ctx.fillStyle = bgRgba;
        this.ctx.fillRect(0, 0, this.width, this.height);
        
        if (!this.audioEngine) return;
        
        const data = this.audioEngine.getFrequencyData();
        const energy = this.audioEngine.getAudioEnergy();
        
        if (!data) return;
        
        // Apply glow based on setting and global audio energy
        if (this.settings.glow) {
            this.ctx.shadowBlur = 20 + (energy.raw * 50 * this.settings.sensitivity);
            this.ctx.shadowColor = this.settings.mainColor;
        } else {
            this.ctx.shadowBlur = 0;
        }
        
        const cx = this.width / 2;
        const cy = this.height / 2;
        
        // Line styling
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';
        
        // Draw based on selected shape
        switch (this.settings.shape) {
            case 'circle':
                this.drawCircular(data, energy, cx, cy);
                break;
            case 'wave':
                this.drawWaveform(data, energy, cy);
                break;
            case 'bars':
                this.drawBars(data, energy, cy);
                break;
        }
    }
    
    // Convert hex color to rgba helper
    hexToRgba(hex, alpha) {
        let r = 0, g = 0, b = 0;
        // 3 digits
        if (hex.length == 4) {
            r = "0x" + hex[1] + hex[1];
            g = "0x" + hex[2] + hex[2];
            b = "0x" + hex[3] + hex[3];
        // 6 digits
        } else if (hex.length == 7) {
            r = "0x" + hex[1] + hex[2];
            g = "0x" + hex[3] + hex[4];
            b = "0x" + hex[5] + hex[6];
        }
        return `rgba(${+r}, ${+g}, ${+b}, ${alpha})`;
    }
    
    drawCircular(data, energy, cx, cy) {
        const baseRadius = Math.min(cx, cy) * 0.35 + (energy.bass * 60 * this.settings.sensitivity);
        const bufferLength = data.length;
        
        // Use a subset of data for better circular visual & smooth out
        const pointsCount = 180;
        const step = Math.floor(bufferLength / pointsCount);
        
        // Gradient for Circular: from Center to Outer
        const maxR = baseRadius + 200 * this.settings.sensitivity;
        const gradient = this.ctx.createRadialGradient(cx, cy, baseRadius * 0.5, cx, cy, maxR);
        gradient.addColorStop(0, this.settings.mainColor);
        gradient.addColorStop(1, this.settings.subColor);

        // Core fill pulsing with bass
        if (energy.bass > 0.3) {
            this.ctx.beginPath();
            this.ctx.arc(cx, cy, baseRadius * 0.85 * energy.bass, 0, Math.PI * 2);
            this.ctx.fillStyle = gradient;
            this.ctx.globalAlpha = 0.15 + (energy.bass * 0.2);
            this.ctx.fill();
            this.ctx.globalAlpha = 1.0;
        }

        // Draw multiple rings for a rich, layered effect
        const ringCount = 2;
        
        for (let j = 0; j < ringCount; j++) {
            this.ctx.beginPath();
            this.ctx.lineWidth = j === 0 ? 4 + (energy.raw * 4) : 1;
            this.ctx.strokeStyle = j === 0 ? gradient : this.settings.subColor;
            
            // Adjust opacity for outer rings
            if (j > 0) this.ctx.globalAlpha = 0.5;

            for (let i = 0; i <= pointsCount; i++) {
                const dataIndex = (i === pointsCount) ? 0 : i * step;
                
                // Add easing to value
                const rawValue = data[dataIndex] / 255.0;
                // Exaggerate peaks
                const value = Math.pow(rawValue, 1.5) * this.settings.sensitivity;
                
                // Ring separation multiplier
                const ringOffset = j > 0 ? (j * 30 * value) : 0;
                
                const r = baseRadius + (value * 150) + ringOffset;
                
                const angle = (i / pointsCount) * Math.PI * 2;
                // Rotate inner ring slightly based on energy
                const rotAngle = angle + (j === 0 ? energy.raw * 0.5 : 0);
                
                const x = cx + Math.cos(rotAngle) * r;
                const y = cy + Math.sin(rotAngle) * r;
                
                if (i === 0) {
                    this.ctx.moveTo(x, y);
                } else {
                    // Slight curving between points
                    this.ctx.lineTo(x, y); 
                }
            }
            
            this.ctx.closePath();
            this.ctx.stroke();
            this.ctx.globalAlpha = 1.0;
        }
    }
    
    drawWaveform(data, energy, cy) {
        const bufferLength = data.length;
        const pointsCount = Math.floor(bufferLength * 0.75); 
        const sliceWidth = this.width / pointsCount;
        
        // Gradient for Wave: Left to Right
        const gradient = this.ctx.createLinearGradient(0, 0, this.width, 0);
        gradient.addColorStop(0, this.settings.subColor);
        gradient.addColorStop(0.5, this.settings.mainColor);
        gradient.addColorStop(1, this.settings.subColor);
        
        for (let layer = 0; layer < 2; layer++) {
            this.ctx.beginPath();
            this.ctx.lineWidth = layer === 0 ? 3 + (energy.bass * 3) : 1;
            this.ctx.strokeStyle = layer === 0 ? gradient : this.settings.subColor;
            
            if (layer > 0) this.ctx.globalAlpha = 0.3 + (energy.mid * 0.5);
            
            let x = 0;
            
            for (let i = 0; i < pointsCount; i++) {
                const rawValue = data[i] / 255.0;
                // Exaggerate highers, smooth lowers
                const value = Math.pow(rawValue, 1.2) * this.settings.sensitivity;
                
                // Flip direction randomly and add layer height variation
                const dir = (i % 2 === 0 ? 1 : -1);
                const layerOffset = layer === 0 ? 1 : 0.6;
                const y = cy + (value * this.height * 0.4 * dir * layerOffset);
                
                if (i === 0) {
                    this.ctx.moveTo(x, y);
                } else {
                    const prevX = x - sliceWidth;
                    const prevVal = Math.pow(data[i-1] / 255.0, 1.2) * this.settings.sensitivity;
                    const prevY = cy + (prevVal * this.height * 0.4 * ((i-1) % 2 === 0 ? 1 : -1) * layerOffset);
                    
                    const xc = (prevX + x) / 2;
                    const yc = (prevY + y) / 2;
                    this.ctx.quadraticCurveTo(prevX, prevY, xc, yc);
                }
                
                x += sliceWidth;
            }
            
            this.ctx.lineTo(this.width, cy);
            this.ctx.stroke();
            this.ctx.globalAlpha = 1.0;
        }
        
        // Add a clean center line
        this.ctx.beginPath();
        this.ctx.moveTo(0, cy);
        this.ctx.lineTo(this.width, cy);
        this.ctx.lineWidth = 1;
        this.ctx.strokeStyle = this.settings.mainColor;
        this.ctx.globalAlpha = 0.5;
        this.ctx.stroke();
        this.ctx.globalAlpha = 1.0;
    }
    
    drawBars(data, energy, cy) {
        const bufferLength = data.length;
        const barCount = 100; // More bars for a smoother look
        const step = Math.floor((bufferLength * 0.6) / barCount); // Ignore highest frequencies
        
        const barWidth = (this.width / barCount) * 0.6;
        const barGap = (this.width / barCount) * 0.4;
        let x = barGap / 2;
        
        for (let i = 0; i < barCount; i++) {
            const dataIndex = i * step;
            // Smooth bars out toward the edges visually
            const rawValue = data[dataIndex] / 255.0;
            const value = Math.pow(rawValue, 1.4) * this.settings.sensitivity;
            // Cap height and ensure minimum height
            const barHeight = Math.max(4, value * this.height * 0.7);
            
            // Gradient: Bottom to Top of the bar
            const barY = cy - barHeight / 2;
            const gradient = this.ctx.createLinearGradient(0, barY + barHeight, 0, barY);
            // Lower = sub, Higher = main
            gradient.addColorStop(0, this.settings.subColor);
            gradient.addColorStop(1, this.settings.mainColor);
            
            this.ctx.fillStyle = gradient;
            
            // Round bar ends
            this.ctx.lineCap = 'round';
            this.ctx.lineJoin = 'round';
            this.ctx.beginPath();
            
            const radius = Math.min(barWidth / 2, barHeight / 2);
            this.ctx.roundRect(x, barY, barWidth, barHeight, radius);
            this.ctx.fill();
            
            // Add subtle top/bottom cap highlight
            if (value > 0.4 && this.settings.glow) {
                this.ctx.fillStyle = this.settings.mainColor;
                this.ctx.globalAlpha = 0.5;
                this.ctx.beginPath();
                this.ctx.arc(x + barWidth/2, barY + radius, radius*1.5, 0, Math.PI*2);
                this.ctx.arc(x + barWidth/2, barY + barHeight - radius, radius*1.5, 0, Math.PI*2);
                this.ctx.fill();
                this.ctx.globalAlpha = 1.0;
            }
            
            x += barWidth + barGap;
        }
    }
}

window.Visualizer = Visualizer;
