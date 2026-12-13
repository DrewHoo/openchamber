import { afterAll, expect, test } from 'bun:test';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { installDom } from '../engine/native/testing/dom';

const dom = installDom();
const { I18nProvider } = await import('@/lib/i18n');
const { default: ToolOutputDialog } = await import('./ToolOutputDialog');
const { KeepAlive } = await import('@/components/ui/KeepAlive');
const { useUIStore } = await import('@/stores/useUIStore');

afterAll(() => dom.restore());

const badge = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jGfQAAAAASUVORK5CYII=';

test('a small image keeps its natural size under a title row as wide as the card, and only a completed click beside it dismisses', async () => {
    dom.window.happyDOM.setViewport({ width: 1407, height: 900 });
    const measure = HTMLElement.prototype.getBoundingClientRect;
    HTMLElement.prototype.getBoundingClientRect = function boundingRect(this: HTMLElement) {
        return this.hasAttribute('data-image-area') ? new DOMRect(0, 0, 1407, 900) : measure.call(this);
    };
    try {
        const openChanges: boolean[] = [];
        const onOpenChange = (open: boolean) => { openChanges.push(open); };
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const popup = { open: true, title: 'build-passing.png', content: '', image: { url: badge, filename: 'build-passing.png', mimeType: 'image/png' } };

        await act(async () => {
            root.render(
                <I18nProvider>
                    <ToolOutputDialog popup={popup} onOpenChange={onOpenChange} isMobile={false} />
                </I18nProvider>,
            );
        });

        const img = document.querySelector('[data-image-frame] img');
        if (!img) throw new Error('Missing preview image');
        Object.defineProperty(img, 'naturalWidth', { value: 88 });
        Object.defineProperty(img, 'naturalHeight', { value: 24 });
        await act(async () => { img.dispatchEvent(new Event('load')); });

        const picture = document.querySelector('[data-image-frame] img')?.parentElement;
        const frame = document.querySelector('[data-image-frame]');
        const titleRow = document.querySelector('[data-image-title-row]');
        const column = titleRow?.parentElement;
        const area = document.querySelector('[data-image-area]');
        if (!(picture instanceof HTMLElement) || !(frame instanceof HTMLElement) || !(titleRow instanceof HTMLElement) || !(column instanceof HTMLElement) || !(area instanceof HTMLElement)) {
            throw new Error('Missing preview layout');
        }

        expect(picture.style.width).toBe('88px');
        expect(picture.style.height).toBe('24px');
        expect(picture.style.transform).toContain('scale(1)');
        expect(frame.style.width).toBe('88px');
        expect(Number.parseFloat(column.style.width)).toBeGreaterThan(88);
        expect([...titleRow.querySelectorAll('button')].map((button) => button.getAttribute('aria-label'))).toEqual([
            'Zoom out', 'Show the image at its actual size', 'Zoom in', 'Fit the image to the panel', 'Download image', 'Close image preview',
        ]);

        const press = (target: Element, type: 'pointerdown' | 'pointerup') => target.dispatchEvent(
            new PointerEvent(type, { bubbles: true, button: 0, pointerId: 1, pointerType: 'mouse', clientX: 10, clientY: 10 }),
        );
        await act(async () => { press(titleRow, 'pointerdown'); press(titleRow, 'pointerup'); });
        expect(openChanges).toEqual([]);

        await act(async () => { area.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); press(area, 'pointerdown'); });
        expect(openChanges).toEqual([]);
        await act(async () => { press(area, 'pointerup'); });
        expect(openChanges).toEqual([false]);

        await act(async () => { root.unmount(); });
        host.remove();
    } finally {
        HTMLElement.prototype.getBoundingClientRect = measure;
    }
});

test('an image preview open in a session the user leaves is hidden with it and returns with it', async () => {
    // Issue 8370: the preview stayed over the next session, and Escape no longer closed it.
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    const popup = { open: true, title: 'build-passing.png', content: '', image: { url: badge, filename: 'build-passing.png', mimeType: 'image/png' } };
    const show = (session: string) => act(async () => {
        root.render(
            <I18nProvider>
                <KeepAlive cacheKey={session} capacity={2}>
                    {session === 'pictures' ? <ToolOutputDialog popup={popup} onOpenChange={() => {}} isMobile={false} /> : null}
                </KeepAlive>
            </I18nProvider>,
        );
    });
    const hidden = () => Boolean(document.querySelector('body img')?.closest('[hidden]'));

    await show('pictures');
    expect(document.querySelector('body img')).not.toBeNull();
    expect(hidden()).toBe(false);
    expect(useUIStore.getState().isImagePreviewOpen).toBe(true);
    // The flag stops Esc from stopping the agent and typing from reaching the composer.
    await show('other');
    expect(hidden()).toBe(true);
    expect(useUIStore.getState().isImagePreviewOpen).toBe(false);
    await show('pictures');
    expect(hidden()).toBe(false);
    expect(useUIStore.getState().isImagePreviewOpen).toBe(true);

    await act(async () => { root.unmount(); });
    host.remove();
});

test('a picture served with an access key shows only the bytes its opener loaded', async () => {
    dom.window.happyDOM.setViewport({ width: 1407, height: 900 });
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    const keyed = 'https://openchamber.test/api/fs/raw?path=%2Fshot.png&outsideFileGrant=GRANT&oc_url_token=SECRET';
    const bytes = new Blob([Uint8Array.from(atob(badge.split(',')[1] ?? ''), (char) => char.charCodeAt(0))], { type: 'image/png' });
    const loads: string[] = [];
    const picture = { url: keyed, filename: 'shot.png', protected: true, load: async () => { loads.push('load'); return bytes; } };
    const popup = { open: true, title: 'shot.png', content: '', image: { ...picture, gallery: [picture, { ...picture, filename: 'second.png' }], index: 0 } };

    await act(async () => {
        root.render(
            <I18nProvider>
                <ToolOutputDialog popup={popup} onOpenChange={() => {}} isMobile={false} />
            </I18nProvider>,
        );
    });
    await act(async () => { await Promise.resolve(); });

    expect(loads.length).toBeGreaterThan(0);
    const sources = [...document.querySelectorAll('img')].map((image) => image.getAttribute('src') ?? '');
    expect(sources.length).toBeGreaterThan(0);
    for (const source of sources) {
        expect(source).not.toContain('SECRET');
        expect(source).not.toContain('GRANT');
    }

    await act(async () => { root.unmount(); });
    host.remove();
});
