# FaceVault — Anti-Gravity Face Recognition App

A real-time face recognition web application with a stunning anti-gravity glassmorphism UI. Detect, recognize, and register faces using your webcam with AI-powered matching.

## ✨ Features

- **Real-time Face Detection** — Detect multiple faces simultaneously using your webcam
- **Face Recognition** — Match detected faces against a registered database with confidence scores
- **Face Registration** — Register new faces with a name and face snapshot
- **Recognition History** — Track recognition events with timestamps
- **Anti-Gravity UI** — Floating elements that react to cursor movement with particle effects
- **Glassmorphism Design** — Frosted glass aesthetic with neon cyan/purple accents
- **Dark/Light Mode** — Toggle between themes
- **Mobile Responsive** — Works on desktop, tablet, and mobile screens

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | HTML, CSS, JavaScript |
| AI/ML | face-api.js (@vladmandic fork) |
| Backend | Node.js + Express |
| Database | NeDB (embedded, file-based) |
| Design | Glassmorphism + Anti-Gravity Physics |

## 🚀 Quick Start

### Prerequisites

- **Node.js 18+** — [Download here](https://nodejs.org/)
- **Webcam** — Built-in or external
- **Modern browser** — Chrome, Edge, or Firefox (Safari has limited webcam support)

### Installation

1. **Navigate to the project directory:**
   ```bash
   cd face-recognition-app
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start the server:**
   ```bash
   npm run dev
   ```
   Or for production:
   ```bash
   npm start
   ```

4. **Open in browser:**
   ```
   http://localhost:3000
   ```

### First-Time Setup

The first time you open the app, it will:
1. Download AI models from CDN (~6MB) — this takes a few seconds
2. Show a loading screen with progress

Once loaded, models are cached by your browser for faster subsequent loads.

## 📖 Usage Guide

### Registering a Face

1. Click **"Start Camera"** to activate your webcam
2. Make sure your face is visible and well-lit
3. Click **"Register Face"** when a face is detected
4. Enter the person's name in the modal
5. Click **"Save Face"** — the face descriptor is stored in the database

### Recognizing Faces

Once faces are registered:
- Detected faces are automatically matched against the database
- **Cyan bounding box** = recognized face (shows name + confidence %)
- **Amber bounding box** = unknown face
- The detection panel shows live match info

### Dashboard

- Switch to the **Dashboard** tab to see all registered users
- View face samples count, last seen time
- Remove users with the delete button

### History

- The **History** tab shows a timeline of recognition events
- Each entry includes the person's name, timestamp, and confidence score
- Use "Clear All" to reset history

## 📂 Project Structure

```
face-recognition-app/
├── server/
│   ├── server.js            # Express server entry point
│   ├── config/
│   │   └── db.js            # NeDB database config
│   └── routes/
│       ├── faces.js         # Face registration API
│       └── history.js       # Recognition history API
├── public/
│   ├── index.html           # Main HTML page
│   ├── css/
│   │   └── styles.css       # Glassmorphism + anti-gravity styles
│   └── js/
│       ├── app.js           # Main application orchestrator
│       ├── faceEngine.js    # Face detection & recognition engine
│       ├── antigravity.js   # Anti-gravity floating physics
│       ├── ui.js            # UI state management
│       └── api.js           # REST API client
├── data/                    # Auto-created database files
├── package.json
└── README.md
```

## 🎨 UI Effects

### Anti-Gravity System
- Elements with `data-float` attribute float and react to mouse movement
- `data-float-weight="1-10"` controls element "mass" (heavier = less reactive)
- Ambient particle system with interconnected nodes

### Glassmorphism
- Frosted glass panels with `backdrop-filter: blur()`
- Semi-transparent backgrounds with subtle borders
- Neon glow effects on hover and focus

## ⚙️ Configuration

### Environment Variables

Create a `.env` file in the root directory:

```env
PORT=3000
```

### Face Recognition Threshold

In `public/js/faceEngine.js`, adjust `matchThreshold`:
- Lower values = stricter matching (fewer false positives)
- Higher values = more lenient matching
- Default: `0.6`

## 🔧 Troubleshooting

| Issue | Solution |
|-------|---------|
| Models failing to load | Check internet connection (models load from CDN) |
| Camera not working | Ensure HTTPS or localhost; check browser permissions |
| Low detection accuracy | Improve lighting; face the camera directly |
| Slow performance | Increase `detectionIntervalMs` in faceEngine.js |

## 📜 License

MIT License — free to use, modify, and distribute.
