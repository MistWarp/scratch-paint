// undo functionality
// modifed from https://github.com/memononen/stylii
import paper from '@turbowarp/paper';
import {hideGuideLayers, showGuideLayers, getRaster} from '../helper/layer';
import {getSelectedLeafItems} from '../helper/selection';
import waitForRaster from './wait-for-raster';
import {beginRestore} from '../lib/tw-is-importing-image';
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

const _restore = function (entry, setSelectedItems, onUpdateImage, isBitmapMode, onImportError) {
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
    const finish = beginRestore();
    Promise.all(pending.map(waitForRaster)).then(loaded => {
        if (!finish() || base.project !== paper.project || !base.isInserted()) return;
        if (loaded.includes(false) || (isBitmapMode && (!base.loaded || rasters.some(raster => !raster.loaded)))) {
            if (onImportError) onImportError();
            return;
        }
        onUpdateImage(true);
    });
};

const performUndo = function (undoState, dispatchPerformUndo, setSelectedItems, onUpdateImage, onImportError) {
    if (undoState.pointer > 0) {
        const state = undoState.stack[undoState.pointer - 1];
        _restore(state, setSelectedItems, onUpdateImage, isBitmap(state.paintEditorFormat), onImportError);
        const format = isVector(state.paintEditorFormat) ? Formats.VECTOR_SKIP_CONVERT :
            isBitmap(state.paintEditorFormat) ? Formats.BITMAP_SKIP_CONVERT : null;
        dispatchPerformUndo(format);
    }
};


const performRedo = function (undoState, dispatchPerformRedo, setSelectedItems, onUpdateImage, onImportError) {
    if (undoState.pointer >= 0 && undoState.pointer < undoState.stack.length - 1) {
        const state = undoState.stack[undoState.pointer + 1];
        _restore(state, setSelectedItems, onUpdateImage, isBitmap(state.paintEditorFormat), onImportError);
        const format = isVector(state.paintEditorFormat) ? Formats.VECTOR_SKIP_CONVERT :
            isBitmap(state.paintEditorFormat) ? Formats.BITMAP_SKIP_CONVERT : null;
        dispatchPerformRedo(format);
    }
};

const performRestore = function (savedState, dispatchPerformRestore, setSelectedItems, onUpdateImage, onImportError) {
    const state = savedState && savedState.stack[savedState.pointer];
    if (!state) return;
    _restore(state, setSelectedItems, onUpdateImage, isBitmap(state.paintEditorFormat), onImportError);
    const format = isVector(state.paintEditorFormat) ? Formats.VECTOR_SKIP_CONVERT :
        isBitmap(state.paintEditorFormat) ? Formats.BITMAP_SKIP_CONVERT : null;
    dispatchPerformRestore(format);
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
