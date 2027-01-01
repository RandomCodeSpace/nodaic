// For the other packages of Nodaic. An application must not use it: a small version can change it.
export { announce } from './components/announce.ts';
export { createWords } from './components/create-words.tsx';
export { countText, useCountText } from './components/count-text.ts';
export { useWords } from './components/words.tsx';
export { copyText } from './components/copy-text.ts';
export { cx } from './components/cx.ts';
export {
  RowButtons,
  RowTools,
  rowAttribute,
  toolsAttribute,
  wayAttribute,
  type RowToolsProps,
} from './components/row-tools.tsx';
export { Floating } from './components/floating.tsx';
export { Trigger } from './components/layer-place.tsx';
export { ownKeys, useBack, usePopup } from './components/popup.ts';
export { keepSame, sameValue } from './components/same-value.ts';
export { safeHref } from './components/safe-href.ts';
export { focusCameByKey, watchInput } from './components/last-input.ts';
export { isBelowLines } from './components/line-cut.ts';
export { late } from './components/late.ts';
export { lessMotion } from './components/less-motion.ts';
export { exact, followsAfter, goesUp, near, riseFrom, toGo, type Rise } from './components/follow-end.ts';
export {
  nearMemory,
  type NearJump,
  type NearMemory,
  type NearPlace,
  type NearRange,
} from './components/near-view.ts';
export {
  useNearView,
  type NearControl,
  type NearList,
  type NearListOptions,
} from './components/use-near-view.ts';
export { ChangedBar } from './components/changed-bar.tsx';
export { FindBar, type FindControl, type Found } from './components/find-bar.tsx';
export { findEnglish } from './components/find-words.ts';
export { FileName } from './components/file-name.tsx';
export { useFieldControl } from './components/field-context.ts';
export { shownText, watchText } from './components/growing-text.ts';
export {
  DecisionIcon,
  DatabaseIcon,
  TerminatorIcon,
  CircleIcon,
  DoubleCircleIcon,
  DocumentIcon,
  DataIcon,
  SubroutineIcon,
  PreparationIcon,
  ManualIcon,
} from './components/icons.tsx';
export { useInProse } from './components/in-prose.ts';
export { areNumbers, useTableBox } from './components/table-box.ts';
export { toneOrNone } from './components/tone.ts';
export { useJoinedRef } from './components/use-joined-ref.ts';
export { useLargeView } from './components/use-large-view.tsx';
export { onOwn, onPage, onPageAll } from './components/page-events.ts';
export { followKeyboard } from './components/keyboard.ts';
export { areaAttribute, type MenuButton } from './components/menu-attributes.ts';
export { ListTip } from './components/list-tip.tsx';
export { tipAttribute } from './components/tooltip-control.ts';
export { guardPress, isGuarded, watchClicks, watchPresses } from './components/press-guard.ts';
export { moveBeside, roomBeside } from './components/place-beside.ts';
export { isRtl } from './components/direction.ts';
export { isOff } from './components/off.ts';
export { useEdge } from './components/use-edge.ts';
export { useFirst } from './components/use-first.ts';
export { useHidden } from './components/use-hidden.ts';
export { useLayoutEffect } from './components/use-layout-effect.ts';
export { giveBarWidth, watchScroll } from './components/scroll-mark.ts';
export { useScrollMark } from './components/use-scroll-mark.ts';
export { ScrollMore } from './components/scroll-more.tsx';
export { useScrollStop } from './components/use-scroll-stop.ts';
export { WaitMark } from './components/wait-mark.tsx';
export { onSomethingElse } from './components/something-else.ts';
export { still, type Still } from './components/still.ts';
export { SoftBreak, softBreak } from './components/soft-break.tsx';
export { useStarted } from './components/use-started.ts';
export { controlsIn, nothingHasFocus, tabStops } from './components/tab-stops.ts';
export { ViewerContext, type ViewerHost } from './components/viewer-context.ts';
export { useWindow } from './components/window.tsx';
export { useZoom } from './components/zoom.ts';
export { withRef } from './components/with-ref.ts';
export type { Name } from './components/closed-types.ts';
export type { PictureFile } from './components/lightbox.tsx';
