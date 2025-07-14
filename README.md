# Rice Plant Disease Detection Web Interface

A modern web interface for detecting rice plant diseases using your custom YOLOv8 enhanced model exported as ONNX format.

## 🌾 Disease Detection Features

- **Bacterial Leaf Blight** - Bacterial infection detection
- **Leaf Blast** - Fungal disease identification  
- **Tungro** - Viral disease recognition

## 🚀 Features

- **Drag & Drop Interface** - Easy rice plant image upload with visual feedback
- **Real-time Disease Detection** - Fast inference using ONNX.js in the browser
- **3 Disease Classes** - Bacterial Leaf Blight, Leaf Blast, and Tungro detection
- **Visual Results** - Bounding boxes with disease confidence scores
- **Disease Information** - Detailed information about each detected disease
- **Responsive Design** - Works on desktop and mobile devices
- **No Server Processing** - Everything runs in the browser for privacy

## 📋 Requirements

- Node.js (version 14 or higher)
- Modern web browser with WebAssembly support
- Your ONNX model file (`best.onnx`) in the `weights/` folder

## 🛠️ Setup

1. **Install Node.js** (if not already installed)
   - Download from [nodejs.org](https://nodejs.org/)

2. **Start the server**
   ```bash
   npm start
   ```

3. **Open your browser**
   - Navigate to `http://localhost:3000`

## 📁 Project Structure

```
THESIS INTERFACE V2/
├── index.html          # Main web page
├── styles.css          # Styling and layout
├── app.js             # Main application logic
├── yolo-detector.js   # YOLO detection class
├── server.js          # Local web server
├── package.json       # Project configuration
├── weights/
│   └── best.onnx      # Your YOLO model
└── README.md          # This file
```

## 🎯 How to Use

1. **Start the application** by running `npm start`
2. **Open the web interface** in your browser
3. **Wait for model loading** (first time may take a few seconds)
4. **Upload an image** by:
   - Dragging and dropping an image file
   - Clicking the upload area to browse files
5. **View results** with bounding boxes and confidence scores
6. **Upload new images** using the "Upload New Image" button

## ⚙️ Customization

### Update Class Names
Edit the `classNames` array in `yolo-detector.js`:
```javascript
this.classNames = [
    'Your Class 1',
    'Your Class 2', 
    'Your Class 3'
];
```

### Change Colors
Modify the `classColors` array in `yolo-detector.js`:
```javascript
this.classColors = [
    '#FF6B6B', // Color for Class 1
    '#4ECDC4', // Color for Class 2  
    '#45B7D1'  // Color for Class 3
];
```

### Adjust Detection Threshold
Change the confidence threshold in the `processDetections` method:
```javascript
if (confidence > 0.5) { // Change 0.5 to your preferred threshold
```

## 🔧 Technical Details

- **Frontend**: Vanilla JavaScript with ONNX.js
- **Model Format**: ONNX (Optimized for web deployment)
- **Input Size**: 640x640 (standard YOLO format)
- **Processing**: Client-side inference using WebAssembly
- **Server**: Simple Node.js HTTP server for local development

## 🐛 Troubleshooting

### Model Not Loading
- Ensure `best.onnx` is in the `weights/` folder
- Check browser console for error messages
- Try refreshing the page

### Poor Detection Results
- Adjust confidence threshold in `yolo-detector.js`
- Ensure input images are clear and well-lit
- Check if objects are within your model's training scope

### Performance Issues
- Use smaller images for faster processing
- Close other browser tabs to free up memory
- Consider using a more powerful device

## 📊 Model Information

- **Classes**: 3 custom classes
- **Format**: ONNX
- **Architecture**: Custom YOLO
- **Input Size**: 640x640 pixels
- **Output**: Bounding boxes with confidence scores

## 🌐 Browser Compatibility

- Chrome/Edge (recommended)
- Firefox
- Safari (limited WebAssembly support)

---

**Note**: This interface is designed for local development and testing. For production deployment, consider adding additional security measures and optimizations.
