class YOLOInterface {
    constructor() {
        this.detector = new YOLODetector();
        this.currentImage = null;
        this.isModelLoaded = false;
        
        this.initializeElements();
        this.setupEventListeners();
        this.loadModel();
    }

    initializeElements() {
        this.uploadArea = document.getElementById('uploadArea');
        this.fileInput = document.getElementById('fileInput');
        this.loadingSection = document.getElementById('loadingSection');
        this.resultsSection = document.getElementById('resultsSection');
    // Removed imageCanvas reference
        this.baseDetectionCanvas = document.getElementById('baseDetectionCanvas');
        this.enhancedDetectionCanvas = document.getElementById('enhancedDetectionCanvas');
        this.results = document.getElementById('results');
        this.resetBtn = document.getElementById('resetBtn');
        this.exportBtn = document.getElementById('exportBtn');
        this.quickStartBtn = document.getElementById('quickStartBtn');

        // Progress bar elements
        this.progressFill = document.getElementById('progressFill');
        this.progressPercent = document.getElementById('progressPercent');
        this.loadingTitle = document.getElementById('loadingTitle');
        this.loadingStatus = document.getElementById('loadingStatus');
        this.step1 = document.getElementById('step1');
        this.step2 = document.getElementById('step2');
        this.step3 = document.getElementById('step3');
        this.step4 = document.getElementById('step4');

        // Check if all elements are found
        const elements = {
            uploadArea: this.uploadArea,
            fileInput: this.fileInput,
            loadingSection: this.loadingSection,
            resultsSection: this.resultsSection,
            baseDetectionCanvas: this.baseDetectionCanvas,
            enhancedDetectionCanvas: this.enhancedDetectionCanvas,
            results: this.results,
            resetBtn: this.resetBtn,
            exportBtn: this.exportBtn,
            quickStartBtn: this.quickStartBtn,
            progressFill: this.progressFill,
            progressPercent: this.progressPercent,
            loadingTitle: this.loadingTitle,
            loadingStatus: this.loadingStatus
        };

        const missingElements = Object.entries(elements).filter(([name, element]) => !element);
        if (missingElements.length > 0) {
            console.error('Missing elements:', missingElements.map(([name]) => name));
        } else {
            console.log('✅ All interface elements found successfully');
        }
    }

    setupEventListeners() {
        // File input change
        this.fileInput.addEventListener('change', (e) => {
            if (e.target.files.length > 0) {
                this.handleFile(e.target.files[0]);
            }
        });

        // Drag and drop
        this.uploadArea.addEventListener('click', () => {
            this.fileInput.click();
        });

        this.uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            this.uploadArea.classList.add('drag-over');
        });

        this.uploadArea.addEventListener('dragleave', () => {
            this.uploadArea.classList.remove('drag-over');
        });

        this.uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            this.uploadArea.classList.remove('drag-over');
            
            const files = e.dataTransfer.files;
            if (files.length > 0) {
                this.handleFile(files[0]);
            }
        });

        // Reset button
        this.resetBtn.addEventListener('click', () => {
            this.resetInterface();
        });

        // Export button
        this.exportBtn.addEventListener('click', () => {
            this.exportDetectionImage();
        });

        // Quick start button
        this.quickStartBtn.addEventListener('click', () => {
            document.getElementById('detection').scrollIntoView({ behavior: 'smooth' });
        });

        // Navigation smooth scrolling
        document.querySelectorAll('.nav-link').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const targetId = link.getAttribute('href').substring(1); // Remove the # 
                const targetElement = document.getElementById(targetId);
                if (targetElement) {
                    targetElement.scrollIntoView({ behavior: 'smooth' });
                } else {
                    console.warn(`Navigation target not found: ${targetId}`);
                }
            });
        });
    }

    async loadModel() {
        try {
            await this.detector.loadModels();
            this.isModelLoaded = true;
            console.log('Model loaded successfully');
        } catch (error) {
            this.showMessage(`Error loading model: ${error.message}`, 'error');
            console.error('Model loading error:', error);
        }
    }

    handleFile(file) {
        if (!this.isModelLoaded) {
            this.showMessage('Please wait for the model to load first.', 'error');
            return;
        }

        if (!file.type.startsWith('image/')) {
            this.showMessage('Please select a valid image file.', 'error');
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            this.loadImage(e.target.result);
        };
        reader.readAsDataURL(file);
    }

    loadImage(imageSrc) {
        const img = new Image();
        img.onload = () => {
            this.currentImage = img;
            // Removed displayImage(img); as imageCanvas is not used
            this.processImage(img);
        };
        img.src = imageSrc;
    }

    // Removed displayImage method as imageCanvas is not used

    calculateDisplaySize(originalWidth, originalHeight, maxWidth, maxHeight) {
        const aspectRatio = originalWidth / originalHeight;
        
        let width = maxWidth;
        let height = width / aspectRatio;
        
        if (height > maxHeight) {
            height = maxHeight;
            width = height * aspectRatio;
        }
        
        return { width, height };
    }

    // Progress Bar Control Methods
    updateProgress(percentage, title, status, stepNumber) {
        if (this.progressFill) {
            this.progressFill.style.width = `${percentage}%`;
        }
        if (this.progressPercent) {
            this.progressPercent.textContent = `${percentage}%`;
        }
        if (this.loadingTitle && title) {
            this.loadingTitle.textContent = title;
        }
        if (this.loadingStatus && status) {
            this.loadingStatus.textContent = status;
        }
        
        // Update step indicators
        if (stepNumber) {
            this.updateSteps(stepNumber);
        }
    }

    updateSteps(currentStep) {
        const steps = [this.step1, this.step2, this.step3, this.step4];
        
        steps.forEach((step, index) => {
            if (!step) return;
            
            step.classList.remove('active', 'completed');
            
            if (index + 1 < currentStep) {
                step.classList.add('completed');
            } else if (index + 1 === currentStep) {
                step.classList.add('active');
            }
        });
    }

    resetProgress() {
        this.updateProgress(0, 'Analyzing your image...', 'Preparing image for analysis', 1);
        const steps = [this.step1, this.step2, this.step3, this.step4];
        steps.forEach(step => {
            if (step) {
                step.classList.remove('active', 'completed');
            }
        });
    }

    async processImage(img) {
        try {
            // Show loading section before analysis
            this.loadingSection.style.display = 'block';
            this.resultsSection.style.display = 'none';

            // Step 2: AI Analysis
            this.updateProgress(50, 'AI Analysis', 'Loading AI models...', 2);
            await new Promise(resolve => setTimeout(resolve, 500));

            // Step 3: Detecting Diseases
            this.updateProgress(75, 'Detecting Diseases', 'Analyzing image for diseases...', 3);

            // Run both models
            const results = await this.detector.detectBoth(img);

            // Step 4: Generating Results
            this.updateProgress(100, 'Generating Results', 'Preparing detection results...', 4);
            await new Promise(resolve => setTimeout(resolve, 500));

            // Hide loading and show results
            this.loadingSection.style.display = 'none';
            this.resultsSection.style.display = 'block';
            this.resultsSection.scrollIntoView({ behavior: 'smooth' });

            // Display side-by-side results
            this.displayComparisonResults(results.base, results.enhanced);

            // Draw base model detections (optionally add enhanced canvas)
            const originalWidth = img.naturalWidth;
            const originalHeight = img.naturalHeight;
            this.drawComparisonDetections(results.base, results.enhanced, img, originalWidth, originalHeight);
        } catch (error) {
            this.loadingSection.style.display = 'none';
            this.showMessage(`❌ Detection error: ${error.message}`, 'error');
            console.error('Processing error:', error);
        }
    }

    displayComparisonResults(baseDetections, enhancedDetections) {
        let html = `<div class="image-comparison">
            <div class="image-box">
                <h3>Base Model</h3>`;
            if (baseDetections.length === 0) {
                html += `<div class="success"><h4>✅ No diseases detected</h4><p>No rice plant diseases detected by the base model.</p></div>`;
            } else {
                html += `<div class="detection-cards">`;
                baseDetections.forEach(det => {
                    html += `<div class="detection-card">
                        <div class="detection-label">${det.className.replace(/_/g, ' ')}</div>
                        <div class="detection-confidence">Confidence: <span>${det.confidence.toFixed(3)}</span></div>
                        <div class="detection-bbox">Box: <span>(${det.x1.toFixed(0)}, ${det.y1.toFixed(0)}, ${det.x2.toFixed(0)}, ${det.y2.toFixed(0)})</span></div>
                    </div>`;
                });
                html += `</div>`;
            }
        html += `</div>
            <div class="image-box">
                <h3>Enhanced Model</h3>`;
            if (enhancedDetections.length === 0) {
                html += `<div class="success"><h4>✅ No diseases detected</h4><p>No rice plant diseases detected by the enhanced model.</p></div>`;
            } else {
                html += `<div class="detection-cards">`;
                enhancedDetections.forEach(det => {
                    html += `<div class="detection-card">
                        <div class="detection-label">${det.className.replace(/_/g, ' ')}</div>
                        <div class="detection-confidence">Confidence: <span>${det.confidence.toFixed(3)}</span></div>
                        <div class="detection-bbox">Box: <span>(${det.x1.toFixed(0)}, ${det.y1.toFixed(0)}, ${det.x2.toFixed(0)}, ${det.y2.toFixed(0)})</span></div>
                    </div>`;
                });
                html += `</div>`;
            }
        html += `</div></div>`;
        this.results.innerHTML = html;
    }
    drawComparisonDetections(baseDetections, enhancedDetections, img) {
        // Set canvas sizes
        const maxWidth = 400;
        const maxHeight = 300;
        let { width, height } = this.calculateDisplaySize(img.naturalWidth, img.naturalHeight, maxWidth, maxHeight);
        const originalWidth = arguments[3] || img.naturalWidth;
        const originalHeight = arguments[4] || img.naturalHeight;
        if (this.baseDetectionCanvas) {
            this.detector.drawDetections(this.baseDetectionCanvas, baseDetections, width, height, img, originalWidth, originalHeight);
        }
        if (this.enhancedDetectionCanvas) {
            this.detector.drawDetections(this.enhancedDetectionCanvas, enhancedDetections, width, height, img, originalWidth, originalHeight);
        }
    }

    drawDetections(detections, originalImage) {
        const canvas = this.detectionCanvas;
        const ctx = canvas.getContext('2d');
        
        // Clear canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        // First, draw the original image on the detection canvas
        ctx.drawImage(originalImage, 0, 0, canvas.width, canvas.height);
        
        // Calculate scale factors
        const scaleX = canvas.width / originalImage.naturalWidth;
        const scaleY = canvas.height / originalImage.naturalHeight;
        
        // Draw each detection
        detections.forEach((detection, index) => {
            const x1 = detection.x1 * scaleX;
            const y1 = detection.y1 * scaleY;
            const x2 = detection.x2 * scaleX;
            const y2 = detection.y2 * scaleY;
            const width = x2 - x1;
            const height = y2 - y1;
            
            // Draw bounding box
            ctx.strokeStyle = detection.color;
            ctx.lineWidth = 3;
            ctx.strokeRect(x1, y1, width, height);
            
            // Draw label background with some padding
            const label = `${detection.className.replace(/_/g, ' ')} ${(detection.confidence * 100).toFixed(1)}%`;
            ctx.font = 'bold 14px Arial';
            const textMetrics = ctx.measureText(label);
            const textWidth = textMetrics.width + 12;
            const textHeight = 22;
            
            // Draw label background
            ctx.fillStyle = detection.color;
            ctx.fillRect(x1, y1 - textHeight - 2, textWidth, textHeight);
            
            // Draw label text
            ctx.fillStyle = 'white';
            ctx.fillText(label, x1 + 6, y1 - 8);
        });
    }

    showMessage(message, type) {
        // Create message in results section
        const messageDiv = document.createElement('div');
        messageDiv.className = type;
        messageDiv.innerHTML = message;
        
        this.results.innerHTML = '';
        this.results.appendChild(messageDiv);
        
        // Show results section if error occurred
        if (type === 'error') {
            this.loadingSection.style.display = 'none';
            this.resultsSection.style.display = 'block';
            this.resultsSection.scrollIntoView({ behavior: 'smooth' });
        }
    }

    resetInterface() {
        this.loadingSection.style.display = 'none';
        this.resultsSection.style.display = 'none';
        this.fileInput.value = '';
        this.currentImage = null;
        
        // Reset progress bar
        this.resetProgress();
        
        // Clear canvases
        const imgCtx = this.imageCanvas.getContext('2d');
        const detCtx = this.detectionCanvas.getContext('2d');
        imgCtx.clearRect(0, 0, this.imageCanvas.width, this.imageCanvas.height);
        detCtx.clearRect(0, 0, this.detectionCanvas.width, this.detectionCanvas.height);
        
        // Clear results
        this.results.innerHTML = '';
        
        // Scroll back to upload section
        document.getElementById('detection').scrollIntoView({ behavior: 'smooth' });
    }

    exportDetectionImage() {
        if (!this.currentImage || (!this.baseDetectionCanvas && !this.enhancedDetectionCanvas)) {
            this.showMessage('No detection results to export. Please analyze an image first.', 'error');
            return;
        }

        try {
            // Export base model canvas by default
            const canvasToExport = this.baseDetectionCanvas || this.enhancedDetectionCanvas;
            const link = document.createElement('a');
            canvasToExport.toBlob((blob) => {
                const url = URL.createObjectURL(blob);
                link.href = url;
                const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
                link.download = `rice_disease_detection_${timestamp}.png`;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                URL.revokeObjectURL(url);
                this.showMessage('Detection image exported successfully!', 'success');
            }, 'image/png', 0.95);
        } catch (error) {
            console.error('Export error:', error);
            this.showMessage('Failed to export image. Please try again.', 'error');
        }
    }
}

// Initialize the application when page loads
document.addEventListener('DOMContentLoaded', () => {
    new YOLOInterface();
});
