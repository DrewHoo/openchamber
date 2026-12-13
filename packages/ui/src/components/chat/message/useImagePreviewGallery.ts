import React from 'react';

import { toast } from '@/components/ui';
import { useGalleryImageLoads } from '@/hooks/useGalleryImageLoads';
import { useI18n } from '@/lib/i18n';
import { imageLoader, type GalleryItem } from './imagePreviewSource';
import type { ImageView } from './imageViewerMath';
import { saveFile } from './parts/saveFile';
import type { ToolPopupContent } from './types';

type PopupImage = NonNullable<ToolPopupContent['image']>;

export type ImageSize = { width: number; height: number };

type GallerySession = {
    source: PopupImage;
    items: readonly GalleryItem[];
    index: number;
    view: ImageView | null;
    closed: boolean;
};

export type ImagePreviewGallery = {
    items: readonly GalleryItem[];
    index: number;
    current: GalleryItem;
    select: (index: number) => void;
    view: ImageView | null;
    setView: (view: ImageView | null) => void;
    sizeOf: (url: string) => ImageSize | null;
    recordSize: (url: string, size: ImageSize) => void;
    bytesOf: (index: number) => Blob | undefined;
    bytesFailed: (index: number) => boolean;
    requestBytes: (index: number) => void;
    retryBytes: (index: number) => void;
    download: (() => void) | null;
};

const EXTENSION_BY_IMAGE_MIME = new Map([['image/png', 'png'], ['image/jpeg', 'jpg'], ['image/gif', 'gif'], ['image/webp', 'webp'], ['image/svg+xml', 'svg']]);

const savedImageName = (filename: string | undefined, blob: Blob): string => {
    const name = filename?.split(/[\\/]/).pop()?.trim() || 'image';
    if (/\.[A-Za-z0-9]{2,5}$/.test(name)) return name;
    return `${name}.${EXTENSION_BY_IMAGE_MIME.get(blob.type) ?? 'png'}`;
};

const galleryItemsOf = (image: PopupImage): GalleryItem[] => {
    const listed = Array.isArray(image.gallery)
        ? image.gallery.filter((item): item is GalleryItem => Boolean(item?.url))
        : [];
    if (listed.length > 0) return listed;
    return [{ url: image.url, blob: image.blob, mimeType: image.mimeType, filename: image.filename, size: image.size, load: image.load }];
};

const openedIndexOf = (image: PopupImage, items: readonly GalleryItem[]): number => {
    if (typeof image.index === 'number' && image.index >= 0 && image.index < items.length) return image.index;
    const matching = items.findIndex((item) => item.url === image.url);
    return matching >= 0 ? matching : 0;
};

const openSession = (image: PopupImage): GallerySession => {
    const items = galleryItemsOf(image);
    return { source: image, items, index: openedIndexOf(image, items), view: null, closed: false };
};

export function useImagePreviewGallery(image: PopupImage | undefined, open: boolean): ImagePreviewGallery | null {
    const { t } = useI18n();
    const [stored, setStored] = React.useState<GallerySession | null>(null);
    const [sizes, setSizes] = React.useState<ReadonlyMap<string, ImageSize>>(() => new Map());

    let session = stored;
    if (open && image && (!session || session.closed || session.source !== image)) {
        session = openSession(image);
        setStored(session);
    } else if (!open && session && !session.closed) {
        session = { ...session, closed: true };
        setStored(session);
    }

    const select = React.useCallback((index: number) => {
        setStored((previous) => (previous && index >= 0 && index < previous.items.length && index !== previous.index
            ? { ...previous, index, view: null }
            : previous));
    }, []);

    const setView = React.useCallback((view: ImageView | null) => {
        setStored((previous) => (previous && previous.view !== view ? { ...previous, view } : previous));
    }, []);

    const recordSize = React.useCallback((url: string, size: ImageSize) => {
        setSizes((previous) => {
            const known = previous.get(url);
            if (known && known.width === size.width && known.height === size.height) return previous;
            const next = new Map(previous);
            next.set(url, size);
            return next;
        });
    }, []);

    const sizeOf = React.useCallback((url: string) => sizes.get(url) ?? null, [sizes]);

    const loads = useGalleryImageLoads(session?.items ?? null, session?.index ?? 0, open);
    const bytesOf = React.useCallback((index: number) => session?.items[index]?.blob ?? loads.blobOf(index), [loads, session?.items]);

    const current = session ? session.items[session.index] ?? session.items[0] : undefined;
    const currentBytes = session ? bytesOf(session.index) : undefined;
    const loadCurrent = imageLoader(currentBytes && current ? { ...current, blob: currentBytes } : current?.protected ? undefined : current);
    const currentFilename = current?.filename;
    const download = React.useMemo(() => {
        if (!loadCurrent) return null;
        return () => {
            void (async () => {
                try {
                    const blob = await loadCurrent();
                    await saveFile(new File([blob], savedImageName(currentFilename, blob), { type: blob.type }));
                } catch {
                    toast.error(t('chat.image.downloadFailed'));
                }
            })();
        };
    }, [currentFilename, loadCurrent, t]);

    if (!session || !current) return null;
    return {
        items: session.items, index: session.index, current, select, view: session.view, setView, sizeOf, recordSize,
        bytesOf, bytesFailed: loads.failed, requestBytes: loads.request, retryBytes: loads.retry, download,
    };
}
