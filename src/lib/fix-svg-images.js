const fixEmbeddedImages = svgDom => {
    let changed = false;
    for (const image of svgDom.querySelectorAll('image[href]')) {
        const href = image.getAttribute('href').trim();
        if (!/^data:image\//i.test(href)) continue;
        image.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', href);
        image.removeAttribute('href');
        changed = true;
    }
    return changed;
};

const isAuto = value => !value || /^\s*(auto)?\s*$/i.test(value);

const sizeEmbeddedImage = (node, raster) => {
    if (node.localName !== 'image' || !raster.image) return;
    const width = node.getAttribute('width');
    const height = node.getAttribute('height');
    if (parseFloat(width) === 0 || parseFloat(height) === 0) {
        raster.visible = false;
        return;
    }

    const autoWidth = isAuto(width);
    const autoHeight = isAuto(height);
    if (!autoWidth && !autoHeight) return;
    if (autoWidth) node.removeAttribute('width');
    if (autoHeight) node.removeAttribute('height');
    raster.once('load', () => {
        const {naturalWidth, naturalHeight} = raster.image;
        if (!naturalWidth || !naturalHeight) return;
        let scale = 1;
        if (!autoWidth) scale = raster.width / naturalWidth;
        if (!autoHeight) scale = raster.height / naturalHeight;
        raster.size = [naturalWidth, naturalHeight];
        const dx = autoWidth ? (naturalWidth * scale) / 2 : 0;
        const dy = autoHeight ? (naturalHeight * scale) / 2 : 0;
        raster.matrix.translate(dx, dy);
        raster.matrix.scale(scale);
    });
};

export {fixEmbeddedImages, sizeEmbeddedImage};
