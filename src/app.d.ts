import type { Limits } from "$lib/data/limits.js";

declare global {
	namespace App {
		interface Error {
			message: string;
			// the server rendered it without the viewer's session, so a signed-in browser should load it again
			needsSession?: boolean;
		}
		interface Locals {
			lang: string;
			discord: boolean;
		}
		// the root layout always loads them, a page can't render without
		interface PageData {
			limits: Limits;
		}
	}
	interface Window {
		adsbygoogle?: { push(params: object): void };
		// console only, for testing: shows a music video in place of the preview's background until the page is left
		setMv?: (video: string | Blob | null, offset?: number) => void;
		// the same, with a video file picked from the device
		setMvLocal?: (offset?: number) => void;
	}
}

export {};
