'use client';
import {
  Children,
  useCallback,
  isValidElement,
  useEffect,
  useRef,
  useState,
  type ForwardedRef,
  type ReactElement,
} from 'react';
import type { Name, Valued } from './closed-types.ts';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';
import type { NativeProps } from './native-props.ts';

interface CarouselBase<Label extends string = string> extends Omit<NativeProps<'section'>, 'defaultValue'> {
  /** The name of the carousel, for a screen reader. */
  label: Name<Label>;
}

export type CarouselProps<Label extends string = string> = CarouselBase<Label> & Valued<number>;
export const Carousel = withRef(function Carousel<Label extends string>(
  {
    label,
    value,
    defaultValue = 0,
    onValueChange,
    className,
    children,
    onKeyDown,
    ...rest
  }: CarouselProps<Label>,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  const words = useWords();
  const slides = Children.toArray(children).map((slide, index) => ({
    slide,
    key: isValidElement(slide) ? slide.key : String(index),
  }));
  const track = useRef<HTMLDivElement>(null);
  const [local, setLocal] = useState(defaultValue);
  const current = Math.max(0, Math.min(slides.length - 1, value ?? local));
  const timer = useRef<number | undefined>(undefined);
  const align = useCallback(() => {
    const node = track.current;
    if (node)
      node.scrollLeft = (getComputedStyle(node).direction === 'rtl' ? -1 : 1) * current * node.clientWidth;
  }, [current]);
  useEffect(() => {
    align();
    const node = track.current;
    const observer = new ResizeObserver(align);
    if (node) observer.observe(node);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer.current);
    };
  }, [align]);
  function change(index: number): void {
    if (index >= 0 && index < slides.length && index !== current) {
      setLocal(index);
      onValueChange?.(index);
    }
  }
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- delegate arrow keys from the buttons
    <section
      {...rest}
      ref={ref}
      aria-label={label}
      aria-roledescription="carousel"
      className={cx('nd-carousel', className)}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (
          event.defaultPrevented ||
          !event.key.match(/^Arrow(Left|Right)$/) ||
          (event.target !== track.current &&
            (!(event.target instanceof HTMLButtonElement) || !event.target.closest('.nd-slide-controls')))
        )
          return;
        event.preventDefault();
        change(
          current +
            ((event.key === 'ArrowRight') === (getComputedStyle(event.currentTarget).direction === 'ltr')
              ? 1
              : -1),
        );
      }}
    >
      <div
        ref={track}
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- allow keyboard scrolling
        tabIndex={0}
        className="nd-slides nd"
        onScroll={(event) => {
          const node = event.currentTarget;
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => {
            change(Math.round(Math.abs(node.scrollLeft) / node.clientWidth));
          }, 100);
        }}
      >
        {slides.map(({ slide, key }, i) => (
          <div
            className="nd-slide nd"
            key={key}
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a slide groups content of any type
            role="group"
            aria-roledescription="slide"
            aria-label={words.slidePosition(i + 1, slides.length)}
            ref={(node) => {
              if (node) node.inert = i !== current;
            }}
          >
            {slide}
          </div>
        ))}
      </div>
      <div className="nd-slide-controls nd">
        <button
          type="button"
          className="nd-button nd"
          data-variant="quiet"
          aria-disabled={current === 0}
          onClick={() => change(current - 1)}
        >
          {words.previous}
        </button>
        <div className="nd-slide-dots nd">
          {slides.map(({ key }, i) => (
            <button
              type="button"
              key={key}
              className="nd-slide-dot nd"
              aria-label={words.slide(i + 1)}
              aria-current={current === i || undefined}
              onClick={() => change(i)}
            />
          ))}
        </div>
        <button
          type="button"
          className="nd-button nd"
          data-variant="quiet"
          aria-disabled={current >= slides.length - 1}
          onClick={() => change(current + 1)}
        >
          {words.next}
        </button>
        <span className="nd-hidden nd" aria-live="polite">
          {slides.length ? words.slidePosition(current + 1, slides.length) : null}
        </span>
      </div>
    </section>
  );
});
