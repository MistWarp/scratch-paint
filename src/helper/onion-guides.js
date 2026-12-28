import paper from '@turbowarp/paper';
import {getBackgroundGuideLayer} from './layer';
import {CENTER} from './view';
import {framesFor, tintPixels, frameBounds} from './onion-frames';

const drawFrame = (image, bounds, tint, count) => {
    const canvas = document.createElement('canvas');
    const budget = Math.min(4000000, 16000000 / count);
    const scale = Math.min(1, 4096 / Math.max(bounds.width, bounds.height),
        Math.sqrt(budget / (bounds.width * bounds.height)));
    canvas.width = Math.max(1, Math.round(bounds.width * scale));
    canvas.height = Math.max(1, Math.round(bounds.height * scale));
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    if (tint) {
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
        tintPixels(pixels.data, tint);
        context.putImageData(pixels, 0, 0);
    }
    return canvas;
};

const showOnionGuides = (host, settings, report) => {
    const frames = framesFor(host.index, host.count, settings);
    if (!frames.length) {
        report(settings.enabled ? 'empty' : '');
        return;
    }
    const project = paper.project;
    const layer = settings.layering === 'front' ?
        project.layers.find(item => item.data.isOutlineLayer) : getBackgroundGuideLayer();
    const group = new paper.Group({insert: false, locked: true, guide: true});
    layer.addChild(group);
    let cancelled = false;
    let pending = false;
    let failed = false;
    const render = async () => {
        report('loading');
        for (const frame of frames) {
            try {
                const costume = host.read(frame.index);
                if (!costume) {
                    pending = true;
                    continue;
                }
                const image = new Image();
                image.src = costume.src;
                await image.decode();
                if (cancelled || project !== paper.project) return;
                const bounds = frameBounds(image, costume, CENTER);
                const canvas = drawFrame(image, bounds, frame.tint, frames.length);
                const raster = new paper.Raster({image: canvas, insert: false});
                raster.locked = true;
                raster.guide = true;
                raster.opacity = frame.opacity;
                raster.scale(bounds.width / canvas.width, bounds.height / canvas.height);
                raster.position = new paper.Point(bounds.x, bounds.y);
                group.addChild(raster);
            } catch (error) {
                if (cancelled || project !== paper.project) return;
                failed = true;
            }
        }
        if (!cancelled) report(failed ? 'failed' : pending ? 'loading' : '');
    };
    render();
    return () => {
        cancelled = true;
        group.remove();
    };
};

export default showOnionGuides;
