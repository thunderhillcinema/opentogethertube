<template>
	<iframe
		v-if="peertubeUrl"
		:title="$t('player.peertube-player')"
		class="peertube"
		id="peertube-player"
		:src="peertubeUrl"
	></iframe>
</template>

<script lang="ts">
import { computed, defineComponent, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { PeerTubePlayer as Peertube } from "@peertube/embed-api";
import { announce, embedUrl, peertubeAgrees, sharingAsked } from "@/util/peertube-sharing";

// CURRENTLY SOMEWHAT BROKEN
// does not respect position syncing for some reason.

// biome-ignore lint/style/noVueOptionsApi: TODO: convert to setup
const PeertubePlayer = defineComponent({
	name: "PeertubePlayer",
	props: {
		videoId: { type: String, required: true },
	},
	emits: ["playing", "paused", "ready", "buffering", "error", "apiready"],
	setup(props, { emit }) {
		let player: Peertube | undefined;

		const videoId = computed(() => props.videoId.split(":"));
		const peertubeHost = computed(() => videoId.value[0]);
		const peertubeId = computed(() => videoId.value[1]);
		// THC fork: the embed's address is written once we know whether this
		// film shares between viewers (util/peertube-sharing), so it loads once.
		const route = useRoute();
		const peertubeUrl = ref<string | undefined>();

		onBeforeUnmount(() => announce(false, false));

		async function load() {
			peertubeUrl.value = undefined;
			const share =
				sharingAsked(route.query) &&
				(await peertubeAgrees(peertubeHost.value, peertubeId.value));
			peertubeUrl.value = embedUrl(peertubeHost.value, peertubeId.value, share);
			announce(share);
			await nextTick();

			const container = document.getElementById("peertube-player");
			if (!container) {
				return;
			}

			player = new Peertube(container);
			await player.ready;
			player.addEventListener("playbackStatusChange", onPlaybackStatusChange);
			emit("apiready");
			emit("ready");
		}

		onMounted(load);
		// A new film in the same player asks again.
		watch(() => props.videoId, load);

		function onPlaybackStatusChange(status: "playing" | "paused") {
			if (status === "playing") {
				emit("playing");
			} else if (status === "paused") {
				emit("paused");
			}
		}

		async function play(): Promise<void> {
			if (!player) {
				return;
			}
			return await player.play();
		}
		async function pause(): Promise<void> {
			if (!player) {
				return;
			}
			return await player.pause();
		}
		async function getPosition(): Promise<number> {
			if (!player) {
				return 0;
			}
			return player.getCurrentPosition();
		}
		function setPosition(position: number) {
			if (!player) {
				return;
			}
			return player.seek(position);
		}
		function setVolume(value: number) {
			if (!player) {
				return;
			}
			return player.setVolume(value / 100);
		}
		function isCaptionsSupported(): boolean {
			return false;
		}

		function isQualitySupported(): boolean {
			return false;
		}

		function getAvailablePlaybackRates(): number[] {
			return player.getPlaybackRates();
		}

		async function getPlaybackRate(): Promise<number> {
			return await player.getPlaybackRate();
		}

		async function setPlaybackRate(rate: number): Promise<void> {
			await player.setPlaybackRate(rate);
		}

		return {
			peertubeUrl,

			play,
			pause,
			getPosition,
			setPosition,
			setVolume,
			isCaptionsSupported,
			isQualitySupported,
			getAvailablePlaybackRates,
			getPlaybackRate,
			setPlaybackRate,
		};
	},
});

// biome-ignore lint/style/noVueOptionsApi: TODO: convert to setup
export default PeertubePlayer;
</script>
