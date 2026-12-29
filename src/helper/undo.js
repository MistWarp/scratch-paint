// undo functionality
// modifed from https://github.com/memononen/stylii
import paper from '@turbowarp/paper';
import {hideGuideLayers, showGuideLayers, getRaster} from '../helper/layer';
import {getSelectedLeafItems} from '../helper/selection';
import waitForRaster from './wait-for-raster';
import {beginRestore, isLoadingImage} from '../lib/tw-is-importing-image';
import {getHitBounds} from '../helper/bitmap';
import {rememberCleanSnapshot, restoreCleanSnapshot} from '../helper/canvas-noise';
import Formats, {isVector, isBitmap} from '../lib/format';
import log from '../log/log';

/**
 * Take an undo snapshot
 * @param {function} dispatchPerformSnapshot Callback to dispatch a state update
 * @param {Formats} format Either Formats.BITMAP or Formats.VECTOR
 */
const performSnapshot = function (dispatchPerformSnapshot, format) {
    if (!format) {
        log.error('Format must be specified.');
    }
    const guideLayers = hideGuideLayers();
    const snapshot = {
        json: paper.project.exportJSON({asString: false}),
        paintEditorFormat: format
    };
    if (isBitmap(format)) {
        rememberCleanSnapshot(snapshot, getRaster(), getHitBounds);
    }
    dispatchPerformSnapshot(snapshot);
    showGuideLayers(guideLayers);
};

const restoreLayers = function (entry, setSelectedItems, isBitmapMode) {
    for (let i = paper.project.layers.length - 1; i >= 0; i--) {
        const layer = paper.project.layers[i];
        if (!layer.data.isBackgroundGuideLayer &&
            !layer.data.isDragCrosshairLayer &&
            !layer.data.isOutlineLayer) {
            layer.removeChildren();
            layer.remove();
        }
    }
    paper.project.importJSON(entry.json);
    restoreCleanSnapshot(entry);
    setSelectedItems();

    // Ensure that all rasters are loaded before updating storage with new image data.
    const base = getRaster();
    const rasters = isBitmapMode ? [] : paper.project.activeLayer.getItems({class: paper.Raster});
    // Bitmap mode should have at most 1 selected item
    if (isBitmapMode) {
        const selectedItems = getSelectedLeafItems();
        if (selectedItems.length === 1 && selectedItems[0] instanceof paper.Raster) {
            rasters.push(selectedItems[0]);
            if (selectedItems[0].data && selectedItems[0].data.expanded instanceof paper.Raster) {
                rasters.push(selectedItems[0].data.expanded);
            }
        }
    }

    const pending = [base, ...rasters].filter(raster => !raster.loaded && raster.image && raster.image.src);
    return {base, rasters, pending};
};

const restore = function (entry, dispatch, setSelectedItems, onUpdateImage, onImportError) {
    if (isLoadingImage()) return;
    const finish = beginRestore();
    const isBitmapMode = isBitmap(entry.paintEditorFormat);
    try {
        const {base, rasters, pending} = restoreLayers(entry, setSelectedItems, isBitmapMode);
        Promise.all(pending.map(waitForRaster)).then(loaded => {
            if (!finish() || base.project !== paper.project || !base.isInserted()) return;
            const incomplete = isBitmapMode && (!base.loaded || rasters.some(raster => !raster.loaded));
            if (loaded.includes(false) || incomplete) {
                if (onImportError) onImportError();
                return;
            }
            onUpdateImage(true);
        });
    } catch (error) {
        log.error('Could not restore the drawing:', error);
        if (finish() && onImportError) onImportError();
        return;
    }
    const format = isVector(entry.paintEditorFormat) ? Formats.VECTOR_SKIP_CONVERT :
        isBitmapMode ? Formats.BITMAP_SKIP_CONVERT : null;
    dispatch(format);
};

const performUndo = function (undoState, dispatchPerformUndo, setSelectedItems, onUpdateImage, onImportError) {
    if (undoState.pointer > 0) {
        restore(undoState.stack[undoState.pointer - 1], dispatchPerformUndo, setSelectedItems,
            onUpdateImage, onImportError);
    }
};

const performRedo = function (undoState, dispatchPerformRedo, setSelectedItems, onUpdateImage, onImportError) {
    if (undoState.pointer >= 0 && undoState.pointer < undoState.stack.length - 1) {
        restore(undoState.stack[undoState.pointer + 1], dispatchPerformRedo, setSelectedItems,
            onUpdateImage, onImportError);
    }
};

const performRestore = function (savedState, dispatchPerformRestore, setSelectedItems, onUpdateImage, onImportError) {
    const state = savedState && savedState.stack[savedState.pointer];
    if (state) restore(state, dispatchPerformRestore, setSelectedItems, onUpdateImage, onImportError);
};

const shouldShowUndo = function (undoState) {
    return undoState.pointer > 0;
};

const shouldShowRedo = function (undoState) {
    return (undoState.pointer > -1 && undoState.pointer !== (undoState.stack.length - 1));
};

export {
    performSnapshot,
    performUndo,
    performRedo,
    performRestore,
    shouldShowUndo,
    shouldShowRedo
};
