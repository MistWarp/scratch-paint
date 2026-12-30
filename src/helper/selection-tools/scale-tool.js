import paper from '@turbowarp/paper';
import {getItems} from '../selection';
import {getActionBounds} from '../view';
import {BitmapModes} from '../../lib/modes';

const MIN_SCALE_FACTOR = 0.0001;
const MIN_SPAN = 1e-7;
const HANDLES = [
    'bottomLeft', 'leftCenter', 'topLeft', 'topCenter', 'topRight', 'rightCenter', 'bottomRight', 'bottomCenter'
];

/**
 * Tool to handle scaling items by pulling on the handles around the edges of the bounding
 * box when in the bounding box tool.
 */
class ScaleTool {
    /**
     * @param {Mode} mode Paint editor mode
     * @param {!function} onUpdateImage A callback to call when the image visibly changes
     */
    constructor (mode, onUpdateImage) {
        this.isBitmap = mode in BitmapModes;
        this.active = false;
        this.boundsPath = null;
        this.pivot = null;
        this.origPivot = null;
        this.corner = null;
        this.origSize = null;
        this.origCenter = null;
        this.itemGroup = null;
        // Lowest item above all scale items in z index
        this.itemToInsertBelow = null;
        this.lastPoint = null;
        this.onUpdateImage = onUpdateImage;
    }

    static isSkew (event, index) {
        const {control, command, meta} = event.modifiers;
        return index % 2 === 1 && (control || command || meta || (event.event &&
            (event.event.ctrlKey || event.event.metaKey)));
    }

    /**
     * @param {!paper.HitResult} hitResult Data about the location of the mouse click
     * @param {!object} boundsPath Where the boundaries of the hit item are
     * @param {!Array.<paper.Item>} selectedItems Set of selected paper.Items
     */
    onMouseDown (hitResult, boundsPath, selectedItems) {
        if (this.active) return;

        this.active = true;
        this.index = hitResult.item.data.index;
        const bounds = boundsPath.firstChild ? boundsPath.firstChild.bounds : boundsPath.bounds;
        this.origPivot = bounds[HANDLES[(this.index + 4) % 8]].clone();
        this.pivot = this.origPivot;
        this.corner = bounds[HANDLES[this.index]].clone();
        this.selectionAnchor = boundsPath.selectionAnchor;
        this.origSize = this.corner.subtract(this.pivot);
        this.origCenter = bounds.center.clone();
        this.isCorner = this.index % 2 === 0;
        this.lastShear = null;
        this.centered = false;
        this.lastSx = 1;
        this.lastSy = 1;
        this.boundsPath = boundsPath;

        // Set itemGroup
        // get item to insert below so that scaled items stay in same z position
        const items = getItems({
            match: function (item) {
                for (const scaleItem of selectedItems) {
                    if (!scaleItem.isBelow(item)) {
                        return false;
                    }
                }
                return true;
            }
        });
        if (items.length > 0) {
            this.itemToInsertBelow = items[0];
        }

        this.itemGroup = new paper.Group(selectedItems);
        this.itemGroup.addChild(boundsPath);
        this.itemGroup.insertBelow(this.itemToInsertBelow);
        this.itemGroup.data.isHelperItem = true;
    }
    onMouseDrag (event) {
        if (!this.active) return;

        const bounds = getActionBounds(this.isBitmap);
        const point = new paper.Point(
            Math.max(bounds.left, Math.min(event.point.x, bounds.right)),
            Math.max(bounds.top, Math.min(event.point.y, bounds.bottom))
        );
        this.corner = this.corner.add(point.subtract(this.lastPoint || event.lastPoint));
        this.lastPoint = point;

        const skew = ScaleTool.isSkew(event, this.index);
        const centered = Boolean(event.modifiers.alt);
        if (this.lastShear) {
            this._shear(this.lastShear.negate());
            this.lastShear = null;
        }
        if (skew || this.centered !== centered) {
            this.applyScale(1, 1);
        }
        this.centered = centered;
        this.pivot = centered ? this.origCenter : this.origPivot;

        const size = this.corner.subtract(this.pivot).multiply(centered ? 2 : 1);
        const hasWidth = Math.abs(this.origSize.x) > MIN_SPAN;
        const hasHeight = Math.abs(this.origSize.y) > MIN_SPAN;
        if (skew) {
            if (this.clearScaleGuides) this.clearScaleGuides();
            this.lastShear = new paper.Point(
                hasHeight ? size.x / this.origSize.y : 0,
                hasWidth ? size.y / this.origSize.x : 0
            );
            this._shear(this.lastShear);
            return;
        }

        let sx = hasWidth ? size.x / this.origSize.x : 1;
        let sy = hasHeight ? size.y / this.origSize.y : 1;
        const flatCorner = this.isCorner && !(hasWidth && hasHeight);
        if (!flatCorner && this.snapScale && this.snapScale(event, size, sx, sy)) return;
        const signx = sx > 0 ? 1 : -1;
        const signy = sy > 0 ? 1 : -1;
        if (this.isCorner && !flatCorner && !event.modifiers.shift) {
            sx = sy = Math.max(Math.abs(sx), Math.abs(sy));
        }
        this.applyScale(
            signx * Math.max(Math.abs(sx), MIN_SCALE_FACTOR),
            signy * Math.max(Math.abs(sy), MIN_SCALE_FACTOR)
        );
    }
    applyScale (sx, sy) {
        if (sx === this.lastSx && sy === this.lastSy) return;
        this.itemGroup.scale(sx / this.lastSx, sy / this.lastSy, this.pivot);
        if (this.selectionAnchor) {
            this.selectionAnchor.scale(this.lastSx / sx, this.lastSy / sy);
        }
        this.lastSx = sx;
        this.lastSy = sy;
    }
    _shear (shear) {
        this.itemGroup.shear(shear, this.pivot);
        if (this.selectionAnchor) {
            this.selectionAnchor.shear(shear.negate());
        }
    }
    onMouseUp () {
        if (!this.active) return;
        if (this.clearScaleGuides) this.clearScaleGuides();
        this.lastPoint = null;
        this.lastShear = null;

        this.pivot = null;
        this.origPivot = null;
        this.corner = null;
        this.origSize = null;
        this.origCenter = null;
        this.lastSx = 1;
        this.lastSy = 1;
        this.centered = false;

        if (!this.itemGroup) {
            return;
        }
        this.boundsPath.remove();
        this.boundsPath = null;

        // mark text items as scaled (for later use on font size calc)
        for (let i = 0; i < this.itemGroup.children.length; i++) {
            const child = this.itemGroup.children[i];
            if (child.data.isPGTextItem) {
                child.data.wasScaled = true;
            }
        }

        if (this.itemToInsertBelow) {
            // No increment step because itemGroup.children is getting depleted
            for (const i = 0; i < this.itemGroup.children.length;) {
                this.itemGroup.children[i].insertBelow(this.itemToInsertBelow);
            }
            this.itemToInsertBelow = null;
        } else if (this.itemGroup.layer) {
            this.itemGroup.layer.addChildren(this.itemGroup.children);
        }
        this.itemGroup.remove();

        this.onUpdateImage();
        this.active = false;
    }
}

export default ScaleTool;
