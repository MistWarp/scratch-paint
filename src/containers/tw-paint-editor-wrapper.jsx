import PaintHost from '../lib/paint-host';
import React from 'react';
import PropTypes from 'prop-types';
import {FormattedMessage} from 'react-intl';
import {RefreshCw} from 'lucide-react';
import styles from '../components/paint-editor/paint-editor.css';
import ColorPickerLayout from '../lib/color-picker-layout';
import PaintEditor from './paint-editor.jsx';
import {connect} from 'react-redux';
import {resetZoomLevels} from '../reducers/zoom-levels.js';
import {clearUndoState} from '../reducers/undo';
import {forgetCleanSnapshots} from '../helper/canvas-noise';
import {setImportingImage} from '../lib/tw-is-importing-image';

// PaintEditor currently can not handle dynamically changing width and height for various nontrivial reasons
// However, we can work around that by creating a new PaintEditor whenever the width or height changes,
// which does work. That's what this does.

class TWPaintEditorWrapper extends React.Component {
    constructor (props) {
        super(props);
        this.state = {
            square: false,
            importFailed: false,
            key: 0
        };
        this.handleImportError = () => {
            setImportingImage(true);
            this.props.onClearUndo();
            this.setState({importFailed: true});
        };
        this.handleRetry = () => {
            const {paintHost} = this.props;
            if (paintHost && paintHost.refreshImage) paintHost.refreshImage();
            this.setState({importFailed: false});
        };
    }
    componentWillReceiveProps (nextProps) {
        if (this.state.importFailed && (nextProps.imageId !== this.props.imageId ||
                nextProps.image !== this.props.image)) {
            this.setState({importFailed: false});
        }
    }
    componentWillUpdate (nextProps) {
        if (this.props.width !== nextProps.width || this.props.height !== nextProps.height) {
            this.props.onResetZoomLevels();
            this.setState({
                key: this.state.key + 1
            });
        }
    }
    render () {
        if (this.state.importFailed) {
            return (
                <div
                    className={styles.importError}
                    role="alert"
                >
                    <FormattedMessage
                        defaultMessage="This image couldn’t be opened for editing. Your original is unchanged."
                        description="The paint editor could not load a costume or backdrop"
                        id="paint.paintEditor.importError"
                    />
                    <button
                        type="button"
                        onClick={this.handleRetry}
                    >
                        <RefreshCw size={16} />
                        <FormattedMessage
                            defaultMessage="Try again"
                            description="Retry opening an image in the paint editor"
                            id="paint.paintEditor.retryImport"
                        />
                    </button>
                </div>
            );
        }
        const {
            /* eslint-disable no-unused-vars */
            onResetZoomLevels,
            onClearUndo,
            /* eslint-enable no-unused-vars */
            paintHost,
            colorPickerPreference,
            ...props
        } = this.props;
        return (
            <ColorPickerLayout.Provider
                value={colorPickerPreference || {
                    get: () => this.state.square,
                    set: square => this.setState({square})
                }}
            >
                <PaintHost.Provider value={paintHost}>
                    <PaintEditor
                        key={this.state.key}
                        {...props}
                        onImportError={this.handleImportError}
                    />
                </PaintHost.Provider>
            </ColorPickerLayout.Provider>
        );
    }
}

TWPaintEditorWrapper.propTypes = {
    image: PropTypes.oneOfType([PropTypes.string, PropTypes.instanceOf(HTMLImageElement)]),
    imageId: PropTypes.string,
    paintHost: PropTypes.shape({
        attachPaper: PropTypes.func,
        refreshImage: PropTypes.func,
        onion: PropTypes.shape({})
    }),
    colorPickerPreference: PropTypes.shape({
        get: PropTypes.func.isRequired,
        set: PropTypes.func.isRequired,
        subscribe: PropTypes.func
    }),
    width: PropTypes.number,
    height: PropTypes.number,
    onClearUndo: PropTypes.func.isRequired,
    onResetZoomLevels: PropTypes.func
};

const mapStateToProps = () => ({});
const mapDispatchToProps = dispatch => ({
    onClearUndo: () => {
        forgetCleanSnapshots();
        dispatch(clearUndoState());
    },
    onResetZoomLevels: () => dispatch(resetZoomLevels())
});

export default connect(
    mapStateToProps,
    mapDispatchToProps
)(TWPaintEditorWrapper);
