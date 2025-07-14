class YOLODetector {
    constructor() {
        this.session = null;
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

    async loadModel() {
        try {
            console.log('Loading ONNX model...');
            
            // Configure ONNX Runtime
            ort.env.wasm.wasmPaths = 'https://cdn.jsdelivr.net/npm/onnxruntime-web/dist/';
            
            this.session = await ort.InferenceSession.create('./weights/best.onnx', {
                executionProviders: ['wasm']
            });
            
            console.log('Model loaded successfully');
            
            // Get input and output information
            this.inputName = this.session.inputNames[0];
            this.outputNames = this.session.outputNames;
            
            console.log('Input name:', this.inputName);
            console.log('Output names:', this.outputNames);
            
            return true;
        } catch (error) {
            console.error('Error loading model:', error);
            throw new Error(`Failed to load model: ${error.message}`);
        }
    }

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

    async detect(imageElement) {
        if (!this.session) {
            throw new Error('Model not loaded. Call loadModel() first.');
        }

        try {
            console.log('Preprocessing image...');
            const preprocessed = this.preprocessImage(imageElement);
            
            // Create input tensor
            const inputTensor = new ort.Tensor('float32', preprocessed.data, this.inputShape);
            
            console.log('Input tensor shape:', this.inputShape);
            console.log('Running inference...');
            const feeds = {};
            feeds[this.inputName] = inputTensor;
            
            const results = await this.session.run(feeds);
            console.log('Inference complete');
            
            // Log output info for debugging
            const outputTensor = results[this.outputNames[0]];
            console.log('Output tensor shape:', outputTensor.dims);
            console.log('Output tensor size:', outputTensor.data.length);
            
            // Process results based on YOLOv8 output format
            let outputData = outputTensor.data;
            
            // YOLOv8 outputs are often transposed, check if we need to reshape
            if (outputTensor.dims.length === 3) {
                // Shape is likely [batch, boxes, features] or [batch, features, boxes]
                const [batch, dim1, dim2] = outputTensor.dims;
                console.log(`Output dimensions: batch=${batch}, dim1=${dim1}, dim2=${dim2}`);
                
                // If features are in dim1 (like [1, 7, 8400]), transpose to [1, 8400, 7]
                if (dim1 === (4 + this.classNames.length) && dim2 > dim1) {
                    console.log('Transposing output tensor...');
                    outputData = this.transposeOutput(outputData, dim1, dim2);
                }
            }
            
            const detections = this.processDetections(
                outputData, 
                preprocessed.originalWidth, 
                preprocessed.originalHeight,
                preprocessed.scaledWidth,
                preprocessed.scaledHeight
            );
            
            return detections;
        } catch (error) {
            console.error('Detection error:', error);
            throw new Error(`Detection failed: ${error.message}`);
        }
    }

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

    processDetections(output, originalWidth, originalHeight, scaledWidth, scaledHeight) {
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
            if (confidence > 0.25) { // Lower threshold for YOLOv8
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
        return this.applyNMS(detections, 0.4);
    }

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

    drawDetections(canvas, detections, imageWidth, imageHeight) {
        const ctx = canvas.getContext('2d');
        
        // Set canvas size to match image
        canvas.width = imageWidth;
        canvas.height = imageHeight;
        
        // Clear canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        // Draw detections
        detections.forEach((detection, index) => {
            const { x1, y1, x2, y2, confidence, className, color } = detection;
            
            // Draw bounding box
            ctx.strokeStyle = color;
            ctx.lineWidth = 3;
            ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
            
            // Draw label background
            const label = `${className} ${(confidence * 100).toFixed(1)}%`;
            ctx.font = '16px Arial';
            const textWidth = ctx.measureText(label).width;
            const textHeight = 20;
            
            ctx.fillStyle = color;
            ctx.fillRect(x1, y1 - textHeight - 5, textWidth + 10, textHeight + 5);
            
            // Draw label text
            ctx.fillStyle = 'white';
            ctx.fillText(label, x1 + 5, y1 - 8);
        });
    }
}
