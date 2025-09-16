class YOLODetector {
    constructor() {
        // Sessions for both models
        this.baseSession = null;
        this.enhancedSession = null;
        this.inputName = '';
        this.outputNames = [];
        this.inputShape = [1, 3, 640, 640]; // Default YOLO input shape
        this.debugMode = true; // Enable debugging for YOLOv8

        // Rice Plant Disease Classes
        this.classNames = [
            'Bacterial_Leaf_Blight',
            'Leaf_Blast', 
            'Tungro'
        ];

        // Colors for each disease class
        this.classColors = [
            '#FF6B6B', // Red for Bacterial_Leaf_Blight
            '#FFB347', // Orange for Leaf_Blast  
            '#9370DB'  // Purple for Tungro
        ];
    }

    /**
     * Loads both base and enhanced ONNX models for rice disease detection.
     */
    async loadModels() {
        try {
            console.log('Loading ONNX models for comparison...');
            ort.env.wasm.wasmPaths = 'https://cdn.jsdelivr.net/npm/onnxruntime-web/dist/';

            // Load base model
            this.baseSession = await ort.InferenceSession.create('./weights/base_best.onnx', {
                executionProviders: ['wasm']
            });
            // Load enhanced model
            this.enhancedSession = await ort.InferenceSession.create('./weights/enhanced_best.onnx', {
                executionProviders: ['wasm']
            });

            // Use base model for input/output info
            this.inputName = this.baseSession.inputNames[0];
            this.outputNames = this.baseSession.outputNames;

            console.log('Base and enhanced models loaded successfully');
            return true;
        } catch (error) {
            console.error('Error loading models:', error);
            throw new Error(`Failed to load models: ${error.message}`);
        }
    }

    /**
     * Preprocesses the input image: resizes, pads, and converts to normalized tensor for model input.
     */
    preprocessImage(imageElement) {
        // Create canvas for preprocessing
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        
        // Set canvas size to model input size
        canvas.width = this.inputShape[3]; // 640
        canvas.height = this.inputShape[2]; // 640
        
        // Draw and resize image maintaining aspect ratio
        ctx.fillStyle = '#808080'; // Gray padding for YOLOv8
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Calculate scaling to maintain aspect ratio
        const scale = Math.min(canvas.width / imageElement.naturalWidth, canvas.height / imageElement.naturalHeight);
        const scaledWidth = imageElement.naturalWidth * scale;
        const scaledHeight = imageElement.naturalHeight * scale;
        const offsetX = (canvas.width - scaledWidth) / 2;
        const offsetY = (canvas.height - scaledHeight) / 2;
        
        // Draw image centered with padding
        ctx.drawImage(imageElement, offsetX, offsetY, scaledWidth, scaledHeight);
        
        // Get image data
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const pixels = imageData.data;
        
        // Convert to RGB tensor (CHW format) and normalize to [0,1]
        const tensorData = new Float32Array(3 * canvas.width * canvas.height);
        
        for (let i = 0; i < pixels.length; i += 4) {
            const pixelIndex = i / 4;
            const r = pixels[i] / 255.0;     // Red
            const g = pixels[i + 1] / 255.0; // Green  
            const b = pixels[i + 2] / 255.0; // Blue
            
            // CHW format: [C, H, W] - YOLOv8 expects RGB
            tensorData[pixelIndex] = r;                                    // Red channel
            tensorData[canvas.width * canvas.height + pixelIndex] = g;    // Green channel
            tensorData[2 * canvas.width * canvas.height + pixelIndex] = b; // Blue channel
        }
        
        return {
            data: tensorData,
            originalWidth: imageElement.naturalWidth,
            originalHeight: imageElement.naturalHeight,
            scaledWidth: canvas.width,
            scaledHeight: canvas.height
        };
    }

    /**
     * Runs inference on both models and returns their detection results for the given image.
     */
    async detectBoth(imageElement) {
        if (!this.baseSession || !this.enhancedSession) {
            throw new Error('Models not loaded. Call loadModels() first.');
        }

        try {
            console.log('Preprocessing image...');
            const preprocessed = this.preprocessImage(imageElement);
            const inputTensor = new ort.Tensor('float32', preprocessed.data, this.inputShape);
            const feeds = {};
            feeds[this.inputName] = inputTensor;

            // Run base model
            console.log('Running base model inference...');
            const baseResults = await this.baseSession.run(feeds);
            const baseOutputTensor = baseResults[this.outputNames[0]];
            let baseOutputData = baseOutputTensor.data;
            if (baseOutputTensor.dims.length === 3) {
                const [batch, dim1, dim2] = baseOutputTensor.dims;
                if (dim1 === (4 + this.classNames.length) && dim2 > dim1) {
                    baseOutputData = this.transposeOutput(baseOutputData, dim1, dim2);
                }
            }
            const baseDetections = this.processDetections(
                baseOutputData,
                preprocessed.originalWidth,
                preprocessed.originalHeight,
                preprocessed.scaledWidth,
                preprocessed.scaledHeight,
                0.25, // Base model confidence threshold
                0.7   // Base model IoU threshold
            );

            // Run enhanced model
            console.log('Running enhanced model inference...');
            const enhancedResults = await this.enhancedSession.run(feeds);
            const enhancedOutputTensor = enhancedResults[this.outputNames[0]];
            let enhancedOutputData = enhancedOutputTensor.data;
            if (enhancedOutputTensor.dims.length === 3) {
                const [batch, dim1, dim2] = enhancedOutputTensor.dims;
                if (dim1 === (4 + this.classNames.length) && dim2 > dim1) {
                    enhancedOutputData = this.transposeOutput(enhancedOutputData, dim1, dim2);
                }
            }
            const enhancedDetections = this.processDetections(
                enhancedOutputData,
                preprocessed.originalWidth,
                preprocessed.originalHeight,
                preprocessed.scaledWidth,
                preprocessed.scaledHeight,
                0.25, // Enhanced model confidence threshold
                0.65  // Enhanced model IoU threshold
            );

            return {
                base: baseDetections,
                enhanced: enhancedDetections
            };
        } catch (error) {
            console.error('Detection error:', error);
            throw new Error(`Detection failed: ${error.message}`);
        }
    }

    /**
     * Transposes model output from [rows, cols] to [cols, rows] format if needed.
     */
    transposeOutput(data, rows, cols) {
        // Transpose from [rows, cols] to [cols, rows]
        const transposed = new Float32Array(data.length);
        for (let i = 0; i < rows; i++) {
            for (let j = 0; j < cols; j++) {
                transposed[j * rows + i] = data[i * cols + j];
            }
        }
        return transposed;
    }

    /**
     * Converts raw model output into detection objects with bounding boxes, class, and confidence.
     */
    processDetections(output, originalWidth, originalHeight, scaledWidth, scaledHeight, confidenceThreshold = 0.40, iouThreshold = 0.4) {
        const detections = [];
        
        console.log('Output shape info:', {
            outputLength: output.length,
            expectedCols: 4 + this.classNames.length, // YOLOv8: x,y,w,h + classes (no objectness)
            numClasses: this.classNames.length
        });
        
        // YOLOv8 format: [x, y, w, h, class1_prob, class2_prob, class3_prob, ...]
        // Output is typically shaped as [batch, 4+classes, detections] -> flattened
        const numCols = 4 + this.classNames.length;
        const numDetections = output.length / numCols;
        
        console.log(`Processing ${numDetections} potential detections...`);
        
        for (let i = 0; i < numDetections; i++) {
            const offset = i * numCols;
            
            // Extract box coordinates (center format) - YOLOv8 format
            const centerX = output[offset];
            const centerY = output[offset + 1];
            const width = output[offset + 2];
            const height = output[offset + 3];
            
            // Extract class probabilities (no objectness in YOLOv8)
            const classProbs = [];
            for (let j = 0; j < this.classNames.length; j++) {
                classProbs.push(output[offset + 4 + j]);
            }
            
            // Find best class and confidence
            const maxClassProb = Math.max(...classProbs);
            const classIndex = classProbs.indexOf(maxClassProb);
            const confidence = maxClassProb; // In YOLOv8, class prob is the confidence
            
            // Filter by confidence threshold
            if (confidence > confidenceThreshold) {
                // Convert to corner coordinates and scale to original image
                const scaleX = originalWidth / scaledWidth;
                const scaleY = originalHeight / scaledHeight;
                
                const x1 = (centerX - width / 2) * scaleX;
                const y1 = (centerY - height / 2) * scaleY;
                const x2 = (centerX + width / 2) * scaleX;
                const y2 = (centerY + height / 2) * scaleY;
                
                detections.push({
                    x1: Math.max(0, x1),
                    y1: Math.max(0, y1),
                    x2: Math.min(originalWidth, x2),
                    y2: Math.min(originalHeight, y2),
                    confidence: confidence,
                    class: classIndex,
                    className: this.classNames[classIndex],
                    color: this.classColors[classIndex]
                });
            }
        }
        
        console.log(`Found ${detections.length} valid detections`);
        
        // Apply Non-Maximum Suppression
        return this.applyNMS(detections, iouThreshold);
    }

    /**
     * Applies Non-Maximum Suppression to filter overlapping detections by IoU threshold.
     */
    applyNMS(detections, iouThreshold) {
        // Sort by confidence
        detections.sort((a, b) => b.confidence - a.confidence);
        
        const results = [];
        const suppressed = new Set();
        
        for (let i = 0; i < detections.length; i++) {
            if (suppressed.has(i)) continue;
            
            results.push(detections[i]);
            
            for (let j = i + 1; j < detections.length; j++) {
                if (suppressed.has(j)) continue;
                
                if (detections[i].class === detections[j].class) {
                    const iou = this.calculateIoU(detections[i], detections[j]);
                    if (iou > iouThreshold) {
                        suppressed.add(j);
                    }
                }
            }
        }
        
        console.log(`After NMS: ${results.length} detections`);
        return results;
    }

    /**
     * Calculates Intersection over Union (IoU) between two bounding boxes.
     */
    calculateIoU(box1, box2) {
        const x1 = Math.max(box1.x1, box2.x1);
        const y1 = Math.max(box1.y1, box2.y1);
        const x2 = Math.min(box1.x2, box2.x2);
        const y2 = Math.min(box1.y2, box2.y2);
        
        if (x1 >= x2 || y1 >= y2) return 0;
        
        const intersection = (x2 - x1) * (y2 - y1);
        const area1 = (box1.x2 - box1.x1) * (box1.y2 - box1.y1);
        const area2 = (box2.x2 - box2.x1) * (box2.y2 - box2.y1);
        const union = area1 + area2 - intersection;
        
        return intersection / union;
    }

    /**
     * Draws the image and detection bounding boxes with labels on the given canvas.
     */
    drawDetections(canvas, detections, canvasWidth, canvasHeight, imageElement = null, originalWidth = null, originalHeight = null) {
        const ctx = canvas.getContext('2d');
        canvas.width = canvasWidth;
        canvas.height = canvasHeight;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Draw image first if provided
        if (imageElement) {
            ctx.drawImage(imageElement, 0, 0, canvasWidth, canvasHeight);
        }

        // Calculate scaling if original size is provided
        let scaleX = 1, scaleY = 1;
        if (originalWidth && originalHeight) {
            scaleX = canvasWidth / originalWidth;
            scaleY = canvasHeight / originalHeight;
        }

        // Draw detections
        detections.forEach((detection, index) => {
            const { x1, y1, x2, y2, confidence, className, color } = detection;
            // Scale coordinates
            const sx1 = x1 * scaleX;
            const sy1 = y1 * scaleY;
            const sx2 = x2 * scaleX;
            const sy2 = y2 * scaleY;
            ctx.strokeStyle = color;
            ctx.lineWidth = 3;
            ctx.strokeRect(sx1, sy1, sx2 - sx1, sy2 - sy1);
            const label = `${className} ${(confidence * 100).toFixed(1)}%`;
            ctx.font = '16px Arial';
            const textWidth = ctx.measureText(label).width;
            const textHeight = 20;
            ctx.fillStyle = color;
            ctx.fillRect(sx1, sy1 - textHeight - 5, textWidth + 10, textHeight + 5);
            ctx.fillStyle = 'white';
            ctx.fillText(label, sx1 + 5, sy1 - 8);
        });
    }
}
