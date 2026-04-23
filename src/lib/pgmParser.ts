/**
 * Parses a raw PGM (Portable Graymap) byte buffer and converts it into a browser-renderable Data URL (base64 PNG payload).
 * Supports standard P5 (binary) format, common in ROS / mapping systems.
 */
export async function parsePgmToDataUrl(buffer: ArrayBuffer): Promise<string> {
    const bytes = new Uint8Array(buffer);
    let offset = 0;

    // Helper to read next whitespace-delimited ASCII string (for headers)
    const readWord = (): string => {
        let str = '';
        // Skip leading whitespace / comments
        while (offset < bytes.length) {
            const char = String.fromCharCode(bytes[offset]);
            if (char === '#') {
                // Skip comment line
                while (offset < bytes.length && String.fromCharCode(bytes[offset]) !== '\n') offset++;
            } else if (/\s/.test(char)) {
                offset++;
            } else {
                break;
            }
        }
        // Read characters until next whitespace
        while (offset < bytes.length) {
            const char = String.fromCharCode(bytes[offset]);
            if (/\s/.test(char)) {
                offset++;
                break;
            }
            str += char;
            offset++;
        }
        return str;
    };

    const magic = readWord();
    if (magic !== 'P5' && magic !== 'P2') {
        throw new Error(`Unsupported PGM format: ${magic}. Only P5 and P2 are supported.`);
    }

    const width = parseInt(readWord(), 10);
    const height = parseInt(readWord(), 10);
    const maxVal = parseInt(readWord(), 10);

    if (isNaN(width) || isNaN(height) || isNaN(maxVal)) {
        throw new Error("Invalid PGM header dimensions or maxVal.");
    }

    // Create an off-screen canvas to generate the image data
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error("Canvas 2D context not available");

    const imgData = ctx.createImageData(width, height);
    const data = imgData.data;

    let pixelIndex = 0;

    if (magic === 'P5') {
        // Binary P5
        // After maxval and the exactly 1 whitespace character following it, the raw binary starts.
        for (let i = offset; i < bytes.length && pixelIndex < width * height; i++) {
            const gray = Math.round((bytes[i] / maxVal) * 255);
            const idx = pixelIndex * 4;
            data[idx] = gray;     // R
            data[idx + 1] = gray; // G
            data[idx + 2] = gray; // B
            data[idx + 3] = 255;  // A
            pixelIndex++;
        }
    } else {
        // ASCII P2
        while (offset < bytes.length && pixelIndex < width * height) {
            const word = readWord();
            if (!word) break;
            const gray = Math.round((parseInt(word, 10) / maxVal) * 255);
            const idx = pixelIndex * 4;
            data[idx] = gray;     // R
            data[idx + 1] = gray; // G
            data[idx + 2] = gray; // B
            data[idx + 3] = 255;  // A
            pixelIndex++;
        }
    }

    ctx.putImageData(imgData, 0, 0);
    return canvas.toDataURL('image/png');
}
