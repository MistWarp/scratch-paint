const waitForRaster = raster => new Promise(resolve => {
    let onLoad;
    let onError;
    const finish = loaded => {
        raster.off('load', onLoad);
        raster.off('error', onError);
        resolve(loaded);
    };
    onLoad = () => finish(true);
    onError = () => finish(false);
    raster.on('load', onLoad);
    raster.on('error', onError);
});

export default waitForRaster;
