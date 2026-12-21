/**
 * Opens the page's full-screen gallery (ImageGallery with `dialogOnly`) from plain page scripts.
 * The gallery is an island: a request made before it has hydrated is kept until it has.
 */
type Request = { index: number; opener: HTMLElement };

let listener: ((request: Request) => void) | null = null;
let waiting: Request | null = null;

export function openGallery(index: number, opener: HTMLElement): void {
	if (listener) listener({ index, opener });
	else waiting = { index, opener };
}

/** The gallery calls this once it can open; returns the clean-up. */
export function onOpenGallery(handler: (request: Request) => void): () => void {
	listener = handler;
	if (waiting) handler(waiting);
	waiting = null;
	return () => {
		if (listener === handler) listener = null;
	};
}
