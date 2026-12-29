const waitForRaster = raster => new Promise(resolve => {
    const listeners = {
        load: () => {
            raster.off(listeners);
            resolve(true);
        },
        error: () => {
            raster.off(listeners);
            resolve(false);
        }
    };
    raster.on(listeners);
});

export default waitForRaster;
