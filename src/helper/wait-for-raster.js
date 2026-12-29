const waitForRaster = raster => new Promise(resolve => {
    const finish = () => {
        raster.off('load', finish);
        raster.off('error', finish);
        resolve();
    };
    raster.on('load', finish);
    raster.on('error', finish);
});

export default waitForRaster;
