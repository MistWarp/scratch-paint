import log from '../log/log';

const UNDO = 'scratch-paint/undo/UNDO';
const REDO = 'scratch-paint/undo/REDO';
const SNAPSHOT = 'scratch-paint/undo/SNAPSHOT';
const CLEAR = 'scratch-paint/undo/CLEAR';
const RESTORE = 'scratch-paint/undo/RESTORE';
const FINISH_RESTORE = 'scratch-paint/undo/FINISH_RESTORE';
const MAX_STACK_SIZE = 100;
const initialState = {
    stack: [],
    pointer: -1
};

const reducer = function (state, action) {
    if (typeof state === 'undefined') state = initialState;
    switch (action.type) {
    case UNDO:
        if (state.pointer <= 0) {
            log.warn(`Can't undo, undo stack is empty`);
            return state;
        }
        return {
            ...state,
            beforeRestore: state.beforeRestore || state,
            pointer: state.pointer - 1
        };
    case REDO:
        if (state.pointer <= -1 || state.pointer === state.stack.length - 1) {
            log.warn(`Can't redo, redo stack is empty`);
            return state;
        }
        return {
            ...state,
            beforeRestore: state.beforeRestore || state,
            pointer: state.pointer + 1
        };
    case FINISH_RESTORE:
        return {...state, beforeRestore: null};
    case SNAPSHOT:
        if (!action.snapshot) {
            log.warn(`Couldn't create undo snapshot, no data provided`);
            return state;
        }
        if (action.opening && state.pointer >= 0) {
            const committed = state.beforeRestore || state;
            const stack = committed.stack.slice();
            stack[committed.pointer] = action.snapshot;
            return {...committed, stack};
        }
        // Overflowed or about to overflow
        if (state.pointer >= MAX_STACK_SIZE - 1) {
            return {
                imageId: state.imageId,
                // Make a stack of size MAX_STACK_SIZE, cutting off the oldest snapshots.
                stack: state.stack.slice(state.pointer - MAX_STACK_SIZE + 2, state.pointer + 1).concat(action.snapshot),
                pointer: MAX_STACK_SIZE - 1
            };
        }
        return {
            imageId: state.imageId,
            // Performing an action clears the redo stack
            stack: state.stack.slice(0, state.pointer + 1).concat(action.snapshot),
            pointer: state.pointer + 1
        };
    case CLEAR:
        return {...initialState, imageId: action.imageId};
    case RESTORE:
        if (!action.state || action.state.imageId !== state.imageId || !Array.isArray(action.state.stack)) return state;
        return {
            ...state,
            beforeRestore: state.beforeRestore || state,
            stack: action.state.stack,
            pointer: action.state.pointer
        };
    default:
        return state;
    }
};

// Action creators ==================================
const finishRestore = () => ({type: FINISH_RESTORE});
const undoSnapshot = function (snapshot, opening = false) {
    return {
        type: SNAPSHOT,
        opening,
        snapshot: snapshot
    };
};
/**
 * @param {Format} format Either VECTOR_SKIP_CONVERT or BITMAP_SKIP_CONVERT
 * @return {Action} undo action
 */
const undo = function (format) {
    return {
        type: UNDO,
        format: format
    };
};
/**
 * @param {Format} format Either VECTOR_SKIP_CONVERT or BITMAP_SKIP_CONVERT
 * @return {Action} undo action
 */
const redo = function (format) {
    return {
        type: REDO,
        format: format
    };
};
const clearUndoState = function (imageId) {
    return {
        type: CLEAR,
        imageId
    };
};
const restoreUndoState = function (state, format) {
    return {
        type: RESTORE,
        state: state,
        format: format
    };
};

export {
    reducer as default,
    finishRestore,
    undo,
    redo,
    undoSnapshot,
    clearUndoState,
    restoreUndoState,
    MAX_STACK_SIZE,
    UNDO,
    REDO,
    RESTORE
};
