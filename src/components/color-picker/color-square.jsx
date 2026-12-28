import React from 'react';
import PropTypes from 'prop-types';
import styles from './color-picker.css';

const clamp = value => Math.max(0, Math.min(100, value));

const coordinates = (event, origin) => {
    const rect = event.currentTarget.getBoundingClientRect();
    let saturation = clamp(100 * (event.clientX - rect.left) / rect.width);
    let brightness = clamp(100 * (rect.bottom - event.clientY) / rect.height);
    if (event.shiftKey) {
        if (Math.abs(saturation - origin.saturation) > Math.abs(brightness - origin.brightness)) {
            brightness = origin.brightness;
        } else {
            saturation = origin.saturation;
        }
    }
    return {saturation, brightness};
};

const ColorSquare = ({saturation, brightness, hue, onChange}) => {
    const drag = React.useRef(null);
    const surface = React.useRef(null);
    React.useEffect(() => {
        const node = surface.current;
        const commitInput = () => {
            const input = node.ownerDocument.activeElement;
            if (input && input.tagName === 'INPUT' && node.parentNode.contains(input)) input.blur();
        };
        node.addEventListener('pointerdown', commitInput);
        return () => node.removeEventListener('pointerdown', commitInput);
    }, []);
    const start = React.useCallback(event => {
        if (drag.current || event.button !== 0) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = {saturation, brightness, id: event.pointerId};
        onChange(coordinates(event, drag.current));
    }, [saturation, brightness, onChange]);
    const move = React.useCallback(event => {
        if (drag.current && drag.current.id === event.pointerId) {
            onChange(coordinates(event, drag.current));
        }
    }, [onChange]);
    const end = React.useCallback(event => {
        if (drag.current && drag.current.id === event.pointerId) drag.current = null;
    }, []);
    return (
        <div
            ref={surface}
            aria-hidden="true"
            className={styles.square}
            style={{backgroundColor: `hsl(${hue * 3.6}, 100%, 50%)`}}
            onLostPointerCapture={end}
            onPointerCancel={end}
            onPointerDown={start}
            onPointerMove={move}
            onPointerUp={end}
        >
            <span
                className={styles.handle}
                style={{left: `${saturation}%`, top: `${100 - brightness}%`}}
            />
        </div>
    );
};

ColorSquare.propTypes = {
    brightness: PropTypes.number.isRequired,
    hue: PropTypes.number.isRequired,
    onChange: PropTypes.func.isRequired,
    saturation: PropTypes.number.isRequired
};

export default ColorSquare;
