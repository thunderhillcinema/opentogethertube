import { computed, ref, watch, type Ref } from "vue";

/**
 * THC fork: is THIS viewer's player silent, and can they do anything about it?
 *
 * A shielded audience's YouTube player starts MUTED (the only autoplay a
 * browser allows without a gesture on the nested frame), and "Tap for sound"
 * lifts it. The mute belongs to the PLAYER INSTANCE; the tap was remembered
 * for the whole session. Those two came apart whenever the player was rebuilt
 * — the room has nothing current between films of a conducted broadcast, so
 * the next film gets a new, muted player — and the viewer was left with a
 * silent film and no button, because the session said sound was already on
 * (Thunder Hill, 2026-12-15: "by the third video it no longer played with
 * sound, and clicking didn't turn it on").
 *
 * So the two are kept apart here: what the viewer ASKED for (`wantsSound`,
 * for the session) and what the player on screen IS (`playerMuted`, asked of
 * the player itself once it plays, where it can say).
 */
export interface AudienceSoundOptions {
	/** Only a shielded projection audience starts muted. */
	shielded: Ref<boolean>;
	/** This browser's player is running. */
	localPlaying: Ref<boolean>;
	/** Lift the current player's mute. */
	unMute: () => void;
	/**
	 * Does the player on screen start muted? Only YouTube's does (`startMuted`);
	 * every other player starts with its sound, and asking for a tap there is
	 * a prompt over a film already heard.
	 */
	startsMuted?: () => boolean;
	/** The current player's own answer, where it has one. */
	isPlayerMuted?: () => boolean | undefined;
}

export function useAudienceSound(opts: AudienceSoundOptions) {
	const wantsSound = ref(false);
	const playerMuted = ref(true);

	/** A new player instance: it starts muted whatever the last one was. */
	function onNewPlayer(): void {
		playerMuted.value = opts.startsMuted ? opts.startsMuted() : true;
		if (wantsSound.value) {
			opts.unMute();
			playerMuted.value = false;
		}
	}

	/** "Tap for sound". */
	function onTapForSound(): void {
		wantsSound.value = true;
		opts.unMute();
		playerMuted.value = false;
	}

	/** "Tap to Play" after a refused start: the same tap brings the sound back. */
	function onTapToPlay(): void {
		if (wantsSound.value) {
			opts.unMute();
			playerMuted.value = false;
		}
	}

	// Once the picture runs, the player's own word wins over what we assumed:
	// an unmute the browser did not honor shows the button again.
	watch(opts.localPlaying, playing => {
		if (!playing || !opts.shielded.value) {
			return;
		}
		const muted = opts.isPlayerMuted?.();
		if (muted !== undefined) {
			playerMuted.value = muted;
		}
	});

	const needsUnmute = computed(
		() => opts.shielded.value && opts.localPlaying.value && playerMuted.value,
	);

	return { needsUnmute, wantsSound, playerMuted, onNewPlayer, onTapForSound, onTapToPlay };
}
