<template>
	<div :style="isControlsOnlyMode ? 'background: transparent;' : ''">
		<!-- HACK: For some reason, safari really doesn't like typescript enums. As a result, we are forced to not use the enums, and use their literal values instead. -->
		<!-- THC fork: CONTROLS-ONLY MODE — just the controls, for a separate iframe -->
		<div v-if="isControlsOnlyMode && !showDisconnectedOverlay" class="controls-only-container">
			<VideoControls
				v-if="shouldShowControls"
				:slider-position="sliderPosition"
				:true-position="truePosition"
				:controls-visible="true"
				:key="currentSource?.id"
				mode="outside-video"
				:is-projection-mode="isProjectionMode"
				:is-projectionist="isProjectionist"
			/>
		</div>

		<!-- THC fork: EMBED MODE — minimal video player only -->
		<div
			v-else-if="isEmbedMode && !showDisconnectedOverlay"
			class="embed-container"
			:class="{ immersive: isImmersiveLandscape }"
		>
			<div
				class="video-container"
				:class="{
					'projection-mode': isProjectionMode,
					'projection-audience': shieldPlayerSurface,
				}"
			>
				<div class="video-subcontainer">
					<div class="player-container" ref="playerContainer">
						<OmniPlayer
							:source="store.state.room.currentSource"
							:show-add-hint="false"
							:start-muted="shieldPlayerSurface"
							@apiready="onPlayerApiReady"
							@playing="onPlaybackChange(true)"
							@paused="onPlaybackChange(false)"
							@ready="onPlayerReady"
						/>
						<!-- THC fork: in projection mode the audience keeps this shield up at
						all times (see shieldPlayerSurface) so the underlying player's own
						hover chrome can never surface. -->
						<div
							id="mouse-event-swallower"
							:class="{ hide: controlsVisible && !shieldPlayerSurface }"
							@click="onPlayerSurfaceClick"
						></div>
						<div class="playback-blocked-prompt" v-if="mediaPlaybackBlocked">
							<Button size="xl" variant="default" @click="onClickUnblockPlayback">
								<Icon :icon="mdiPlay" class="size-5" />
								{{ $t("common.play") }}
							</Button>
						</div>
						<!-- Audience Play Button for Projection Mode -->
						<AudiencePlayButton
							:is-projection-mode="isProjectionMode"
							:is-projectionist="isProjectionist"
							:playback-stalled="playbackStalled"
							:needs-unmute="needsUnmute"
							@unblock="onClickUnblockPlayback"
							@unmute="onClickUnmute"
						/>
					</div>
					<!-- THC fork: touching the bar restarts the auto-hide timer, so the overlay
					can't fade out from under a viewer who is mid-interaction. -->
					<VideoControls
						v-if="shouldShowControls"
						:slider-position="sliderPosition"
						:true-position="truePosition"
						:controls-visible="controlsVisible"
						:key="currentSource?.id"
						:mode="controlsMode"
						:is-projection-mode="isProjectionMode"
						:is-projectionist="isProjectionist"
						@pointerdown="revealVideoControls"
						@pointermove="revealVideoControls"
					/>
				</div>
			</div>
		</div>

		<!-- NORMAL MODE: Full room interface (upstream visual overhaul) -->
		<div
			class="group/room p-4 max-xl:p-0 data-[fullscreen=true]:p-0 data-[layout=theater]:p-0"
			:data-fullscreen="store.state.fullscreen"
			:data-layout="store.state.settings.roomLayout"
			v-else-if="!showDisconnectedOverlay"
		>
			<div
				class="mx-2.5 flex flex-row flex-wrap items-center gap-2"
				v-if="!store.state.fullscreen"
			>
				<h1
					class="relative pl-4 font-display text-foreground text-2xl before:absolute before:left-0 before:inset-y-[0.1em] before:w-1 before:bg-primary before:shadow-[0_0_12px_var(--primary)] before:content-['']"
				>
					{{
						store.state.room.title !== ""
							? store.state.room.title
							: store.state.room.isTemporary
							? $t("room.title-temp")
							: store.state.room.name
					}}
				</h1>
				<ClientSettingsDialog />
				<ChatPlacementToggle :in-video-allowed="inVideoChatAllowed" class="ml-2" />
				<NowPlaying v-if="currentSource?.service" :video="currentSource" />
				<div class="flex items-center text-sm font-medium uppercase ml-auto">
					<Tooltip>
						<TooltipTrigger as-child>
							<Button
								data-cy="room-visibility"
								variant="ghost"
								size="sm"
								@click="onVisibilityClick"
							>
								<Icon :icon="roomVisibilityIcon" class="size-4" />
								{{ roomVisibilityLabel }}
							</Button>
						</TooltipTrigger>
						<TooltipContent side="top">
							{{ $t("room.visibility-badge-label") }}
						</TooltipContent>
					</Tooltip>
					<Icon
						:icon="mdiCircle"
						class="ml-2 size-3"
						:class="
							connectionStatusColor === 'success' ? 'text-success' : 'text-warning'
						"
					/>
					<span id="connectStatus" class="ml-1 label-mono">{{ connectionStatus }}</span>
				</div>
			</div>
			<div
				class="grid w-full grid-cols-[minmax(0,1fr)_auto] grid-rows-[minmax(400px,70vh)] max-lg:grid-cols-1 group-data-[fullscreen=true]/room:m-0 group-data-[fullscreen=true]/room:block group-data-[fullscreen=true]/room:h-dvh group-data-[fullscreen=true]/room:max-h-dvh group-data-[fullscreen=true]/room:w-screen group-data-[fullscreen=true]/room:aspect-[inherit] group-data-[layout=theater]/room:grid-rows-[minmax(400px,85vh)]"
			>
				<div
					class="relative z-31 flex h-full flex-col group-data-[fullscreen=true]/room:max-h-dvh group-data-[fullscreen=true]/room:w-full! group-data-[fullscreen=true]/room:p-0"
				>
					<div
						class="size-full group-data-[fullscreen=true]/room:h-dvh"
						ref="playerContainer"
					>
						<OmniPlayer
							:source="store.state.room.currentSource"
							:show-add-hint="!isProjectionMode || isProjectionist"
							:start-muted="shieldPlayerSurface"
							@apiready="onPlayerApiReady"
							@playing="onPlaybackChange(true)"
							@paused="onPlaybackChange(false)"
							@ready="onPlayerReady"
						/>
						<!-- THC fork: click swallower toggles playback when the viewer is allowed controls -->
						<div
							id="mouse-event-swallower"
							class="absolute top-0 size-full"
							:class="{ hidden: controlsVisible }"
							@click="shouldShowControls ? togglePlayback() : null"
						></div>
						<div
							class="pointer-events-none absolute bottom-20 right-0 h-[70%] min-h-17.5 w-100 px-2.5 py-1.25 max-lg:w-62.5"
							v-if="showInVideoChat"
						>
							<Chat ref="chat" @link-click="setAddPreviewText" />
						</div>
						<div
							class="absolute inset-0 z-200 flex items-center justify-center"
							v-if="mediaPlaybackBlocked"
						>
							<Button size="xl" variant="default" @click="onClickUnblockPlayback">
								<Icon :icon="mdiPlay" class="size-5" />
								{{ $t("common.play") }}
							</Button>
						</div>
						<!-- Audience Play Button for Projection Mode -->
						<AudiencePlayButton
							:is-projection-mode="isProjectionMode"
							:is-projectionist="isProjectionist"
							:playback-stalled="playbackStalled"
							:needs-unmute="needsUnmute"
							@unblock="onClickUnblockPlayback"
							@unmute="onClickUnmute"
						/>
					</div>
					<VideoControls
						v-if="shouldShowControls"
						:slider-position="sliderPosition"
						:true-position="truePosition"
						:controls-visible="controlsVisible"
						:key="currentSource?.id"
						:mode="controlsMode"
						:is-projection-mode="isProjectionMode"
						:is-projectionist="isProjectionist"
					/>
				</div>
				<div
					v-if="showChatPanel"
					class="flex h-full max-lg:h-[60vh] max-lg:w-full"
					data-cy="room-side-panel"
				>
					<ResizeHandle
						v-model="chatPanelWidth"
						:label="$t('chat.resize-panel')"
						:direction="-1"
						:min="CHAT_PANEL_MIN_WIDTH"
						:default-size="DEFAULT_CHAT_PANEL_WIDTH"
						class="max-lg:hidden"
					/>
					<div
						class="h-full px-2 max-lg:w-full!"
						:style="{ width: `${chatPanelWidth}px` }"
					>
						<RoomSidePanel v-model:tab="sidePanelTab">
							<template #actions>
								<Button
									v-if="inVideoChatAllowed"
									variant="ghost"
									size="icon-sm"
									:aria-label="$t('chat.move-into-video')"
									:title="$t('chat.move-into-video')"
									@click="moveChatIntoVideo"
								>
									<Icon :icon="mdiPictureInPictureBottomRight" class="size-4" />
								</Button>
							</template>
							<template #chat>
								<Chat
									ref="chat"
									always-visible
									hide-header
									@link-click="setAddPreviewText"
								/>
							</template>
							<template #users>
								<UserList :users="Array.from(store.state.users.users.values())" />
							</template>
						</RoomSidePanel>
					</div>
				</div>
			</div>
			<div class="my-2.5">
				<RestoreQueue />
				<VoteSkip />
			</div>
			<div class="flex w-full max-lg:flex-col">
				<div class="w-3/5 grow max-lg:w-full">
					<Tabs v-model="queueTab" class="overflow-visible">
						<TabsList class="w-full">
							<TabsTrigger value="queue" class="flex-1 gap-2">
								<Icon :icon="mdiFormatListBulleted" class="size-4" />
								<span class="mx-2 max-lg:hidden">{{ $t("room.tabs.queue") }}</span>
								<Badge variant="secondary" class="ml-1">
									{{
										store.state.room.queue.length <= 99
											? $n(store.state.room.queue.length)
											: "99+"
									}}
								</Badge>
							</TabsTrigger>
							<TabsTrigger value="add" class="flex-1 gap-2">
								<Icon :icon="mdiPlus" class="size-4" />
								<span class="mx-2 max-lg:hidden">{{ $t("common.add") }}</span>
							</TabsTrigger>
							<TabsTrigger value="settings" class="flex-1 gap-2">
								<Icon :icon="mdiWrench" class="size-4" />
								<span class="mx-2 max-lg:hidden">{{
									$t("room.tabs.settings")
								}}</span>
							</TabsTrigger>
						</TabsList>

						<TabsContentAnimatedGroup>
							<TabsContentAnimated value="queue">
								<VideoQueue @switchtab="queueTab = 'add'" />
							</TabsContentAnimated>
							<TabsContentAnimated value="add">
								<AddPreview ref="addpreview" />
							</TabsContentAnimated>
							<TabsContentAnimated value="settings">
								<RoomSettingsForm ref="settings" />
							</TabsContentAnimated>
						</TabsContentAnimatedGroup>
					</Tabs>
				</div>
				<div class="flex min-h-125 flex-col gap-2.5 px-2.5">
					<div v-if="debugMode">
						<Card>
							<CardHeader>
								<CardTitle>Debug (prod: {{ production }})</CardTitle>
							</CardHeader>
							<CardContent
								class="flex flex-col gap-1 font-mono text-xs text-muted-foreground"
							>
								<div>Player status: {{ store.state.playerStatus }}</div>
								<div v-if="store.state.playerBufferPercent">
									Buffered:
									{{ Math.round(store.state.playerBufferPercent * 10000) / 100 }}%
								</div>
								<div
									v-if="
										store.state.playerBufferSpans &&
										store.state.playerBufferSpans.length > 0
									"
								>
									Buffered spans:
									{{ store.state.playerBufferSpans.length }}
									{{
										Array.from(
											{ length: store.state.playerBufferSpans.length },
											(v, k) => k++,
										)
											.map(
												i =>
													`${i}: [${secondsToTimestamp(
														store.state.playerBufferSpans?.start(i) ??
															0,
													)} => ${secondsToTimestamp(
														store.state.playerBufferSpans?.end(i) ?? 0,
													)}]`,
											)
											.join(" ")
									}}
								</div>
								<div>Is Mobile: {{ isMobile }}</div>
								<div>Device Orientation: {{ orientation }}</div>
								<div>
									Video controls: timeoutId:
									{{ videoControlsHideTimeout }} visible:
									{{ controlsVisible }}
								</div>
								<div class="mt-2 flex gap-2">
									<Button
										size="sm"
										variant="outline"
										@click="roomapi.kickMe()"
										:disabled="!isConnected"
									>
										{{ $t("room.kick-me") }}
									</Button>
									<Button
										size="sm"
										variant="outline"
										@click="roomapi.kickMe(1000)"
										:disabled="!isConnected"
									>
										Disconnect Me
									</Button>
								</div>
							</CardContent>
						</Card>
					</div>
					<UserList
						v-if="!showChatPanel"
						:users="Array.from(store.state.users.users.values())"
					/>
					<ShareInvite />
				</div>
			</div>
		</div>
		<!-- THC fork: footer hidden in embed/controls-only modes (it's a root-level sibling) -->
		<footer
			class="border-t px-4 py-6 text-center"
			v-if="!store.state.fullscreen && !isEmbedMode && !isControlsOnlyMode"
		>
			<p class="label-mono text-muted-foreground" v-if="isOfficialSite()">
				<router-link to="/privacypolicy">{{ $t("footer.privacy-policy") }}</router-link>
			</p>
			<p class="mt-2 font-mono text-xs text-dim">{{ gitCommit }}</p>
		</footer>
		<Transition name="ott-overlay">
			<div
				v-if="showDisconnectedOverlay"
				class="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background/95 backdrop-blur-sm"
			>
				<RoomDisconnected />
			</div>
		</Transition>
		<ServerMessageHandler />
		<WorkaroundPlaybackStatusUpdater />
		<WorkaroundUserStateNotifier />
	</div>
</template>

<script lang="ts">
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import {
	Tabs,
	TabsContentAnimated,
	TabsContentAnimatedGroup,
	TabsList,
	TabsTrigger,
} from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
	mdiPlay,
	mdiFormatListBulleted,
	mdiPlus,
	mdiWrench,
	mdiEarth,
	mdiEyeOff,
	mdiLock,
	mdiCircle,
	mdiPictureInPictureBottomRight,
} from "@mdi/js";
import {
	defineComponent,
	ref,
	type Ref,
	unref,
	computed,
	watch,
	onMounted,
	onUnmounted,
	nextTick,
	provide,
	useTemplateRef,
} from "vue";
import AddPreview from "@/components/AddPreview.vue";
import { calculateCurrentPosition } from "ott-common/timestamp";
import { PlayerStatus } from "ott-common/models/types";
import _ from "lodash";
import OmniPlayer from "@/components/players/OmniPlayer.vue";
import Chat from "@/components/Chat.vue";
import ChatPlacementToggle from "@/components/ChatPlacementToggle.vue";
import NowPlaying from "@/components/NowPlaying.vue";
import ResizeHandle from "@/components/ResizeHandle.vue";
import RoomSidePanel, { type RoomSidePanelTab } from "@/components/RoomSidePanel.vue";
import UserList from "@/components/UserList.vue";
import VideoQueue from "@/components/VideoQueue.vue";
import RoomSettingsForm from "@/components/RoomSettingsForm.vue";
import ShareInvite from "@/components/ShareInvite.vue";
import ClientSettingsDialog from "@/components/ClientSettingsDialog.vue";
import RoomDisconnected from "../components/RoomDisconnected.vue";
import { useConnection } from "@/plugins/connection";
import { useRoomApi } from "@/util/roomapi";
import ServerMessageHandler from "@/components/ServerMessageHandler.vue";
import WorkaroundPlaybackStatusUpdater from "@/components/WorkaroundPlaybackStatusUpdater.vue";
import WorkaroundUserStateNotifier from "@/components/WorkaroundUserStateNotifier.vue";
import { useStore } from "@/store";
import { useI18n } from "vue-i18n";
import { useRouter, useRoute } from "vue-router";
import type { ServerMessageSync } from "ott-common/models/messages";
import { useScreenOrientation, useMouseInElement, useMediaQuery } from "@vueuse/core";
import { KeyboardShortcuts, RoomKeyboardShortcutsKey } from "@/util/keyboard-shortcuts";
import VideoControls from "@/components/controls/VideoControls.vue";
import AudiencePlayButton from "@/components/AudiencePlayButton.vue";
import { usePlaybackStall } from "@/util/playback-stall";
import RestoreQueue from "@/components/RestoreQueue.vue";
import VoteSkip from "@/components/VoteSkip.vue";
import { waitForToken } from "@/util/token";
import { useSfx } from "@/plugins/sfx";
import { secondsToTimestamp } from "@/util/timestamp";
import {
	useCaptions,
	useMediaPlayer,
	useRoomFullscreen,
	useVolume,
} from "@/components/composables";
import { useGrants } from "@/components/composables/grants";
import { isOfficialSite } from "@/util/misc";
import { Visibility } from "ott-common/models/types";
import { ChatPlacement, DEFAULT_CHAT_PANEL_WIDTH } from "@/stores/settings";

const VIDEO_CONTROLS_HIDE_TIMEOUT = 3000;
const QUEUE_TABS = ["queue", "add", "settings"] as const;
const CHAT_PANEL_MIN_WIDTH = 280;

type QueueTab = (typeof QUEUE_TABS)[number];

// THC fork: hoisted to module scope (biome lint/performance/useTopLevelRegex)
const MOBILE_UA_REGEX = /android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini/i;

// biome-ignore lint/style/noVueOptionsApi: TODO: convert to setup
export default defineComponent({
	name: "room",
	components: {
		VideoControls,
		AudiencePlayButton,
		VideoQueue,
		OmniPlayer,
		Chat,
		ChatPlacementToggle,
		NowPlaying,
		ResizeHandle,
		RoomSidePanel,
		AddPreview,
		UserList,
		RoomSettingsForm,
		ShareInvite,
		ClientSettingsDialog,
		RoomDisconnected,
		ServerMessageHandler,
		WorkaroundPlaybackStatusUpdater,
		WorkaroundUserStateNotifier,
		RestoreQueue,
		VoteSkip,
		Badge,
		Button,
		Card,
		CardHeader,
		CardTitle,
		CardContent,
		Icon,
		Tabs,
		TabsContentAnimated,
		TabsContentAnimatedGroup,
		TabsList,
		TabsTrigger,
		Tooltip,
		TooltipContent,
		TooltipTrigger,
	},
	setup() {
		const store = useStore();
		const connection = useConnection();
		const roomapi = useRoomApi(connection);
		const { t } = useI18n();
		const router = useRouter();
		const route = useRoute();

		// Embed mode detection
		const isEmbedMode = computed(() => {
			const isEmbed = route.query.embed === "true";
			if (isEmbed) {
				console.log("🎬 Embed mode activated");
			}
			return isEmbed;
		});

		// Projection booth mode detection
		const isProjectionMode = computed(() => {
			const isProjection = route.query.projection === "true";
			if (isProjection) {
				console.log("🎬 Projection booth mode activated");
			}
			return isProjection;
		});

		// Controls-only mode detection (for separate controls iframe)
		const isControlsOnlyMode = computed(() => {
			const isControlsOnly = route.query.controlsonly === "true";
			if (isControlsOnly) {
				console.log("🎮 Controls-only mode activated");
			}
			return isControlsOnly;
		});

		// Projectionist status (for projection booth mode)
		// Use internal ref that gets updated, wrapped in computed for reactivity
		const isProjectionistValue = ref(false);
		const isProjectionist = computed(() => isProjectionistValue.value);

		// Reactive state for screen dimensions and fullscreen (for mobile controls detection)
		const isMobilePortrait = ref(false);
		const isMobileLandscape = ref(false);
		const isInFullscreen = ref(false);
		let orientationMQ: MediaQueryList | null = null;

		// Check if mobile=check parameter is present (means parent wants us to verify mobile status)
		const shouldCheckMobile = computed(() => {
			return route.query.mobile === "check";
		});

		function hasTouchSupport() {
			// msMaxTouchPoints is the legacy IE/Edge spelling, absent from the DOM typings.
			const legacyTouchPoints =
				(navigator as Navigator & { msMaxTouchPoints?: number }).msMaxTouchPoints ?? 0;
			return (
				"ontouchstart" in window || navigator.maxTouchPoints > 0 || legacyTouchPoints > 0
			);
		}

		// More reliable mobile detection using user agent AND screen size
		function isTrulyMobile() {
			// Check user agent for mobile devices
			const userAgent = navigator.userAgent || navigator.vendor || window.opera;
			const isMobileUA = MOBILE_UA_REGEX.test(userAgent.toLowerCase());

			// Check screen size
			const isMobileScreen = window.matchMedia("(max-width: 760px)").matches;

			// Check for touch capability
			const isTouchDevice = hasTouchSupport();

			// If mobile=check parameter is present, require mobile user agent AND screen size AND touch capability
			// This prevents desktop browsers with small windows from triggering mobile behavior
			if (shouldCheckMobile.value) {
				console.log("🔍 Mobile check:", {
					isMobileUA,
					isMobileScreen,
					isTouchDevice,
					userAgent: userAgent.substring(0, 50),
				});
				return isMobileUA && isMobileScreen && isTouchDevice;
			}

			// Fallback: just use screen size
			return isMobileScreen;
		}

		/**
		 * THC fork: a phone held sideways.
		 *
		 * `isTrulyMobile()` can't be reused here: it keys off `max-width: 760px`, and a phone
		 * in landscape is usually *wider* than that (an iPhone 14 is 844px across). So we key
		 * off viewport height instead — a short landscape viewport on a touch device is a
		 * phone, while a tablet in landscape (768px+ tall) has room to spare and is excluded.
		 */
		function isPhoneLandscapeViewport() {
			const isLandscape = window.matchMedia("(orientation: landscape)").matches;
			const isShort = window.matchMedia("(max-height: 500px)").matches;

			return isLandscape && isShort && hasTouchSupport();
		}

		function updateViewportState() {
			const isMobile = isTrulyMobile();
			const isPortrait = window.matchMedia("(orientation: portrait)").matches;
			isMobilePortrait.value = isMobile && isPortrait;
			isMobileLandscape.value = isPhoneLandscapeViewport();

			if (shouldCheckMobile.value) {
				console.log("📱 Viewport state updated:", {
					isMobile,
					isPortrait,
					isMobilePortrait: isMobilePortrait.value,
					isMobileLandscape: isMobileLandscape.value,
				});
			}
		}

		function updateFullscreenState() {
			isInFullscreen.value = document.fullscreenElement !== null;
		}

		// Compute whether controls should be shown
		// In projection mode, hide controls on mobile portrait for audience (show in landscape/fullscreen)
		const shouldShowControls = computed(() => {
			// Controls-only mode always shows controls
			if (isControlsOnlyMode.value) {
				return true;
			}

			// Projection mode audience: hide controls on mobile portrait (unless fullscreen)
			// Controls will show in landscape or when fullscreen
			if (isProjectionMode.value && !isProjectionist.value) {
				// Hide controls if mobile + portrait + not fullscreen
				if (isMobilePortrait.value && !isInFullscreen.value) {
					console.log(
						"🎬 Hiding controls on mobile portrait (audience mode) - controls hidden until landscape or fullscreen",
					);
					return false;
				}
			}

			console.log("🎬 shouldShowControls decision:", {
				isControlsOnlyMode: isControlsOnlyMode.value,
				isProjectionMode: isProjectionMode.value,
				isProjectionist: isProjectionist.value,
				isMobilePortrait: isMobilePortrait.value,
				isInFullscreen: isInFullscreen.value,
				result: true,
			});

			// Default: show controls
			return true;
		});

		/**
		 * THC fork: immersive landscape — phone held sideways inside the embed iframe.
		 *
		 * The video gets the entire viewport and the control bar floats over the bottom of
		 * it (auto-hiding while playback runs) instead of reserving a strip underneath, so
		 * none of the picture is traded away for chrome.
		 */
		const isImmersiveLandscape = computed(() => isEmbedMode.value && isMobileLandscape.value);

		/**
		 * THC fork: keep #mouse-event-swallower over the player at ALL times for a
		 * projection-mode audience, instead of dropping it whenever our own controls
		 * are showing.
		 *
		 * The shield is what stops pointer events reaching the embedded player. It
		 * was hidden on `controlsVisible`, which is set BY hovering the video — so
		 * the moment a viewer moved the mouse, the shield came down and the hover
		 * landed on the player instead. Providers draw their own chrome on hover
		 * (YouTube puts a large centred pause over the frame even with
		 * `controls: 0`), so a pause button appeared over a broadcast that the
		 * audience is not supposed to be able to pause.
		 *
		 * Audience only. The projectionist IS driving playback and must keep every
		 * way of reaching the player they have today.
		 *
		 * Click behaviour is deliberately untouched: the shield already swallowed
		 * taps everywhere except that hover window, so keeping it up only removes a
		 * gap — it does not give a tap a new meaning.
		 */
		const shieldPlayerSurface = computed(
			() => isProjectionMode.value && !isProjectionist.value,
		);

		// video control visibility
		const controlsVisible = ref(true);
		const videoControlsHideTimeout = ref<ReturnType<typeof setTimeout> | null>(null);
		const playerContainer = useTemplateRef<HTMLDivElement>("playerContainer");
		const mouse = useMouseInElement(playerContainer);
		const isIframeBasedPlayer = ref(false);

		function setVideoControlsVisibility(visible: boolean) {
			controlsVisible.value = visible;
			if (videoControlsHideTimeout.value) {
				clearTimeout(videoControlsHideTimeout.value);
				videoControlsHideTimeout.value = null;
			}
		}
		/**
		 * Show the video controls, then hide them after `VIDEO_CONTROLS_HIDE_TIMEOUT` milliseconds.
		 */
		function activateVideoControls() {
			setVideoControlsVisibility(true);
			if (controlsMode.value !== "outside-video") {
				videoControlsHideTimeout.value = setTimeout(() => {
					setVideoControlsVisibility(false);
				}, VIDEO_CONTROLS_HIDE_TIMEOUT);
			}
		}

		watch([mouse.x, mouse.y], () => {
			if (!store.state.room.isPlaying) {
				setVideoControlsVisibility(true);
				return;
			}

			// For non-iframe players, only show controls when mouse is inside the player
			if (!isIframeBasedPlayer.value && mouse.isOutside.value) {
				return;
			}

			activateVideoControls();
		});

		const controlsMode = computed<"in-video" | "outside-video">(() => {
			// THC fork: the controls OVERLAY the picture everywhere we are embedded.
			//
			// This started as an immersive-landscape-only rule ("a strip below the
			// video would eat into the picture on a short viewport"), but that
			// argument is not about landscape — it is about being an embed. An
			// embed is a fixed-aspect window punched into someone else's page, and
			// the host has to commit to a height before it knows what will play. A
			// strip below the picture is therefore paid for out of the host's box,
			// and the host cannot know when to budget for it: `outside-video` is
			// YouTube-only and its height is breakpoint-dependent (90px, or 80px
			// at/below $xs-max), while every other service — Vimeo, PeerTube,
			// direct video — needs nothing. One embed box cannot be right for both.
			//
			// Overlaying instead makes the requirement exactly 16:9 for every
			// service at every size, which is a height a host CAN commit to. The
			// consumer side of this is `.ott-embed-box` in thunderhillcinema's
			// app.css — it carried a `--ott-controls-h` fudge factor precisely
			// because of this split, and that knob goes away with this change.
			//
			// Normal (non-embed) mode is untouched: there the page owns its own
			// scroll and a strip below the picture costs nothing.
			if (isEmbedMode.value) {
				return "in-video";
			}
			return currentSource.value?.service === "youtube" ? "outside-video" : "in-video";
		});

		/**
		 * THC fork: what a tap on the video surface does.
		 *
		 * In immersive landscape the overlay controls fade out during playback, so a tap has
		 * to bring them back — the way every mobile player behaves. Toggling playback there
		 * would also let any audience member pause the room by fumbling the screen.
		 */
		function onPlayerSurfaceClick() {
			if (isImmersiveLandscape.value) {
				revealVideoControls();
				return;
			}
			// THC fork: overlay controls auto-hide (activateVideoControls arms the
			// timer for every mode except `outside-video`), and a touch device
			// fires no mouse movement to bring them back — so a tap on a hidden
			// bar has to reveal it before a tap can mean "toggle playback".
			// Otherwise the only affordance for reaching the controls is a mouse
			// the device may not have. Additive: this only intercepts taps that
			// would previously have toggled playback with the bar hidden.
			//
			// Immersive landscape above stays stricter — a tap NEVER toggles
			// there, so a fumbled screen cannot pause the room for everyone.
			if (controlsMode.value === "in-video" && !controlsVisible.value) {
				revealVideoControls();
				return;
			}
			if (shouldShowControls.value) {
				togglePlayback();
			}
		}

		/**
		 * THC fork: bring the overlay controls back, and fade them out again only if the
		 * video is actually running — a paused video keeps its controls up.
		 */
		function revealVideoControls() {
			if (store.state.room.isPlaying) {
				activateVideoControls();
			} else {
				setVideoControlsVisibility(true);
			}
		}

		// THC fork: touch devices fire no mouse movement, so nothing would otherwise start
		// the hide timer in immersive landscape. Drive it off playback state instead.
		watch(
			[isImmersiveLandscape, () => store.state.room.isPlaying],
			([immersive]) => {
				if (immersive) {
					revealVideoControls();
				}
			},
			{ immediate: true },
		);

		// actively calculate the current position of the video
		const truePosition = ref(0);
		const sliderPosition = ref(0);
		const iTimestampUpdater: Ref<ReturnType<typeof setInterval> | null> = ref(null);

		// THC fork: the last playhead position relayed to the embedding page.
		// `timestampUpdate` runs at 250ms, which is far finer than anything a
		// host needs for a seconds-granularity field, so the relay is throttled
		// to once a second — 4x fewer postMessages for the same visible result.
		const lastRelayedSecond = ref(-1);

		function relayPlayhead(position: number) {
			if (window.parent === window) {
				return;
			}
			const whole = Math.floor(position);
			if (whole === lastRelayedSecond.value) {
				return;
			}
			lastRelayedSecond.value = whole;
			// Origin "*" matches the projectionist-status and volume relays
			// above; a playback position is not sensitive, and the embedding
			// page is the one that put this iframe on screen.
			window.parent.postMessage({ type: "ott-playhead", position: whole }, "*");
		}

		function timestampUpdate() {
			if (!store.state.room.currentSource) {
				truePosition.value = 0;
				sliderPosition.value = 0;
				return;
			}
			truePosition.value = store.state.room.isPlaying
				? calculateCurrentPosition(
						store.state.room.playbackStartTime,
						new Date(),
						store.state.room.playbackPosition,
						store.state.room.playbackSpeed,
				  )
				: store.state.room.playbackPosition;
			sliderPosition.value = _.clamp(
				truePosition.value,
				0,
				store.state.room.currentSource?.length ?? 0,
			);
			relayPlayhead(sliderPosition.value);
		}

		onMounted(() => {
			iTimestampUpdater.value = setInterval(timestampUpdate, 250);

			// Initialize viewport and fullscreen state
			updateViewportState();
			updateFullscreenState();

			// Watch for orientation and resize changes
			window.addEventListener("resize", updateViewportState);
			orientationMQ = window.matchMedia("(orientation: portrait)");
			orientationMQ.addEventListener("change", updateViewportState);

			// Watch for fullscreen changes
			document.addEventListener("fullscreenchange", updateFullscreenState);

			// Listen for projectionist status from parent frame
			if (isProjectionMode.value) {
				const handleParentMessage = (event: MessageEvent) => {
					// Accept messages from any origin for now
					// TODO: Add origin validation in production
					if (event.data && event.data.type === "ott-projectionist-status") {
						const newStatus = event.data.isProjectionist === true;
						console.log(
							"🎬 Received projectionist message:",
							event.data,
							"setting to:",
							newStatus,
						);
						isProjectionistValue.value = newStatus;
						console.log("🎬 Projectionist ref updated to:", isProjectionistValue.value);
						console.log(
							"🎬 Computed isProjectionist now returns:",
							isProjectionist.value,
						);
					}
				};

				window.addEventListener("message", handleParentMessage);

				// Request initial status from parent
				if (window.parent && window.parent !== window) {
					window.parent.postMessage(
						{
							type: "ott-request-projectionist-status",
						},
						"*",
					);
				}
			}
		});

		onUnmounted(() => {
			if (iTimestampUpdater.value) {
				clearInterval(iTimestampUpdater.value);
			}
			window.removeEventListener("resize", updateViewportState);
			orientationMQ?.removeEventListener("change", updateViewportState);
			document.removeEventListener("fullscreenchange", updateFullscreenState);
		});

		watch(truePosition, async newPosition => {
			if (!player.isPlayerPresent()) {
				return;
			}
			// Never seek while the player is buffering — seeking destroys the
			// in-progress buffer fetch and creates a choppy stutter loop.
			if (store.state.playerStatus === PlayerStatus.buffering) {
				return;
			}
			const currentTime = player.getPosition();

			const diff = Math.abs(newPosition - (await currentTime));
			if (isNaN(diff)) {
				console.error("player diff is NaN, this is a bug", newPosition, currentTime);
				return;
			}
			if (diff > 2 && !mediaPlaybackBlocked.value) {
				player.setPosition(newPosition);
			}
		});

		// connection status
		const isConnected = computed(() => connection.connected);
		const connectionStatus = computed(() => {
			return connection.connected.value
				? t("room.con-status.connected")
				: t("room.con-status.connecting");
		});
		const connectionStatusColor = computed(() =>
			connection.connected.value ? "success" : "warning",
		);
		const showDisconnectedOverlay = computed(() => !!connection.kickReason.value);

		function rewriteUrlToRoomName() {
			if (store.state.room.name.length === 0) {
				return;
			}
			if (route.params.roomId !== store.state.room.name) {
				console.debug(
					`room name does not match URL, rewriting to "${store.state.room.name}"`,
				);
				router.replace({
					name: "room",
					params: { roomId: store.state.room.name },
				});
			}
		}

		async function waitForPlayer() {
			if (!player.isPlayerPresent()) {
				console.debug("waiting for player", player);
				await new Promise(resolve => {
					const stop = watch(player.player, async newPlayer => {
						if (newPlayer) {
							stop();
							resolve(true);
						}
					});
					// const interval = setInterval(() => {
					// 	if (player.isPlayerPresent()) {
					// 		clearInterval(interval);
					// 		resolve(true);
					// 	}
					// }, 100);
				});
			}
			if (!player.isPlayerPresent()) {
				return Promise.reject("Can't wait for player api ready: player not present");
			}
			if (player.apiReady.value) {
				return;
			}
			console.debug("detected player, waiting for api ready");
			await new Promise(resolve => {
				// const stop = watch(player.apiReady, async newReady => {
				// 	if (newReady) {
				// 		stop();
				// 		resolve(true);
				// 	}
				// });
				const interval = setInterval(() => {
					if (player.apiReady.value) {
						clearInterval(interval);
						resolve(true);
					}
				}, 100);
			});
		}

		async function onSyncMsg(msg: ServerMessageSync) {
			rewriteUrlToRoomName();
			if (msg.isPlaying !== undefined && !mediaPlaybackBlocked.value) {
				await applyIsPlaying(msg.isPlaying);
			}
		}

		function onRoomCreated() {
			if (connection.active.value) {
				connection.disconnect();
			}
			setTimeout(() => {
				if (!connection.active.value) {
					connection.connect(route.params.roomId as string);
				}
			}, 100);
		}

		let roomCreatedUnsub: (() => void) | null = null;
		onMounted(async () => {
			await waitForToken(store);

			connection.addMessageHandler("sync", onSyncMsg);
			if (!connection.active.value) {
				connection.connect(route.params.roomId as string);
			}

			roomCreatedUnsub = store.subscribe(mutation => {
				if (mutation.type === "misc/ROOM_CREATED") {
					onRoomCreated();
				}
			});
		});

		onUnmounted(() => {
			connection.removeMessageHandler("sync", onSyncMsg);
			connection.disconnect();

			if (roomCreatedUnsub) {
				roomCreatedUnsub();
			}
		});

		// player management
		const player = useMediaPlayer();
		const volume = useVolume();

		// Volume sync between iframes via postMessage
		// When in controls-only mode, send volume changes to parent window
		watch(
			() => volume.volume.value,
			newVolume => {
				if (isControlsOnlyMode.value && window.parent !== window) {
					window.parent.postMessage(
						{
							type: "ott-volume-change",
							volume: newVolume,
							isMuted: volume.isMuted.value,
						},
						"*",
					);
					console.log("🔊 Sending volume change to parent:", newVolume);
				}
			},
		);

		// Listen for volume changes from controls iframe and apply them
		const handleVolumeMessage = (event: MessageEvent) => {
			if (event.data.type === "ott-volume-change") {
				console.log("🔊 Received volume change:", event.data.volume);
				volume.volume.value = event.data.volume;
				if (event.data.isMuted !== undefined) {
					volume.isMuted.value = event.data.isMuted;
				}
			}
		};

		onMounted(() => {
			window.addEventListener("message", handleVolumeMessage);
		});

		onUnmounted(() => {
			window.removeEventListener("message", handleVolumeMessage);
		});

		function togglePlayback() {
			if (store.state.room.isPlaying) {
				roomapi.pause();
			} else {
				roomapi.play();
			}
		}

		function seekDelta(delta: number) {
			roomapi.seek(
				_.clamp(truePosition.value + delta, 0, store.state.room.currentSource?.length ?? 0),
			);
		}

		// Indicates that starting playback is blocked by the browser. This usually means that the user needs
		// to interact with the page before playback can start. This is because browsers block autoplaying videos.
		const mediaPlaybackBlocked = ref(false);

		async function applyIsPlaying(playing: boolean): Promise<void> {
			await waitForPlayer();
			if (!player.isPlayerPresent()) {
				return Promise.reject("Can't apply IsPlaying: player not present");
			}
			try {
				if (playing) {
					await player.play();
				} else {
					await player.pause();
				}
				mediaPlaybackBlocked.value = false;
				return;
			} catch (e) {
				if (e instanceof DOMException && e.name === "NotAllowedError") {
					mediaPlaybackBlocked.value = true;
				} else {
					console.error("Can't apply IsPlaying: ", e.name, e);
				}
			}
		}

		function onClickUnblockPlayback(): void {
			player?.setPosition(truePosition.value);
			applyIsPlaying(store.state.room.isPlaying);
		}

		function onPlayerApiReady() {
			console.debug("internal player API is now ready");
		}

		/**
		 * THC fork: what THIS browser's player is actually doing, as distinct
		 * from what the room says. Fed by the player's own `playing` / `paused`
		 * events, which is the only place the difference is visible — see
		 * `usePlaybackStall`.
		 */
		const localPlaying = ref(false);

		async function onPlaybackChange(changeTo: boolean) {
			console.debug(`onPlaybackChange: ${changeTo}`);
			localPlaying.value = changeTo;
			if (!changeTo) {
				setVideoControlsVisibility(true);
			} else {
				activateVideoControls();
			}
			if (changeTo === store.state.room.isPlaying) {
				return;
			}

			await applyIsPlaying(store.state.room.isPlaying);
		}

		/**
		 * THC fork: the room is playing but this viewer's picture never started.
		 *
		 * Scoped to the shielded audience — `shieldPlayerSurface` names exactly
		 * the viewers who cannot reach the player themselves, so the two answer
		 * the same question and cannot drift. The projectionist keeps every
		 * control they have and needs no overlay.
		 */
		const { stalled: playbackStalled } = usePlaybackStall({
			roomPlaying: computed(() => store.state.room.isPlaying),
			localPlaying,
			enabled: shieldPlayerSurface,
			// Read from the store rather than the `currentSource` computed below
			// — that one is declared later in this setup and would be in its
			// temporal dead zone here.
			sourceKey: computed(() => store.state.room.currentSource?.id),
		});

		/**
		 * THC fork: a shielded audience's player starts MUTED (see
		 * `:start-muted="shieldPlayerSurface"` on OmniPlayer) so the browser lets
		 * it autoplay at all — a gesture on our overlay never reaches the nested
		 * YouTube iframe, so with-sound autoplay is impossible and muted autoplay
		 * is the only start there is. `audienceMuted` tracks whether this viewer
		 * has lifted that yet; it stays muted across film cuts once set false (the
		 * player keeps its unmuted state), so sound is a one-time tap per session.
		 */
		const audienceMuted = ref(true);

		// Playing, but still muted: sound is the one thing missing. Gated on the
		// same shield as the stall so a projectionist (who drives the player) and
		// a normal room never see the prompt.
		const needsUnmute = computed(
			() => shieldPlayerSurface.value && localPlaying.value && audienceMuted.value,
		);

		// Answered locally, inside the tap: the room is already playing, so asking
		// it changes nothing. `unMute` lifts YouTube's mute (distinct from volume,
		// which `setVolume` already restored on api-ready), and the overlay clears
		// because `needsUnmute` goes false.
		function onClickUnmute(): void {
			player.unMute();
			audienceMuted.value = false;
		}

		function onPlayerReady() {
			if (
				currentSource.value?.service === "vimeo" ||
				currentSource.value?.service === "youtube"
			) {
				onPlayerReadyApplyRoomState();
			}
			isIframeBasedPlayer.value = !!playerContainer.value?.querySelector("iframe");
			console.log("isIframeBasedPlayer:", isIframeBasedPlayer.value);
		}
		// Iframe-based players can (re)enter the ready state without having the room's current
		// position/play state applied yet (e.g. YouTube's native-controls toggle remounts the
		// player, landing it cued at position 0). Re-apply both here rather than waiting for the
		// timestamp watcher, which never fires while the room is paused.
		async function onPlayerReadyApplyRoomState() {
			player?.setPosition(truePosition.value);
			await applyIsPlaying(store.state.room.isPlaying);
		}

		const captions = useCaptions();
		function isCaptionsSupported() {
			return captions.isCaptionsSupported.value;
		}
		function getCaptionsTracks() {
			return captions.captionsTracks.value;
		}

		// misc UI stuff
		const isMobile = useMediaQuery("only screen and (max-width: 760px)");
		const orientation = useScreenOrientation();
		const fullscreen = useRoomFullscreen();
		const queueTab = ref<QueueTab>("queue");
		const roomSettingsForm = ref<typeof RoomSettingsForm | null>(null);

		onMounted(() => {
			if (!orientation.isSupported.value) {
				return;
			}

			watch(orientation.orientation, async newOrientation => {
				if (!newOrientation) {
					return;
				}
				if (isMobile.value) {
					if (newOrientation.startsWith("landscape")) {
						await fullscreen.enter();
					} else {
						await fullscreen.exit();
					}
				}
			});
		});

		onUnmounted(() => {
			// pseudo-fullscreen would otherwise keep the navbar hidden on other pages
			if (fullscreen.isFullscreen.value && !document.fullscreenElement) {
				fullscreen.exit();
			}
		});

		watch(queueTab, async newTab => {
			if (roomSettingsForm.value && newTab === "settings") {
				await roomSettingsForm.value.loadRoomSettings();
			}
		});

		const granted = useGrants();

		const addpreview = ref<typeof AddPreview | null>(null);
		async function setAddPreviewText(text: string) {
			queueTab.value = "add";
			await nextTick();
			if (!addpreview.value) {
				// HACK: the tab is not yet mounted, so we need to wait for it to be mounted
				// this will be more elegant when we have a new vue 3 style global event bus.
				await nextTick();
			}
			if (addpreview.value) {
				addpreview.value.setAddPreviewText(text);
			} else {
				console.error("addpreview is not mounted, can't set text");
			}
		}

		// keyboard shortcuts
		const shortcuts = new KeyboardShortcuts();
		shortcuts.bind([{ code: "Space" }, { code: "KeyK" }], () => {
			if (granted("playback.play-pause")) {
				togglePlayback();
			}
		});
		shortcuts.bind(
			[{ code: "ArrowLeft" }, { code: "ArrowRight" }, { code: "KeyJ" }, { code: "KeyL" }],
			(e: KeyboardEvent) => {
				if (granted("playback.seek")) {
					let seekIncrement = 5;
					if (e.ctrlKey || e.code === "KeyJ" || e.code === "KeyL") {
						seekIncrement = 10;
					}
					if (e.code === "ArrowLeft" || e.code === "KeyJ") {
						seekIncrement *= -1;
					}

					seekDelta(seekIncrement);
				}
			},
		);
		shortcuts.bind({ code: "Home" }, () => {
			if (granted("playback.seek")) {
				roomapi.seek(0);
			}
		});
		shortcuts.bind({ code: "End" }, () => {
			if (granted("playback.skip")) {
				roomapi.skip();
			}
		});
		shortcuts.bind([{ code: "ArrowUp" }, { code: "ArrowDown" }], (e: KeyboardEvent) => {
			volume.volume.value = _.clamp(
				volume.volume.value + 5 * (e.code === "ArrowDown" ? -1 : 1),
				0,
				100,
			);
		});
		shortcuts.bind({ code: "F12", ctrlKey: true, shiftKey: true }, () => {
			debugMode.value = !debugMode.value;
		});
		function onKeyDown(e: KeyboardEvent) {
			shortcuts.handleKeyDown(e);
		}
		provide(RoomKeyboardShortcutsKey, shortcuts);

		onMounted(() => {
			window.addEventListener("keydown", onKeyDown);
		});

		onUnmounted(() => {
			window.removeEventListener("keydown", onKeyDown);
		});

		const roomVisibility = computed(() => store.state.room.visibility);

		const roomVisibilityIcon = computed(() => {
			switch (roomVisibility.value) {
				case Visibility.Public:
					return mdiEarth;
				case Visibility.Unlisted:
					return mdiEyeOff;
				case Visibility.Private:
					return mdiLock;
				default:
					return mdiEyeOff;
			}
		});

		const roomVisibilityLabel = computed(() => {
			switch (roomVisibility.value) {
				case Visibility.Public:
					return t("room-settings.public");
				case Visibility.Unlisted:
					return t("room-settings.unlisted");
				case Visibility.Private:
					return t("room-settings.private");
				default:
					return "This is a bug";
			}
		});

		async function onVisibilityClick() {
			queueTab.value = "settings";
			await nextTick();
			if (roomSettingsForm.value) {
				await roomSettingsForm.value.loadRoomSettings();
				await nextTick();
				roomSettingsForm.value.openVisibilityMenu();
				roomSettingsForm.value.$el?.scrollIntoView({ behavior: "smooth" });
			}
		}

		// chat placement
		// YouTube's terms don't allow drawing anything over its player, so chat can't go in-video there.
		const inVideoChatAllowed = computed(() => currentSource.value?.service !== "youtube");
		const chatPlacement = computed(() =>
			inVideoChatAllowed.value ? store.state.settings.chatPlacement : ChatPlacement.panel,
		);
		const showChatPanel = computed(
			() => !store.state.fullscreen && chatPlacement.value === ChatPlacement.panel,
		);
		const showInVideoChat = computed(
			() =>
				inVideoChatAllowed.value &&
				(store.state.fullscreen || chatPlacement.value === ChatPlacement.video),
		);
		const chatPanelWidth = computed({
			get: () => store.state.settings.chatPanelWidth,
			set: chatPanelWidth => store.commit("settings/UPDATE", { chatPanelWidth }),
		});
		const sidePanelTab = ref<RoomSidePanelTab>("chat");
		// Chat remounts when it moves between the panel and the video, so the room owns this
		// shortcut instead of each Chat instance.
		const chat = ref<InstanceType<typeof Chat> | null>(null);
		shortcuts.bind({ code: "KeyT" }, () => {
			sidePanelTab.value = "chat";
			chat.value?.activate();
		});
		function moveChatIntoVideo() {
			store.commit("settings/UPDATE", { chatPlacement: ChatPlacement.video });
		}

		// small helper aliases
		const currentSource = computed(() => store.state.room.currentSource);
		const production = computed(() => store.state.production);

		// debug mode
		const debugMode = ref(!unref(production));
		provide("debugMode", debugMode);

		const sfx = useSfx();
		onMounted(async () => {
			await sfx.loadSfx();
		});

		const gitCommit = __COMMIT_HASH__;

		return {
			store,
			roomapi,
			granted,
			isOfficialSite,
			isEmbedMode,
			isProjectionMode,
			isProjectionist,
			isControlsOnlyMode,
			shouldShowControls,
			isImmersiveLandscape,
			onPlayerSurfaceClick,

			controlsVisible,
			shieldPlayerSurface,
			videoControlsHideTimeout,
			controlsMode,
			revealVideoControls,

			truePosition,
			sliderPosition,

			isConnected,
			connectionStatus,
			connectionStatusColor,
			showDisconnectedOverlay,

			player,
			volume,
			togglePlayback,
			onPlayerApiReady,
			onPlayerReady,
			onPlaybackChange,
			isCaptionsSupported,
			getCaptionsTracks,

			isMobile,
			queueTab,
			settings: roomSettingsForm,
			addpreview,
			setAddPreviewText,

			currentSource,
			production,
			debugMode,
			orientation: orientation.orientation,
			gitCommit,

			mediaPlaybackBlocked,
			onClickUnblockPlayback,
			playbackStalled,
			needsUnmute,
			onClickUnmute,
			secondsToTimestamp,

			roomVisibilityIcon,
			roomVisibilityLabel,

			inVideoChatAllowed,
			showChatPanel,
			showInVideoChat,
			chatPanelWidth,
			sidePanelTab,
			chat,
			moveChatIntoVideo,
			CHAT_PANEL_MIN_WIDTH,
			DEFAULT_CHAT_PANEL_WIDTH,
			onVisibilityClick,

			// MDI Icons
			mdiPlay,
			mdiFormatListBulleted,
			mdiPlus,
			mdiWrench,
			mdiCircle,
			mdiPictureInPictureBottomRight,
		};
	},
});
</script>

<style lang="scss">
@use "../variables.scss";
@use "../components/controls/media-controls.scss";

$video-player-max-height: 75vh;
$video-player-max-height-theater: 90vh;
$in-video-chat-width: 400px;
$in-video-chat-width-small: 250px;

// Controls-only mode container (for separate controls iframe)
.controls-only-container {
	width: 100%;
	min-height: 80px;
	display: flex;
	align-items: center;
	background: transparent;
	overflow: hidden; // Hide any overflow content
}

.video-container {
	display: grid;
	grid-template-columns: 1fr auto;
	grid-template-rows: minmax(400px, 70vh);
	width: 100%;
}

.video-subcontainer {
	position: relative;
	display: flex;
	flex-direction: column;
	height: 100%;
}

.player-container {
	width: 100%;
	height: 100%;
}

.layout-default {
	.video-subcontainer {
		width: 80%;
		justify-self: center;

		@media (max-width: variables.$md-max) {
			width: 100%;
		}
	}
}

.layout-theater {
	padding: 0;

	.video-container {
		grid-template-rows: minmax(400px, 85vh);
	}

	.room-title {
		font-size: 24px;
	}
}

.fullscreen {
	padding: 0;

	.video-container {
		display: block;
		margin: 0;
		height: 100vh;
		max-height: 100vh;
		aspect-ratio: inherit;
		width: 100vw;
	}

	.video-subcontainer {
		width: 100%;
		max-height: 100vh;
		padding: 0;
	}

	.player-container {
		height: 100vh;
	}
}

.in-video-chat {
	padding: 5px 10px;

	position: absolute;
	bottom: variables.$video-controls-height;
	right: 0;
	width: $in-video-chat-width;
	height: 70%;
	min-height: 70px;
	@media screen and (max-width: variables.$sm-max) {
		width: $in-video-chat-width-small;
	}
	pointer-events: none;
}

.out-video-chat {
	padding: 5px 10px;

	width: $in-video-chat-width;
	height: 300px;
	min-height: 100px;
	@media screen and (max-width: variables.$sm-max) {
		width: $in-video-chat-width-small;
	}
	pointer-events: none;
}

#mouse-event-swallower {
	position: absolute;
	top: 0;
	width: 100%;
	height: 100%;

	&.hide {
		display: none;
	}
}

.user-invite-container {
	padding: 0 10px;
	min-height: 500px;

	> * {
		margin-bottom: 10px;
	}
}

.queue-tab-content {
	// HACK: the save button in room settings is not sticky if overflow is not "visible"
	overflow: visible;
}

.tab-text {
	margin: 0 8px;

	@media screen and (max-width: variables.$sm-max) {
		display: none;
	}
}

.playback-blocked-prompt {
	position: absolute;
	top: 0;
	left: 0;
	width: 100%;
	height: 100%;
	z-index: 200;
	display: flex;
	justify-content: center;
	align-items: center;
}

.flip-list-move {
	transition: transform 0.5s;
}
.no-move {
	transition: transform 0s;
}

.room {
	@media (max-width: variables.$md-max) {
		padding: 0;
	}
}

.room-header {
	display: flex;
	flex-direction: row;
	align-items: center;
	margin: 0 10px;
	> * {
		align-self: flex-end;
	}
}

.overlay-disconnected {
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	width: 100%;
	height: 100%;

	.content {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		width: 100%;
		height: 100%;
		position: inherit;
	}
}

.banners {
	margin: 10px 0;
}

.grow {
	flex-grow: 1;
}

.under-video-grid {
	display: flex;
	width: 100%;

	@media screen and (max-width: variables.$sm-max) {
		flex-direction: column;
	}
}

.under-video-tabs {
	flex-grow: 1;
	width: 60%;

	@media screen and (max-width: variables.$sm-max) {
		width: 100%;
	}
}

/* THC fork: scrollbar hiding for projection/embed modes is handled globally by the
   `.scrollbarBeGone` class that App.vue adds to <html>/<body> only in those modes,
   so we no longer hide scrollbars unconditionally here (which would affect normal mode). */

/* Embed container styles - clean, minimal video player only */
.embed-container {
	position: fixed;
	top: 0;
	left: 0;
	width: 100vw;
	height: 100vh;
	background: #000;
	margin: 0;
	padding: 0;
	overflow: hidden;

	// Force Vuetify scrollbar offset to 0 in embed mode to prevent gray bar
	--v-scrollbar-offset: 0px !important;

	// Explicitly hide any scrollbar elements
	scrollbar-width: none; // Firefox
	-ms-overflow-style: none; // IE/Edge

	&::-webkit-scrollbar {
		display: none; // Chrome/Safari
		width: 0;
		height: 0;
	}

	// Mobile viewport handling
	@media (max-width: variables.$xs-max) {
		// Use dynamic viewport height for mobile browsers
		height: 100dvh;
		// Ensure proper touch scrolling is disabled
		touch-action: none;
		-webkit-overflow-scrolling: touch;
		// THC fork: the 24px top gutter that used to live here is GONE.
		// It was added as "restore 24px top padding on mobile to prevent video
		// cutoff" (2ea9e935) — a partial mitigation for the site header
		// painting over the top of the picture. It never could have worked:
		// the header is 64px. The header is now hidden for the whole of embed
		// mode (App.vue), so the gutter has nothing left to clear, and keeping
		// it would spend 24px of a box that is budgeted at exactly 16:9.
	}
}

.embed-container .video-container {
	width: 100%;
	height: 100%;
	display: grid;
	grid-template-columns: 1fr;
	grid-template-rows: 1fr;
	margin: 0;
	padding: 0;
	overflow: hidden;

	// Ensure no scrollbar gutter
	scrollbar-width: none;
	-ms-overflow-style: none;

	&::-webkit-scrollbar {
		display: none;
		width: 0;
	}

	@media (max-width: variables.$xs-max) {
		height: 100%; // Fill parent container with padding
		// Ensure content fills mobile viewport properly
		min-height: 280px; // Ensure minimum viable space for video + controls
	}
}

.embed-container .video-subcontainer {
	width: 100%;
	height: 100%;
	display: flex;
	flex-direction: column;
	margin: 0;
	padding: 0;
	overflow: hidden;

	// Ensure no scrollbar appearance
	scrollbar-width: none;
	&::-webkit-scrollbar {
		display: none;
	}

	@media (max-width: variables.$xs-max) {
		height: 100%; // Fill parent container
		// Use flex layout that properly accommodates grid child
		min-height: 280px; // Match video-container minimum
		flex: 1;
		overflow: hidden;
	}
}

.embed-container .player-container {
	width: 100%;
	flex: 1;
	position: relative;
	margin: 0;
	padding: 0;
	// Ensure video scales properly
	overflow: hidden;

	@media (max-width: variables.$xs-max) {
		// Use CSS Grid for proper space allocation
		display: grid;
		// THC fork: the video row is sized by the frame's aspect ratio, not by the
		// leftover viewport height. A `1fr` row stretches to fill the (very tall)
		// portrait viewport, and since the video is `object-fit: contain` it just
		// letterboxes itself inside, leaving a big black gap below it. `auto` +
		// `align-content: start` packs the video and controls together at the top.
		grid-template-rows: auto auto;
		align-content: start;
		height: 100%; // Fill parent container

		// Only apply grid positioning to video elements, not overlay elements like mouse-event-swallower
		> .player,
		> .playback-blocked-prompt {
			grid-row: 1;
			overflow: hidden;
		}

		// Collapse the video row onto the 16:9 frame itself.
		> .player {
			aspect-ratio: 16 / 9;
			height: auto;
			min-height: 0;
		}

		// Position video controls in separate grid row
		.video-controls {
			grid-row: 2;
			position: relative;
			bottom: auto;
			margin-top: 8px; // Spacing between video and controls
		}

		// Fix video element scaling to properly fit constrained area
		video,
		iframe {
			object-fit: contain;
			width: 100% !important;
			height: 100% !important;
			max-width: 100% !important;
			max-height: 100% !important;
		}

		// Ensure any embedded players scale to fit
		.omniplayer-container {
			width: 100% !important;
			height: 100% !important;
			max-width: 100% !important;
			max-height: 100% !important;
		}
	}
}

// Projection booth mode - minimal single-column layout
.video-container.projection-mode {
	display: grid;
	grid-template-columns: 1fr; // Single column - no sidebar
	grid-template-rows: 1fr;
	overflow: hidden; // Prevent scrollbars
	margin: 0;
	padding: 0;
}

.projection-mode .video-subcontainer {
	width: 100%;
	height: 100%;
	display: flex;
	flex-direction: column;
	margin: 0;
	padding: 0;
	overflow: hidden;
}

.projection-mode .player-container {
	width: 100%;
	flex: 1;
	position: relative;
	overflow: hidden;
}

// THC fork: the audience never reaches the media element itself.
//
// #mouse-event-swallower is the primary shield, but it is a CLASS TOGGLE, and the
// class it is toggled by (`controlsVisible`) is set BY hovering — so the shield's
// state is decided by the very gesture it has to survive. Taking the hit target
// away from the player outright does not depend on that timing, or on any future
// control-visibility state, and it is what actually keeps the provider's own hover
// chrome from ever being triggered: YouTube draws a large centred pause over the
// frame on mouseover even with `controls: 0`, and an audience must not be handed a
// pause for a broadcast they do not control.
//
// Hit-testing only. postMessage control of the YouTube IFrame API is unaffected, so
// OTT keeps driving playback exactly as before. The shield above still takes clicks,
// and AudiencePlayButton sits above that with its own pointer events.
.video-container.projection-audience :is(iframe, video) {
	pointer-events: none;
}

// THC fork: immersive landscape — a phone held sideways inside the embed iframe.
// The video fills the viewport and letterboxes itself instead of being pinned into
// the portrait 16:9 box.
//
// The control bar floats over the bottom of it in EVERY embed now (see
// `controlsMode`, which returns "in-video" for the whole of embed mode), so the
// overlay is no longer what distinguishes immersive — the full-bleed player is.
// The class comes from JS rather than a media query so the layout can't drift out of
// sync with the `isImmersiveLandscape` computed that also drives tap behaviour.
.embed-container.immersive {
	.video-container,
	.video-subcontainer {
		height: 100%;
		min-height: 0;
	}

	.player-container {
		display: block; // undo the portrait video/controls grid on narrow phones
		height: 100%;
		min-height: 0;

		// The portrait rules pin the video into a 16:9 box; sideways it should fill the
		// viewport and letterbox itself.
		> .player {
			aspect-ratio: auto;
			height: 100%;
			max-height: none;
		}
	}

	.video-controls {
		position: absolute;
		right: 0;
		bottom: 0;
		left: 0;
		width: auto;
		min-height: 0;
		// Keep the bar clear of the notch and rounded corners while sideways.
		padding: 4px calc(12px + env(safe-area-inset-right)) calc(4px + env(safe-area-inset-bottom))
			calc(12px + env(safe-area-inset-left));
	}
}

// Additional mobile embed mode optimizations
@media (max-width: variables.$xs-max) {
	// When in embed mode on mobile, ensure body doesn't scroll
	body:has(.embed-container) {
		overflow: hidden;
		position: fixed;
		width: 100%;
		height: 100%;
	}

	// Mobile-specific video control positioning in embed mode
	.embed-container .video-controls {
		&.in-video {
			// Ensure controls are always visible on mobile for better UX
			opacity: 0.8;
			backdrop-filter: blur(4px);

			&:not(.hide) {
				opacity: 1;
			}
		}
	}
}

// THC fork: landscape phones auto-enter fullscreen, but they're wider than
// $xs-max so they miss the mobile control-bar sizing above and fall back to the
// desktop 90px min-height + 12px padding. On a short viewport that reads as dead
// space under the buttons, so size the bar to its content instead.
@media (orientation: landscape) and (max-height: 500px) {
	.embed-container .video-controls {
		min-height: 0;
		padding: 4px 12px;
	}
}

.room-status {
	display: flex;
	align-items: center;
	text-transform: uppercase;
	font-size: 14px;
	font-weight: 500;
}
</style>
