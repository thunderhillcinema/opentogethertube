import { describe, expect, it, vi } from "vitest";
import { nextTick, ref } from "vue";
import { useAudienceSound } from "@/util/audience-sound";

/**
 * The mute belongs to the player on screen; the wish for sound belongs to the
 * viewer. A rebuilt player (the room holds nothing between films of a
 * conducted broadcast) is muted again, and the viewer who already asked for
 * sound must get it back, or be offered the button — never a silent film with
 * no control.
 */
describe("useAudienceSound", () => {
	function setup(isPlayerMuted?: () => boolean | undefined) {
		const shielded = ref(true);
		const localPlaying = ref(false);
		const unMute = vi.fn();
		const sound = useAudienceSound({ shielded, localPlaying, unMute, isPlayerMuted });
		return { shielded, localPlaying, unMute, ...sound };
	}

	it("offers the button while a muted player runs, and the tap lifts it", () => {
		const s = setup();
		s.onNewPlayer();
		s.localPlaying.value = true;
		expect(s.needsUnmute.value).toBe(true);

		s.onTapForSound();
		expect(s.unMute).toHaveBeenCalledTimes(1);
		expect(s.needsUnmute.value).toBe(false);
	});

	it("a rebuilt player is unmuted again for a viewer who asked for sound", () => {
		const s = setup();
		s.onNewPlayer();
		s.onTapForSound();

		s.onNewPlayer();
		expect(s.unMute).toHaveBeenCalledTimes(2);
	});

	it("a rebuilt player is not unmuted for a viewer who never asked", () => {
		const s = setup();
		s.onNewPlayer();
		s.onNewPlayer();
		expect(s.unMute).not.toHaveBeenCalled();
		s.localPlaying.value = true;
		expect(s.needsUnmute.value).toBe(true);
	});

	it("the player's own word wins: still muted once playing, the button is back", async () => {
		let muted = true;
		const s = setup(() => muted);
		s.onNewPlayer();
		s.onTapForSound();
		muted = true;
		s.onNewPlayer();

		s.localPlaying.value = true;
		await nextTick();
		expect(s.needsUnmute.value).toBe(true);

		muted = false;
		s.localPlaying.value = false;
		await nextTick();
		s.localPlaying.value = true;
		await nextTick();
		expect(s.needsUnmute.value).toBe(false);
	});

	it("tap to play brings the sound back for a viewer who asked for it", () => {
		const s = setup();
		s.onNewPlayer();
		s.onTapToPlay();
		expect(s.unMute).not.toHaveBeenCalled();

		s.onTapForSound();
		s.onNewPlayer();
		s.onTapToPlay();
		expect(s.unMute).toHaveBeenCalledTimes(3);
	});

	it("a player that starts with its sound is never asked for a tap", () => {
		const shielded = ref(true);
		const localPlaying = ref(false);
		const unMute = vi.fn();
		const s = useAudienceSound({ shielded, localPlaying, unMute, startsMuted: () => false });
		s.onNewPlayer();
		localPlaying.value = true;
		expect(s.needsUnmute.value).toBe(false);
	});

	it("never asks an unshielded viewer", () => {
		const s = setup();
		s.shielded.value = false;
		s.onNewPlayer();
		s.localPlaying.value = true;
		expect(s.needsUnmute.value).toBe(false);
	});
});
