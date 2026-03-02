/**
 * Audio Visualizer App - Main Entry Point
 * Event listeners and UI state management
 */

document.addEventListener('DOMContentLoaded', () => {
    // UI Elements
    const elements = {
        audioFile: document.getElementById('audio-file'),
        fileName: document.getElementById('file-name'),
        btnPlay: document.getElementById('btn-play'),
        btnStop: document.getElementById('btn-stop'),
        btnExport: document.getElementById('btn-export'),
        canvas: document.getElementById('visualizer-canvas'),
        dropOverlay: document.getElementById('drop-overlay'),
        mainContainer: document.querySelector('.visualizer-container'),
        recordingTime: document.getElementById('recording-time'),
        // Settings
        colorBg: document.getElementById('color-bg'),
        colorMain: document.getElementById('color-main'),
        colorSub: document.getElementById('color-sub'),
        sensitivity: document.getElementById('sensitivity'),
        smoothing: document.getElementById('smoothing'),
        shapeType: document.getElementById('shape-type'),
        glowEffect: document.getElementById('glow-effect')
    };

    // App State
    let isPlaying = false;
    let isExporting = false;
    let audioFileUrl = null;

    // Initialize Modules (Audio, Visualizer, Exporter)
    const audioEngine = new AudioEngine();
    const visualizer = new Visualizer(elements.canvas);
    const exporter = new Exporter(elements.canvas, audioEngine);

    // --- File Handling ---

    const handleFileSelect = (file) => {
        if (!file || !file.type.startsWith('audio/')) {
            alert('Please select a valid audio file.');
            return;
        }

        elements.fileName.textContent = file.name;
        
        // Revoke previous URL if exists
        if (audioFileUrl) {
            URL.revokeObjectURL(audioFileUrl);
        }
        
        audioFileUrl = URL.createObjectURL(file);
        
        // Load into audio engine
        audioEngine.load(audioFileUrl).then(() => {
            enableControls(true);
        }).catch(err => {
            console.error("Audio Load Error:", err);
            alert("Failed to load audio file.");
        });
    };

    elements.audioFile.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            handleFileSelect(e.target.files[0]);
        }
    });

    // --- Drag and Drop ---

    elements.mainContainer.addEventListener('dragover', (e) => {
        e.preventDefault();
        elements.dropOverlay.classList.remove('hidden');
    });

    elements.mainContainer.addEventListener('dragleave', (e) => {
        e.preventDefault();
        elements.dropOverlay.classList.add('hidden');
    });

    elements.mainContainer.addEventListener('drop', (e) => {
        e.preventDefault();
        elements.dropOverlay.classList.add('hidden');
        
        if (e.dataTransfer.files.length > 0) {
            handleFileSelect(e.dataTransfer.files[0]);
        }
    });

    // --- Playback Controls ---

    const enableControls = (enabled) => {
        elements.btnPlay.disabled = !enabled;
        if (enabled && isPlaying) elements.btnStop.disabled = false;
        elements.btnExport.disabled = !enabled;
    };

    elements.btnPlay.addEventListener('click', () => {
        if (!isPlaying) {
            // Start playback
            audioEngine.play();
            visualizer.start(audioEngine);
            
            isPlaying = true;
            elements.btnPlay.textContent = '⏸ Pause';
            elements.btnStop.disabled = false;
        } else {
            // Pause playback
            audioEngine.pause();
            
            isPlaying = false;
            elements.btnPlay.textContent = '▶ Play';
        }
    });

    elements.btnStop.addEventListener('click', () => {
        if (isPlaying) {
            // Stop playback
            audioEngine.stop();
            visualizer.stop();
            
            isPlaying = false;
            elements.btnPlay.textContent = '▶ Play';
            elements.btnStop.disabled = true;
        }
    });

    // --- Exporting Controls ---

    elements.btnExport.addEventListener('click', () => {
        if (!isExporting) {
            startExport();
        } else {
            // Cancel export
            stopExport();
        }
    });

    function startExport() {
        if (!audioEngine.isInitialized) return;
        
        isExporting = true;
        elements.btnExport.textContent = '■ Cancel Export';
        elements.btnExport.classList.add('is-recording');
        elements.recordingTime.classList.remove('hidden');
        elements.recordingTime.textContent = '00:00';
        
        // Ensure playback starts from beginning
        audioEngine.stop();
        visualizer.stop();
        
        // Start recording then playback
        exporter.start();
        audioEngine.play();
        visualizer.start(audioEngine);
        
        isPlaying = true;
        elements.btnPlay.textContent = '⏸ Pause';
        elements.btnStop.disabled = false;
        
        // Disable other interactions during export
        elements.audioFile.disabled = true;
        elements.btnPlay.disabled = true;
    }

    function stopExport() {
        isExporting = false;
        elements.btnExport.textContent = '🎬 Export Video';
        elements.btnExport.classList.remove('is-recording');
        elements.recordingTime.classList.add('hidden');
        
        // Stop recording & Download
        exporter.stop();
        
        // Stop playback
        audioEngine.stop();
        visualizer.stop();
        isPlaying = false;
        elements.btnPlay.textContent = '▶ Play';
        elements.btnStop.disabled = true;
        
        // Re-enable interactions
        elements.audioFile.disabled = false;
        elements.btnPlay.disabled = false;
    }
    
    // Auto stop export when audio ends
    audioEngine.onEnded = () => {
        if (isExporting) {
            stopExport();
            alert("Export complete! Video is downloading.");
        } else if (isPlaying) {
            elements.btnStop.click(); // Reset normal playback state
        }
    };

    // --- Settings Changes ---
    
    // Helper to update colors
    const updateColors = () => {
        visualizer.setColors(
            elements.colorBg.value,
            elements.colorMain.value,
            elements.colorSub.value
        );
    };
    
    elements.colorBg.addEventListener('input', updateColors);
    elements.colorMain.addEventListener('input', updateColors);
    elements.colorSub.addEventListener('input', updateColors);
    
    elements.sensitivity.addEventListener('input', (e) => visualizer.setSensitivity(e.target.value));
    elements.shapeType.addEventListener('change', (e) => visualizer.setShape(e.target.value));
    elements.glowEffect.addEventListener('change', (e) => visualizer.setGlow(e.target.checked));
    elements.smoothing.addEventListener('input', (e) => audioEngine.setSmoothing(e.target.value));

    // Handle Window Resize
    window.addEventListener('resize', () => {
        if(visualizer) visualizer.resize();
    });
});
