/**
 * THC fork: whether PeerTube's own player shares a film's pieces between
 * viewers (peer-to-peer) in this room.
 *
 * The page that embeds the room decides who may share (a public, free showing;
 * the viewer has not switched it off) and asks with `?p2p=1` on the room's
 * address. Here we ask the PeerTube the rest: the film is Public there and its
 * tracker is on. Yes writes `p2p=1` on the embed; anything else writes nothing,
 * so the PeerTube's own setting stands. The room tells the embedding page what
 * it did (`announce`), so that page can say sharing shows a viewer's address.
 */

type FetchLike = (url: string) => Promise<{ ok: boolean; json: () => Promise<unknown> }>;

export function sharingAsked(query: Record<string, unknown>): boolean {
	return query.p2p === "1";
}

export async function peertubeAgrees(
	host: string,
	id: string,
	fetchFn: FetchLike = fetch as unknown as FetchLike,
): Promise<boolean> {
	try {
		const [video, config] = (await Promise.all([
			fetchFn(`https://${host}/api/v1/videos/${id}`).then(r => (r.ok ? r.json() : null)),
			fetchFn(`https://${host}/api/v1/config`).then(r => (r.ok ? r.json() : null)),
		])) as [
			{ privacy?: { id?: number }; requiresPassword?: boolean } | null,
			{ tracker?: { enabled?: boolean } } | null,
		];
		if (!video || !config) {
			return false;
		}
		return (
			video.privacy?.id === 1 &&
			video.requiresPassword !== true &&
			config.tracker?.enabled === true
		);
	} catch (_e) {
		return false;
	}
}

export function embedUrl(host: string, id: string, share: boolean): string {
	return `https://${host}/videos/embed/${id}?controls=0&api=1${share ? "&p2p=1" : ""}`;
}

/**
 * Tell the page that embeds this room what is on screen: whether a PeerTube
 * film is, and whether it is sharing.
 */
export function announce(sharing: boolean, peertube = true): void {
	if (window.parent && window.parent !== window) {
		window.parent.postMessage({ type: "thc:p2p", sharing, peertube }, "*");
	}
}
