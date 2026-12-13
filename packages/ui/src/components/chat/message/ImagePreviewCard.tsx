import React from 'react';

import { Icon } from '@/components/icon/Icon';
import { ToolbarTooltipButton } from '@/components/ui/action-toolbar';
import { OverlayPortal } from '@/components/ui/overlay-portal';
import { StatusImage } from '@/components/ui/status-image';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useImagePreviewKeys } from '@/hooks/useImagePreviewKeys';
import { usePreviewViewport } from '@/hooks/usePreviewViewport';
import { useToolPreviewOverlayState, type ToolPreviewLifecycle } from '@/hooks/useToolPreviewOverlayState';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { getImagePreviewLayout } from './imagePreviewLayout';
import type { ToolPopupContent } from './types';
import type { ImagePreviewGallery } from './useImagePreviewGallery';

type ImagePreviewProps = ToolPreviewLifecycle & {
    popup: ToolPopupContent;
    onOpenChange: (open: boolean) => void;
    isMobile: boolean;
    gallery: ImagePreviewGallery;
};

export const ImagePreviewCard: React.FC<ImagePreviewProps> = ({ popup, onOpenChange, isMobile, onOpenChangeComplete, returnFocus, gallery }) => {
    const { t, direction } = useI18n();
    const { isRendered, isVisible, isTransitioning, rootRef } = useToolPreviewOverlayState(popup.open, { onOpenChangeComplete, returnFocus });
    const viewport = usePreviewViewport(popup.open);
    const { items, index, current: currentImage, select, sizeOf, recordSize, download } = gallery;
    const imageTitle = currentImage.filename || popup.title || 'Image preview';
    const hasMultipleImages = items.length > 1;

    const showPrevious = React.useCallback(() => {
        if (items.length <= 1) return;
        select((index - 1 + items.length) % items.length);
    }, [index, items.length, select]);

    const showNext = React.useCallback(() => {
        if (items.length <= 1) return;
        select((index + 1) % items.length);
    }, [index, items.length, select]);

    const close = React.useCallback(() => onOpenChange(false), [onOpenChange]);
    useImagePreviewKeys({ open: popup.open, direction, canStep: hasMultipleImages, onClose: close, onPrevious: showPrevious, onNext: showNext });

    const currentNaturalSize = sizeOf(currentImage.url);
    const imageDisplaySize = getImagePreviewLayout(currentNaturalSize, viewport, isMobile);

    if (!isRendered || typeof document === 'undefined') {
        return null;
    }

    const content = (
        <div ref={rootRef} className={cn('fixed inset-0 z-50', popup.open ? 'pointer-events-auto' : 'pointer-events-none')}>
            <div
                aria-hidden="true"
                className={cn(
                    'oc-glass-backdrop absolute inset-0 bg-surface-overlay/60',
                    isTransitioning && 'transition-opacity duration-150 ease-out',
                    isVisible ? 'opacity-100' : 'opacity-0'
                )}
                onMouseDown={close}
            />

            {hasMultipleImages && (
                <>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <button
                                type="button"
                                onMouseDown={(event) => event.stopPropagation()}
                                onClick={showPrevious}
                                className="absolute inset-s-3 top-1/2 -translate-y-1/2 z-10 h-10 w-10 flex items-center justify-center rounded-full bg-surface-elevated/90 text-surface-elevated-foreground hover:bg-surface-elevated focus:outline-none focus:ring-2 focus:ring-ring"
                                aria-label={t('chat.toolOutputDialog.image.previousAria')}
                            >
                                <Icon name="arrow-left-s" className="h-6 w-6" />
                            </button>
                        </TooltipTrigger>
                        <TooltipContent side="top" sideOffset={6}>{t('chat.toolOutputDialog.image.previousAria')}</TooltipContent>
                    </Tooltip>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <button
                                type="button"
                                onMouseDown={(event) => event.stopPropagation()}
                                onClick={showNext}
                                className="absolute inset-e-3 top-1/2 -translate-y-1/2 z-10 h-10 w-10 flex items-center justify-center rounded-full bg-surface-elevated/90 text-surface-elevated-foreground hover:bg-surface-elevated focus:outline-none focus:ring-2 focus:ring-ring"
                                aria-label={t('chat.toolOutputDialog.image.nextAria')}
                            >
                                <Icon name="arrow-right-s" className="h-6 w-6" />
                            </button>
                        </TooltipTrigger>
                        <TooltipContent side="top" sideOffset={6}>{t('chat.toolOutputDialog.image.nextAria')}</TooltipContent>
                    </Tooltip>
                </>
            )}

            <div
                className={cn(
                    'absolute inset-0 flex items-center justify-center pointer-events-none',
                    isMobile ? 'p-2.5' : 'p-4'
                )}
            >
                <div
                    className={cn(
                        'pointer-events-none flex flex-col',
                        isTransitioning && 'transition-opacity duration-150 ease-out',
                        isVisible ? 'opacity-100' : 'opacity-0'
                    )}
                    style={{ width: `${imageDisplaySize.columnWidth}px` }}
                >
                    <div className="pointer-events-auto flex items-center justify-between gap-2 pb-2">
                        <div className="min-w-0 flex-1 text-foreground typography-ui-header font-semibold truncate" title={imageTitle}>
                            {imageTitle}
                        </div>
                        <div className="flex shrink-0 items-center gap-0.5">
                            {download ? (
                                <ToolbarTooltipButton label={t('chat.image.download')} icon="download" onClick={download} />
                            ) : null}
                            <ToolbarTooltipButton
                                label={t('chat.toolOutputDialog.image.closeAria')}
                                icon="close"
                                onClick={close}
                            />
                        </div>
                    </div>

                    <StatusImage
                        src={currentImage.url}
                        blob={currentImage.blob}
                        alt={imageTitle}
                        variant="large"
                        className="pointer-events-auto self-center"
                        style={{ width: `${imageDisplaySize.width}px`, height: `${imageDisplaySize.height}px` }}
                        imgClassName="block h-full w-full object-contain"
                        lazy
                        onLoad={(element) => {
                            const width = element.naturalWidth;
                            const height = element.naturalHeight;
                            const url = currentImage.blob ? currentImage.url : element.getAttribute('src') ?? '';
                            if (width > 0 && height > 0) recordSize(url, { width, height });
                        }}
                    />
                </div>
            </div>
        </div>
    );

    return <OverlayPortal>{content}</OverlayPortal>;
};
