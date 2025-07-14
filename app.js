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
        this.imageCanvas = document.getElementById('imageCanvas');
        this.detectionCanvas = document.getElementById('detectionCanvas');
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
            imageCanvas: this.imageCanvas,
            detectionCanvas: this.detectionCanvas,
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
            await this.detector.loadModel();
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
            this.displayImage(img);
            this.processImage(img);
        };
        img.src = imageSrc;
    }

    displayImage(img) {
        // Reset and show loading section
        this.resetProgress();
        this.loadingSection.style.display = 'block';
        
        // Scroll to loading section
        this.loadingSection.scrollIntoView({ behavior: 'smooth' });

        // Start progress - Step 1: Processing Image
        this.updateProgress(25, 'Processing Image', 'Preparing image for analysis...', 1);

        // Set up image canvas
        const ctx = this.imageCanvas.getContext('2d');
        
        // Calculate display size while maintaining aspect ratio
        const maxWidth = 400;
        const maxHeight = 300;
        
        let { width, height } = this.calculateDisplaySize(
            img.naturalWidth, 
            img.naturalHeight, 
            maxWidth, 
            maxHeight
        );

        // Set canvas size
        this.imageCanvas.width = width;
        this.imageCanvas.height = height;
        this.detectionCanvas.width = width;
        this.detectionCanvas.height = height;

        // Draw image
        ctx.drawImage(img, 0, 0, width, height);
    }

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
            // Step 2: AI Analysis
            this.updateProgress(50, 'AI Analysis', 'Loading AI model...', 2);
            
            // Add a small delay to show the progress
            await new Promise(resolve => setTimeout(resolve, 500));
            
            // Step 3: Detecting Diseases
            this.updateProgress(75, 'Detecting Diseases', 'Analyzing image for diseases...', 3);
            
            // Run detection
            const detections = await this.detector.detect(img);
            
            // Step 4: Generating Results
            this.updateProgress(100, 'Generating Results', 'Preparing detection results...', 4);
            
            // Add a small delay to show completion
            await new Promise(resolve => setTimeout(resolve, 500));
            
            // Hide loading and show results
            this.loadingSection.style.display = 'none';
            this.resultsSection.style.display = 'block';
            
            // Scroll to results
            this.resultsSection.scrollIntoView({ behavior: 'smooth' });
            
            // Display results
            this.displayResults(detections);
            
            // Always draw the detection canvas (with or without detections)
            this.drawDetections(detections, img);
            
        } catch (error) {
            this.loadingSection.style.display = 'none';
            this.showMessage(`❌ Detection error: ${error.message}`, 'error');
            console.error('Processing error:', error);
        }
    }

    displayResults(detections) {
        if (detections.length === 0) {
            this.results.innerHTML = `
                <div class="success">
                    <h4>✅ No diseases detected</h4>
                    <p>Great news! No rice plant diseases were detected in this image. The plant appears healthy.</p>
                </div>
            `;
            return;
        }

        // Group detections by disease class
        const groupedDetections = {};
        detections.forEach(detection => {
            if (!groupedDetections[detection.className]) {
                groupedDetections[detection.className] = [];
            }
            groupedDetections[detection.className].push(detection);
        });

        // Create results HTML with better organization
        let html = `
            <div class="success">
                <h4>🔬 Disease Analysis Complete</h4>
                <p>Detected ${detections.length} disease instance(s) of ${Object.keys(groupedDetections).length} type(s)</p>
            </div>
            
            <div class="disease-summary">
                <h3>📋 Disease Summary & Treatment Guide</h3>
        `;

        Object.keys(groupedDetections).forEach(diseaseName => {
            const diseaseDetections = groupedDetections[diseaseName];
            const avgConfidence = diseaseDetections.reduce((sum, d) => sum + d.confidence, 0) / diseaseDetections.length;
            
            // Add disease-specific information
            let diseaseInfo = '';
            switch(diseaseName) {
                case 'Bacterial_Leaf_Blight':
                    diseaseInfo = `
                        <div class="disease-info">
                            <p><strong>Treatment:</strong> Has no immediate cure, but some treatments can minimize its effects on rice plants. Chemical treatment with copper-based bactericides, such as copper hydroxide or copper oxychloride, are generally applied to inhibit the spread of bacteria.</p>
                            <p><strong>Prevention:</strong> Use resistant varieties like PSB Rc82, NSIC Rc154, or IR24. Maintain field sanitation, clean water for irrigation, and insect control that can carry the disease. Prevent over-fertilization, particularly nitrogen.</p>
                            <p><strong>Credits to Experts:</strong> IRRI, PhilRice, Niño-Liu, D. O., Ronald, P. C., & Bogdanove, A. J</p>
                        </div>
                    `;
                    break;
                case 'Leaf_Blast':
                    diseaseInfo = `
                        <div class="disease-info">
                            <p><strong>Treatment:</strong> Spray fungicides like tricyclazole, azoxystrobin, or isoprothiolane at initial infection stages. Use foliar sprays whenever necessary, particularly when booting and flowering. Pull out infected leaves where possible.</p>
                            <p><strong>Prevention:</strong> Use blast-resistant varieties such as NSIC Rc222, Rc216, or Rc160. Avoid excessive nitrogen fertilization, ensure good water management, and improve field drainage. Adopt crop rotation and clean plow-under residues.</p>
                            <p><strong>Credits to Experts:</strong> IRRI, Ou, S. H. Cruz, C. V., & Valent, B.</p>
                        </div>
                    `;
                    break;
                case 'Tungro':
                    diseaseInfo = `
                        <div class="disease-info">
                            <p><strong>Treatment:</strong> Utilize resistant rice varieties like IR64, Utri Merah, or Tn1. Treat with insecticides like imidacloprid, thiamethoxam, or buprofezin to manage the vector (green leafhoppers). Perform roguing or removal of infested plants to avoid further transmission.</p>
                            <p><strong>Prevention:</strong> Practice synchronized planting in a community to interrupt the life cycle of the vector. Keep borders around fields weed-free to limit alternate hosts. Shun staggered planting which is a generator of continuous host plant availability.</p>
                            <p><strong>Credits to Experts:</strong> International Rice Research Institute (IRRI). Philippine Rice Research Institute (PhilRice). Cabauatan, P. Q., Cabunagan, R. C., & Choi, I. R.</p>
                        </div>
                    `;
                    break;
            }
            
            html += `
                <div class="detection-item main-disease">
                    <div class="disease-header">
                        <h4>🦠 ${diseaseName.replace(/_/g, ' ')}</h4>
                        <p class="confidence">Found ${diseaseDetections.length} instance(s) - Avg. Confidence: ${(avgConfidence * 100).toFixed(1)}%</p>
                    </div>
                    ${diseaseInfo}
                </div>
            `;
        });

        html += '</div>';

        // Add detailed detection locations in a separate section
        html += `
            <div class="detection-details">
                <h3>📍 Detailed Detection Locations</h3>
                <div class="location-grid">
        `;
        
        detections.forEach((detection, index) => {
            html += `
                <div class="location-item">
                    <h4>${detection.className.replace(/_/g, ' ')} #${index + 1}</h4>
                    <p class="confidence">Confidence: ${(detection.confidence * 100).toFixed(1)}%</p>
                    <p class="coordinates">
                        Location: (${Math.round(detection.x1)}, ${Math.round(detection.y1)}) to 
                        (${Math.round(detection.x2)}, ${Math.round(detection.y2)})
                    </p>
                </div>
            `;
        });

        html += '</div></div>';

        this.results.innerHTML = html;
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
        if (!this.currentImage || !this.detectionCanvas) {
            this.showMessage('No detection results to export. Please analyze an image first.', 'error');
            return;
        }

        try {
            // Create a download link
            const link = document.createElement('a');
            
            // Convert canvas to blob and create download URL
            this.detectionCanvas.toBlob((blob) => {
                const url = URL.createObjectURL(blob);
                link.href = url;
                
                // Generate filename with timestamp
                const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
                link.download = `rice_disease_detection_${timestamp}.png`;
                
                // Trigger download
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                
                // Clean up the URL
                URL.revokeObjectURL(url);
                
                this.showMessage('Detection image exported successfully!', 'success');
            }, 'image/png', 0.95); // High quality PNG
            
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
