async function initUltimateTom() {
    const video = document.getElementById('webcam');
    const canvas = document.getElementById('analysisCanvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    const signalDisplay = document.getElementById('signal');
    const buyPctEl = document.getElementById('buyPct');
    const sellPctEl = document.getElementById('sellPct');
    const confTextEl = document.getElementById('confText');
    const buyBar = document.getElementById('buyBar');
    const sellBar = document.getElementById('sellBar');
    const historyTextEl = document.getElementById('historyText');
    const soundBtn = document.getElementById('soundBtn');

    // Audio alert state
    let soundEnabled = true;
    let lastSignal = "NEUTRAL";
    let audioCtx = null;

    soundBtn.addEventListener('click', () => {
        soundEnabled = !soundEnabled;
        soundBtn.innerText = soundEnabled ? "AUDIO: ON" : "AUDIO: OFF";
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
    });

    function playBeep(type) {
        if (!soundEnabled) return;
        try {
            if (!audioCtx) {
                audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            }
            if (audioCtx.state === 'suspended') audioCtx.resume();

            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = 'sine';
            osc.frequency.value = type === "BUY" ? 880 : 440;
            gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.25);

            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.start();
            osc.stop(audioCtx.currentTime + 0.25);
        } catch (e) {
            // Audio blocked until first user tap on mobile
        }
    }

    try {
        const stream = await navigator.mediaDevices.getUserMedia({
            video: {
                facingMode: { ideal: "environment" },
                width: { ideal: 1280 },
                height: { ideal: 720 }
            },
            audio: false
        });
        video.srcObject = stream;
    } catch (err) {
        signalDisplay.innerText = "CAMERA ERROR";
        signalDisplay.style.color = "#FFD700";
        signalDisplay.style.background = "rgba(139, 30, 30, 0.95)";
        signalDisplay.style.borderColor = "#FFD700";
        console.error("Camera Access Denied:", err);
        return;
    }

    // Internal analysis resolution
    canvas.width = 640;
    canvas.height = 480;

    // Momentum Logic: Store history of findings
    let momentumHistory = [];
    const HISTORY_LIMIT = 12; // Number of frames to evaluate for a "Sure Shot"

    setInterval(() => {
        if (video.readyState !== video.HAVE_ENOUGH_DATA) return;

        // Draw current live frame to hidden canvas for pixel analysis
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        // Scan central reticle region (~72% width x 40% height) to reduce background noise
        const roiW = Math.floor(canvas.width * 0.72);
        const roiH = Math.floor(canvas.height * 0.40);
        const roiX = Math.floor((canvas.width - roiW) / 2);
        const roiY = Math.floor((canvas.height - roiH) / 2);

        const frameData = ctx.getImageData(roiX, roiY, roiW, roiH);
        const data = frameData.data;

        let greenCount = 0;
        let redCount = 0;

        for (let i = 0; i < data.length; i += 4) {
            const r = data[i], g = data[i + 1], b = data[i + 2];

            // Bullish Detection: Strong Green, low Red/Blue
            if (g > 100 && r < 100 && b < 100) greenCount++;
            // Bearish Detection: Strong Red, low Green/Blue
            if (r > 100 && g < 100 && b < 100) redCount++;
        }

        // Update dominance bar
        const total = greenCount + redCount;
        const buyPct = total > 0 ? Math.round((greenCount / total) * 100) : 50;
        const sellPct = total > 0 ? 100 - buyPct : 50;
        buyPctEl.innerText = `BUY: ${total > 0 ? buyPct : 0}%`;
        sellPctEl.innerText = `SELL: ${total > 0 ? sellPct : 0}%`;
        buyBar.style.width = `${buyPct}%`;
        sellBar.style.width = `${sellPct}%`;

        // Determine frame sentiment
        let frameSentiment = "NEUTRAL";
        if (greenCount > redCount * 1.1) frameSentiment = "BULLISH";
        else if (redCount > greenCount * 1.1) frameSentiment = "BEARISH";

        // Update momentum history
        momentumHistory.push(frameSentiment);
        if (momentumHistory.length > HISTORY_LIMIT) momentumHistory.shift();

        // Calculate Convergence (The "Sure Shot" Filter)
        const bullishVotes = momentumHistory.filter(x => x === "BULLISH").length;
        const bearishVotes = momentumHistory.filter(x => x === "BEARISH").length;
        const confidence = Math.max(bullishVotes, bearishVotes) / HISTORY_LIMIT;

        confTextEl.innerText = `CONF: ${Math.round(confidence * 100)}%`;
        historyTextEl.innerText = `FRAMES: ${momentumHistory.length} / ${HISTORY_LIMIT} | B:${bullishVotes} S:${bearishVotes}`;

        if (confidence > 0.75) { // Only trigger if >75% of frames agree
            if (bullishVotes > bearishVotes) {
                signalDisplay.innerText = "BUY";
                signalDisplay.style.color = "#FFFFFF";
                signalDisplay.style.background = "#00C853"; // Green box
                signalDisplay.style.borderColor = "#00FF6A";
                signalDisplay.style.boxShadow = "0 0 25px rgba(0, 255, 106, 0.75)";
                if (lastSignal !== "BUY") {
                    playBeep("BUY");
                    lastSignal = "BUY";
                }
            } else {
                signalDisplay.innerText = "SELL";
                signalDisplay.style.color = "#FFFFFF";
                signalDisplay.style.background = "#D50000"; // Red box
                signalDisplay.style.borderColor = "#FF3D3D";
                signalDisplay.style.boxShadow = "0 0 25px rgba(255, 61, 61, 0.75)";
                if (lastSignal !== "SELL") {
                    playBeep("SELL");
                    lastSignal = "SELL";
                }
            }
        } else {
            // Iron Man suit colors (Brown-Red & Golden Yellow) while sensing
            signalDisplay.innerText = "Sensing Market... ⏳";
            signalDisplay.style.color = "#FFD700";
            signalDisplay.style.background = "linear-gradient(135deg, rgba(139, 30, 30, 0.92), rgba(74, 14, 14, 0.95))";
            signalDisplay.style.borderColor = "#FFD700";
            signalDisplay.style.boxShadow = "0 0 20px rgba(255, 215, 0, 0.45), inset 0 0 12px rgba(212, 175, 55, 0.25)";
            lastSignal = "NEUTRAL";
        }
    }, 250); // Poll every 250ms
}

window.onload = initUltimateTom;
