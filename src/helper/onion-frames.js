const framesFor = (index, count, settings) => {
    const frames = [];
    if (!settings.enabled) return frames;
    for (let i = Math.max(0, index - settings.previous); i <= Math.min(count - 1, index + settings.next); i++) {
        if (i === index) continue;
        const distance = Math.abs(index - i) - 1;
        const opacity = (settings.opacity - (distance * settings.opacityStep)) / 100;
        if (opacity <= 0) continue;
        const color = i < index ? settings.beforeTint : settings.afterTint;
        frames.push({index: i, opacity, tint: settings.mode === 'tint' ? color : null});
    }
    return frames;
};

const tintPixels = (pixels, color) => {
    const rgb = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
    for (let i = 0; i < pixels.length; i += 4) {
        const weight = (1 + ((pixels[i] + pixels[i + 1] + pixels[i + 2]) * 2 / 765)) / 3;
        for (let channel = 0; channel < 3; channel++) {
            pixels[i + channel] = rgb[channel] * weight;
        }
    }
};

const frameBounds = (image, costume, center) => {
    const scale = costume.vector ? 2 : 1;
    const width = costume.width || image.naturalWidth;
    const height = costume.height || image.naturalHeight;
    const x = Number.isFinite(costume.x) ? costume.x - (costume.left || 0) : width / 2;
    const y = Number.isFinite(costume.y) ? costume.y - (costume.top || 0) : height / 2;
    return {
        width: width * scale,
        height: height * scale,
        x: center.x + (((width / 2) - x) * scale),
        y: center.y + (((height / 2) - y) * scale)
    };
};

export {framesFor, tintPixels, frameBounds};
