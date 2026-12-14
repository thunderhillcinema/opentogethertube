import { getCurrentInstance, onUnmounted, ref, watch, type Ref } from "vue";
import type { Dayjs } from "dayjs";
import { calculateCurrentPosition } from "ott-common/timestamp";
import type { QueueItem } from "ott-common/models/video";

/**
 * THC fork: watching the room some seconds LATE (`?delay=<seconds>`).
 *
 * A studio broadcast can show a camera on someone's reaction beside the film.
 * That camera's live reaches viewers 10–30 seconds behind, while the film is
 * synced for everyone at once, so viewers would see the jump scare and the
 * jump half a minute apart. A viewer who is not on camera therefore watches
 * the whole ROOM that many seconds late — its film, its starts and stops, its
 * cut to the next film — not merely a position minus N, which would stop the
 * film N seconds early at every pause and cut off the last N seconds of every
 * ending. The person on camera opens the page without a delay.
 *
 * Every change of the room is recorded with when it arrived here; the view is
 * the record in force `delay` ago. Before the first record (a late joiner) the
 * first one stands, extended backwards along its own clock.
 */
export interface RoomView {
	currentSource: QueueItem | null;
	isPlaying: boolean;
	playbackPosition: number;
	playbackStartTime: Dayjs | undefined;
	playbackSpeed: number;
}

export const MAX_DELAY_SECONDS = 60;

/** Where a view's playhead is at wall time `at` (ms). Never before 0. */
export function positionOf(view: RoomView, at: number): number {
	if (!view.isPlaying || !view.playbackStartTime) {
		return view.playbackPosition;
	}
	const position = calculateCurrentPosition(
		view.playbackStartTime,
		at,
		view.playbackPosition,
		view.playbackSpeed,
	);
	return Math.max(0, position);
}

export class DelayedTimeline {
	private records: { at: number; view: RoomView }[] = [];

	record(at: number, view: RoomView): void {
		this.records.push({ at, view: { ...view } });
	}

	viewAt(at: number): RoomView | null {
		if (this.records.length === 0) {
			return null;
		}
		let found = this.records[0].view;
		for (const r of this.records) {
			if (r.at <= at) {
				found = r.view;
			} else {
				break;
			}
		}
		return found;
	}

	/** Drops records no view at or after `at` can ask for. */
	prune(at: number): void {
		let keepFrom = 0;
		for (let i = 0; i < this.records.length; i++) {
			if (this.records[i].at <= at) {
				keepFrom = i;
			}
		}
		this.records = this.records.slice(keepFrom);
	}

	size(): number {
		return this.records.length;
	}
}

/** The query param, clamped to 0..MAX_DELAY_SECONDS; anything else is 0. */
export function parseDelay(raw: unknown): number {
	const n = typeof raw === "string" ? Number.parseInt(raw, 10) : NaN;
	if (!Number.isFinite(n) || n <= 0) {
		return 0;
	}
	return Math.min(n, MAX_DELAY_SECONDS);
}

export interface DelayedRoomOptions {
	/** Reads the room's live state. */
	room: () => RoomView;
	delaySeconds: Ref<number>;
	tickMs?: number;
}

export function useDelayedRoom(opts: DelayedRoomOptions) {
	const timeline = new DelayedTimeline();
	const view = ref<RoomView>({ ...opts.room() }) as Ref<RoomView>;
	timeline.record(Date.now(), opts.room());

	function refresh() {
		const delayMs = opts.delaySeconds.value * 1000;
		if (delayMs <= 0) {
			view.value = { ...opts.room() };
			return;
		}
		const at = Date.now() - delayMs;
		timeline.prune(at);
		const next = timeline.viewAt(at) ?? opts.room();
		if (!sameView(next, view.value)) {
			view.value = { ...next };
		}
	}

	watch(
		() => {
			const r = opts.room();
			return [
				r.currentSource?.id,
				r.currentSource?.service,
				r.isPlaying,
				r.playbackPosition,
				r.playbackStartTime?.valueOf(),
				r.playbackSpeed,
			];
		},
		() => {
			timeline.record(Date.now(), opts.room());
			refresh();
		},
	);
	watch(opts.delaySeconds, refresh);

	const timer = setInterval(refresh, opts.tickMs ?? 250);
	if (getCurrentInstance()) {
		onUnmounted(() => clearInterval(timer));
	}

	return { view };
}

function sameView(a: RoomView, b: RoomView): boolean {
	return (
		a.currentSource?.id === b.currentSource?.id &&
		a.currentSource?.service === b.currentSource?.service &&
		a.isPlaying === b.isPlaying &&
		a.playbackPosition === b.playbackPosition &&
		a.playbackStartTime?.valueOf() === b.playbackStartTime?.valueOf() &&
		a.playbackSpeed === b.playbackSpeed
	);
}
