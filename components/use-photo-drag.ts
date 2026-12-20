"use client";
import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";

export function usePhotoDrag(
  onMove: ((index: number, delta: number) => void) | undefined,
  disabled: boolean,
) {
  const host = useRef<HTMLDivElement>(null);
  const gesture = useRef<{
    index: number;
    pointer: number;
    x: number;
    y: number;
  } | null>(null);
  const move = useRef(onMove);
  const [dragging, setDragging] = useState<number | null>(null);
  useEffect(() => {
    move.current = onMove;
  }, [onMove]);
  const end = () => {
    const current = gesture.current;
    if (current && host.current?.hasPointerCapture(current.pointer))
      host.current.releasePointerCapture(current.pointer);
    gesture.current = null;
    setDragging(null);
  };
  useEffect(() => {
    if (dragging === null) return;
    let frame: number;
    const tick = () => {
      const current = gesture.current,
        root = host.current;
      if (!current || !root) return;
      let scroller: HTMLElement | null = root;
      while (
        scroller &&
        !(
          scroller.scrollHeight > scroller.clientHeight &&
          /auto|scroll/.test(getComputedStyle(scroller).overflowY)
        )
      )
        scroller = scroller.parentElement;
      if (scroller) {
        const rect = scroller.getBoundingClientRect();
        const speed =
          current.y < rect.top + 40
            ? -12
            : current.y > rect.bottom - 40
              ? 12
              : 0;
        if (speed) scroller.scrollBy(0, speed);
      }
      const target = document
        .elementFromPoint(current.x, current.y)
        ?.closest<HTMLElement>("[data-photo-index]");
      if (target && root.contains(target)) {
        const index = Number(target.dataset.photoIndex);
        if (index !== current.index && Number.isInteger(index)) {
          const from = current.index;
          current.index = index;
          setDragging(index);
          move.current?.(from, index - from);
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [dragging]);
  return {
    dragging,
    container: {
      ref: host,
      onPointerMove: (event: ReactPointerEvent<HTMLDivElement>) => {
        if (gesture.current?.pointer === event.pointerId) {
          gesture.current.x = event.clientX;
          gesture.current.y = event.clientY;
        }
      },
      onPointerUp: end,
      onPointerCancel: end,
      onKeyDown: (event: React.KeyboardEvent<HTMLDivElement>) => {
        if (gesture.current && event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          end();
        }
      },
    },
    handle: (index: number) => ({
      type: "button" as const,
      className: "photo-drag-handle",
      disabled: disabled || !onMove,
      "aria-label": `Drag photo ${index + 1} to reorder`,
      onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => {
        if (
          disabled ||
          !onMove ||
          (event.pointerType === "mouse" && event.button !== 0)
        )
          return;
        event.preventDefault();
        host.current?.setPointerCapture(event.pointerId);
        gesture.current = {
          index,
          pointer: event.pointerId,
          x: event.clientX,
          y: event.clientY,
        };
        setDragging(index);
      },
    }),
  };
}
