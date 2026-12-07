import type { DragEndEvent, DragStartEvent } from "@dnd-kit/core";
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DayPlan } from "@/features/activity/types";
import { useDragHandlers } from "./useDragHandlers";

const createMockDay = (id: string, activities: string[]): DayPlan => ({
  id,
  label: `Day ${id}`,
  position: "1024",
  activities: activities.map((aid, index) => ({
    id: aid,
    title: `Activity ${aid}`,
    position: String((index + 1) * 1024),
    description: "",
    address: "",
    duration: 60,
  })),
});

const mockDays: DayPlan[] = [createMockDay("1", ["a1", "a2"]), createMockDay("2", ["a3"])];

describe("useDragHandlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("initializes with null activeId", () => {
    const { result } = renderHook(() => useDragHandlers(mockDays));
    expect(result.current.activeId).toBeNull();
  });

  it("returns sensors configuration", () => {
    const { result } = renderHook(() => useDragHandlers(mockDays));
    expect(result.current.sensors).toBeDefined();
    expect(result.current.sensors.length).toBe(2);
  });

  it("returns all handler functions", () => {
    const { result } = renderHook(() => useDragHandlers(mockDays));

    expect(typeof result.current.handleDragStart).toBe("function");
    expect(typeof result.current.handleDragOver).toBe("function");
    expect(typeof result.current.handleDragEnd).toBe("function");
    expect(typeof result.current.handleDragCancel).toBe("function");
  });

  it("accepts custom days from props", () => {
    const customDays = [createMockDay("custom1", ["c1"]), createMockDay("custom2", ["c2", "c3"])];
    const { result } = renderHook(() => useDragHandlers(customDays));

    expect(result.current.activeId).toBeNull();
    expect(result.current.sensors).toBeDefined();
  });

  it("handleDragCancel does not throw when no active drag", () => {
    const { result } = renderHook(() => useDragHandlers(mockDays));

    expect(() => result.current.handleDragCancel()).not.toThrow();
  });

  it("handles empty days array", () => {
    const { result } = renderHook(() => useDragHandlers([]));

    expect(result.current.activeId).toBeNull();
    expect(typeof result.current.handleDragStart).toBe("function");
  });
});

function dragEvent(target: string | null, activityId = "a1"): DragEndEvent {
  return {
    active: {
      id: activityId,
      data: { current: undefined },
      rect: { current: { initial: null, translated: null } },
    },
    over: target
      ? {
          id: target,
          disabled: false,
          data: { current: undefined },
          rect: { left: 0, top: 0, right: 10, bottom: 10, width: 10, height: 10 },
        }
      : null,
    activatorEvent: new MouseEvent("mousedown"),
    collisions: null,
    delta: { x: 0, y: 0 },
  };
}

it("keeps the insertion point valid as remote data changes and commits the latest target", () => {
  const onActivityMove = vi.fn();
  const { result, rerender } = renderHook(({ days }) => useDragHandlers(days, { onActivityMove }), {
    initialProps: { days: mockDays },
  });
  act(() => result.current.handleDragStart({ active: { id: "a1" } } as DragStartEvent));
  act(() => result.current.handleDragOver(dragEvent("a3")));
  expect(result.current.destination).toEqual({ toDayId: "2", beforeActivityId: "a3" });
  expect(onActivityMove).not.toHaveBeenCalled();
  const remoteDays = [mockDays[0], { ...mockDays[1], activities: [] }, createMockDay("3", ["a3"])];
  rerender({ days: remoteDays });
  expect(result.current.destination).toEqual({ toDayId: "3", beforeActivityId: "a3" });
  act(() => result.current.handleDragEnd(dragEvent("a3")));
  expect(onActivityMove).toHaveBeenCalledExactlyOnceWith("a1", { toDayId: "3", beforeActivityId: "a3" });
  expect(result.current.destination).toBeNull();
});

it("cancels preview without publishing a mutation", () => {
  const onActivityMove = vi.fn();
  const { result } = renderHook(() => useDragHandlers(mockDays, { onActivityMove }));
  act(() => result.current.handleDragStart({ active: { id: "a1" } } as DragStartEvent));
  act(() => result.current.handleDragOver(dragEvent("2")));
  act(() => result.current.handleDragCancel());
  expect(result.current.destination).toBeNull();
  expect(onActivityMove).not.toHaveBeenCalled();
});

it.each([null, "a1", "missing"])("does not commit an invalid drop target (%s)", (target) => {
  const onActivityMove = vi.fn();
  const { result } = renderHook(() => useDragHandlers(mockDays, { onActivityMove }));
  act(() => result.current.handleDragStart({ active: { id: "a1" } } as DragStartEvent));
  act(() => result.current.handleDragOver(dragEvent("2")));
  act(() => result.current.handleDragEnd(dragEvent(target)));
  expect(onActivityMove).not.toHaveBeenCalled();
  expect(result.current.activeId).toBeNull();
  expect(result.current.destination).toBeNull();
});

it("commits a drop before an activity without a preceding hover", () => {
  const onActivityMove = vi.fn();
  const { result } = renderHook(() => useDragHandlers(mockDays, { onActivityMove }));
  act(() => result.current.handleDragStart({ active: { id: "a3" } } as DragStartEvent));
  act(() => result.current.handleDragEnd(dragEvent("a2", "a3")));
  expect(onActivityMove).toHaveBeenCalledExactlyOnceWith("a3", { toDayId: "1", beforeActivityId: "a2" });
});
