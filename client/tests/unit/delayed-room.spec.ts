import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { nextTick, ref } from "vue";
import dayjs from "dayjs";
import { DelayedTimeline, positionOf, useDelayedRoom, type RoomView } from "@/util/delayed-room";

/**
 * A studio broadcast with a reaction camera: the camera's live reaches viewers
 * some seconds late, so a viewer who is NOT on camera watches the whole room
 * that many seconds late — the film, its starts and stops, the cut to the next
 * film — and the reaction lines up with the film again.
 */
const T0 = 1_000_000;

function playing(id: string, position: number, at: number): RoomView {
	return {
		currentSource: { id } as any,
		isPlaying: true,
		playbackPosition: position,
		playbackStartTime: dayjs(at),
		playbackSpeed: 1,
	};
}

function paused(id: string | null, position: number): RoomView {
	return {
		currentSource: id ? ({ id } as any) : null,
		isPlaying: false,
		playbackPosition: position,
		playbackStartTime: undefined,
		playbackSpeed: 1,
	};
}

describe("DelayedTimeline", () => {
	it("answers the state as it was `delay` ago", () => {
		const t = new DelayedTimeline();
		t.record(T0, playing("a", 0, T0));
		t.record(T0 + 60_000, paused("a", 60));
		// 20s after the pause, a viewer 30s late still sees it playing...
		const view = t.viewAt(T0 + 80_000 - 30_000);
		expect(view?.isPlaying).toBe(true);
		expect(positionOf(view!, T0 + 50_000)).toBeCloseTo(50);
		// ...and sees it stop at the same frame, 30s later.
		expect(t.viewAt(T0 + 90_000 - 30_000)?.isPlaying).toBe(false);
		expect(t.viewAt(T0 + 90_000 - 30_000)?.playbackPosition).toBe(60);
	});

	it("keeps the finished film on screen until its ending has played", () => {
		const t = new DelayedTimeline();
		t.record(T0, playing("a", 0, T0));
		t.record(T0 + 100_000, paused(null, 0)); // the room moved on at the end
		expect(t.viewAt(T0 + 110_000 - 20_000)?.currentSource?.id).toBe("a");
		expect(t.viewAt(T0 + 121_000 - 20_000)?.currentSource).toBeNull();
	});

	it("a late joiner starts that far behind the room, never before zero", () => {
		const t = new DelayedTimeline();
		t.record(T0 + 100_000, playing("a", 0, T0)); // joined 100s into the film
		const view = t.viewAt(T0 + 100_000 - 20_000)!;
		expect(positionOf(view, T0 + 80_000)).toBeCloseTo(80);
		expect(positionOf(t.viewAt(T0 - 5_000)!, T0 - 5_000)).toBe(0);
	});

	it("forgets what nobody can need any more, keeping the state in force", () => {
		const t = new DelayedTimeline();
		for (let i = 0; i < 10; i++) {
			t.record(T0 + i * 1000, paused("a", i));
		}
		t.prune(T0 + 5_500);
		expect(t.size()).toBe(5);
		expect(t.viewAt(T0 + 5_500)?.playbackPosition).toBe(5);
	});
});

describe("useDelayedRoom", () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(T0);
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it("with no delay it IS the room", async () => {
		const room = ref<RoomView>(paused("a", 3));
		const { view } = useDelayedRoom({ room: () => room.value, delaySeconds: ref(0) });
		room.value = paused("b", 7);
		await nextTick();
		expect(view.value.currentSource?.id).toBe("b");
	});

	it("with a delay the room's change arrives that much later", async () => {
		const room = ref<RoomView>(paused("a", 3));
		const { view } = useDelayedRoom({ room: () => room.value, delaySeconds: ref(20) });
		await nextTick();
		room.value = playing("a", 3, T0 + 1000);
		vi.setSystemTime(T0 + 1000);
		await nextTick();
		vi.advanceTimersByTime(250);
		expect(view.value.isPlaying).toBe(false);
		vi.setSystemTime(T0 + 21_500);
		vi.advanceTimersByTime(250);
		expect(view.value.isPlaying).toBe(true);
	});
});
