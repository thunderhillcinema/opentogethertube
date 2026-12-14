<template>
	<Tooltip v-if="!isMobile" v-model:open="layoutTooltip">
		<TooltipTrigger as-child>
			<Button
				variant="ghost"
				size="icon"
				class="media-control"
				:aria-label="$t('room.switch-layout')"
				@click="rotateRoomLayout"
			>
				<Icon
					v-if="store.state.settings.roomLayout === 'theater'"
					style="transform: scaleX(180%)"
					:icon="mdiSquareOutline"
					class="size-5"
				/>
				<Icon
					v-else
					style="transform: scaleX(130%)"
					:icon="mdiSquareOutline"
					class="size-5"
				/>
			</Button>
		</TooltipTrigger>
		<TooltipContent side="bottom">
			{{
				$t(
					store.state.settings.roomLayout === "theater"
						? "room.default-layout"
						: "room.theater-mode",
				)
			}}
		</TooltipContent>
	</Tooltip>
	<Tooltip>
		<TooltipTrigger as-child>
			<Button
				variant="ghost"
				size="icon"
				class="media-control"
				:aria-label="$t('room.toggle-fullscreen')"
				@click="toggleFullscreen()"
			>
				<Icon
					:icon="fullscreen.isFullscreen.value ? mdiFullscreenExit : mdiFullscreen"
					class="size-5"
				/>
			</Button>
		</TooltipTrigger>
		<TooltipContent side="bottom">{{ $t("room.toggle-fullscreen") }}</TooltipContent>
	</Tooltip>
</template>

<script lang="ts" setup>
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { mdiSquareOutline, mdiFullscreen, mdiFullscreenExit } from "@mdi/js";
import { onMounted, shallowRef } from "vue";
import { useMediaQuery } from "@vueuse/core";
import { useStore } from "@/store";
import { RoomLayoutMode } from "@/stores/settings";
import { useRoomKeyboardShortcuts } from "@/util/keyboard-shortcuts";
import { useRoomFullscreen } from "../composables";

const store = useStore();
const fullscreen = useRoomFullscreen();
const layoutTooltip = shallowRef(false);

const isMobile = useMediaQuery("only screen and (max-width: 760px)");

<<<<<<< HEAD
function tryVideoFullscreen() {
	const video = document.querySelector("video") as any;
	if (video?.webkitEnterFullscreen) {
		video.webkitEnterFullscreen();
	}
}

function toggleFullscreen() {
	if (document.fullscreenElement) {
		document.exitFullscreen();
		return;
	}
	const el = document.documentElement;
	if (el.requestFullscreen) {
		el.requestFullscreen().catch(() => tryVideoFullscreen());
	} else if ((el as any).webkitRequestFullscreen) {
		(el as any).webkitRequestFullscreen();
	} else {
		tryVideoFullscreen();
	}
	if (isMobile.value && screen.orientation) {
		// force landscape; allow exit by rotating back to portrait
		screen.orientation
			.lock("landscape")
			.then(() => screen.orientation.unlock())
			.catch(() => {
				/* orientation lock unsupported; ignore */
			});
=======
async function toggleFullscreen() {
	if (fullscreen.isFullscreen.value) {
		await fullscreen.exit();
		return;
	}
	await fullscreen.enter();
	// orientation lock only works in native fullscreen, and isn't implemented at all on iOS
	if (isMobile.value && document.fullscreenElement && screen.orientation?.lock) {
		// force the device into landscape mode to get the user to rotate the device
		// but still allow exiting fullscreen by rotating the device back to portrait
		try {
			await screen.orientation.lock("landscape");
			screen.orientation.unlock();
		} catch (e) {
			console.warn("Failed to lock screen orientation", e);
		}
>>>>>>> upstream/master
	}
}

function rotateRoomLayout() {
	const layouts = [RoomLayoutMode.default, RoomLayoutMode.theater];
	const newLayout =
		layouts[(layouts.indexOf(store.state.settings.roomLayout) + 1) % layouts.length];
	store.commit("settings/UPDATE", { roomLayout: newLayout });
	layoutTooltip.value = false;

	// Send postMessage to parent window if in embed mode
	// This allows the embedding page to adjust its layout when theater mode is toggled
	if (window.parent && window.parent !== window) {
		window.parent.postMessage(
			{
				type: "ott-theater-mode",
				theaterMode: newLayout === RoomLayoutMode.theater,
			},
			"*",
		);
	}
}

const shortcuts = useRoomKeyboardShortcuts();
onMounted(() => {
	if (shortcuts) {
		shortcuts.bind({ code: "KeyF" }, () => toggleFullscreen());
	} else {
		console.warn("No keyboard shortcuts available");
	}
});
</script>

<style scoped>
.media-control {
	color: var(--foreground);
}
</style>
