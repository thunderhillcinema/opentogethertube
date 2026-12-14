import { describe, it, expect } from "vitest";
import { embedUrl, peertubeAgrees, sharingAsked } from "../../src/util/peertube-sharing";

const video = { privacy: { id: 1 }, requiresPassword: false };
const config = { tracker: { enabled: true } };

function fetchOf(v: unknown, c: unknown) {
	return async (url: string) => ({
		ok: true,
		json: async () => (url.endsWith("/api/v1/config") ? c : v),
	});
}

describe("peertube sharing (THC: a shared showing's page asks with ?p2p=1)", () => {
	it("is asked only by p2p=1 on the room's address", () => {
		expect(sharingAsked({ p2p: "1" })).toBe(true);
		expect(sharingAsked({ p2p: "0" })).toBe(false);
		expect(sharingAsked({})).toBe(false);
	});

	it("agrees for a public film on a PeerTube whose tracker is on", async () => {
		expect(await peertubeAgrees("pt.example", "abc", fetchOf(video, config) as never)).toBe(true);
	});

	it("refuses an unlisted or password film, a tracker that is off, and any failure", async () => {
		const no = async (v: unknown, c: unknown) =>
			await peertubeAgrees("pt.example", "abc", fetchOf(v, c) as never);
		expect(await no({ ...video, privacy: { id: 2 } }, config)).toBe(false);
		expect(await no({ ...video, requiresPassword: true }, config)).toBe(false);
		expect(await no(video, { tracker: { enabled: false } })).toBe(false);
		const broken = (async () => {
			throw new Error("down");
		}) as never;
		expect(await peertubeAgrees("pt.example", "abc", broken)).toBe(false);
	});

	it("writes p2p=1 only when sharing; otherwise the PeerTube's own setting stands", () => {
		expect(embedUrl("pt.example", "abc", true)).toBe(
			"https://pt.example/videos/embed/abc?controls=0&api=1&p2p=1",
		);
		expect(embedUrl("pt.example", "abc", false)).toBe(
			"https://pt.example/videos/embed/abc?controls=0&api=1",
		);
	});
});
