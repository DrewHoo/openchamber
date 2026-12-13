import React from 'react';

type ImagePreviewKeys = {
    open: boolean;
    direction: 'ltr' | 'rtl';
    canStep: boolean;
    onClose: () => void;
    onPrevious: () => void;
    onNext: () => void;
};

export const useImagePreviewKeys = ({ open, direction, canStep, onClose, onPrevious, onNext }: ImagePreviewKeys): void => {
    React.useEffect(() => {
        if (!open) {
            return;
        }

        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                onClose();
                return;
            }

            const previousKey = direction === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
            const nextKey = direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
            if (event.key === previousKey && canStep) {
                event.preventDefault();
                onPrevious();
                return;
            }

            if (event.key === nextKey && canStep) {
                event.preventDefault();
                onNext();
            }
        };

        window.addEventListener('keydown', onKeyDown);
        return () => {
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [canStep, direction, onClose, onNext, onPrevious, open]);
};
