import React from 'react';

import { useBlobImageUrl } from '@/hooks/useBlobImageUrl';
import { cn } from '@/lib/utils';
import type { GalleryItem } from './imagePreviewSource';

export const ViewerImage: React.FC<{
    item: GalleryItem;
    alt: string;
    attempt: number;
    className?: string;
    onLoad: (image: HTMLImageElement) => void;
    onError: () => void;
}> = ({ item, alt, attempt, className, onLoad, onError }) => {
    const blobUrl = useBlobImageUrl(item.blob);
    const src = item.blob ? blobUrl : item.url;
    if (!src) return null;
    return (
        <img
            key={`${src}:${attempt}`}
            src={src}
            alt={alt}
            draggable={false}
            decoding="async"
            referrerPolicy="no-referrer"
            className={cn('block h-full w-full select-none', className)}
            onLoad={(event) => onLoad(event.currentTarget)}
            onError={onError}
        />
    );
};
