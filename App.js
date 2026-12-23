async function initUltimateTom() {
    const video = document.getElementById('webcam');
    const canvas = document.getElementById('analysisCanvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const signalDisplay = document.getElementById('signal');

    try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
            video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } }, 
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
        
        // Scan entire frame
        const frameData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = frameData.data;

        let greenCount = 0;
        let redCount = 0;

        for (let i = 0; i < data.length; i += 4) {
            const r = data[i], g = data[i+1], b = data[i+2];
            
            // Bullish Detection: Strong Green, low Red/Blue
            if (g > 100 && r < 100 && b < 100) greenCount++;
            // Bearish Detection: Strong Red, low Green/Blue
            if (r > 100 && g < 100 && b < 100) redCount++;
        }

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

        if (confidence > 0.75) { // Only trigger if >75% of frames agree
            if (bullishVotes > bearishVotes) {
                signalDisplay.innerText = "BUY";
                signalDisplay.style.color = "#FFFFFF";
                signalDisplay.style.background = "#00C853"; // Green box
                signalDisplay.style.borderColor = "#00FF6A";
                signalDisplay.style.boxShadow = "0 0 25px rgba(0, 255, 106, 0.7)";
            } else {
                signalDisplay.innerText = "SELL";
                signalDisplay.style.color = "#FFFFFF";
                signalDisplay.style.background = "#D50000"; // Red box
                signalDisplay.style.borderColor = "#FF3D3D";
                signalDisplay.style.boxShadow = "0 0 25px rgba(255, 61, 61, 0.7)";
            }
        } else {
            // Iron Man suit colors (Brown-Red & Golden Yellow) while sensing
            signalDisplay.innerText = "Sensing Market... ⏳";
            signalDisplay.style.color = "#FFD700";
            signalDisplay.style.background = "linear-gradient(135deg, rgba(139, 30, 30, 0.92), rgba(74, 14, 14, 0.95))";
            signalDisplay.style.borderColor = "#FFD700";
            signalDisplay.style.boxShadow = "0 0 20px rgba(255, 215, 0, 0.45), inset 0 0 12px rgba(212, 175, 55, 0.25)";
        }
    }, 250); // Poll every 250ms
}

window.onload = initUltimateTom;
