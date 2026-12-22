/**
 * Pre-recorded live shows: an uploaded video that plays to every viewer at once, as if live, with a
 * comment room of its own instead of a Zego room. The same gateway lists and opens them as Zego shows
 * (`broadcast_mode: "pre_recorded"` on the record). apptile-live-selling `docs/PRE_RECORDED_LIVE.md` is
 * the contract; docs/pre-recorded-live.md is how this app plays them.
 */
export { fetchCommentsTicket, readPreRecordedShow, PreRecordedRequestError, type CommentsTicket } from "./api";
export {
  createCommentRoom,
  type CommentRoom,
  type CommentRoomHandlers,
  type CommentsUpdate,
  type RoomComment,
  type RoomErrorCode,
  type SocketLike,
} from "./commentRoom";
export {
  clampHeartCount,
  createHeartBatcher,
  heartsToAnimate,
  isOwnActivity,
  mergeActivity,
  reactionKeyForUrl,
  reactionKeyOf,
  reactionsToDraw,
  variantLabelOf,
  type ActivityItem,
  type CartActivity,
  type ReactionChoice,
  type ReactionCounts,
  type RoomReactions,
} from "./liveData";
export {
  announcePreRecordedAdd,
  cartActivityOf,
  checkShow,
  knownShow,
  onShowsRead,
  resetPreRecordedRegistry,
  setWatchedRoom,
} from "./registry";
export { activeSegmentAt, bareProductId, productTimeline, type ScheduleSegment } from "./schedule";
export { isServerClockSynced, serverNow, syncServerClock } from "./serverClock";
export { isPreRecordedRecord, toPreRecordedShow, type PreRecordedShow } from "./show";
export {
  COMMENTS_CONNECT_BEFORE_MS,
  canSeekTo,
  driftAction,
  expectedPositionS,
  preRecordedPhase,
  type DriftAction,
  type PreRecordedPhase,
} from "./sync";
