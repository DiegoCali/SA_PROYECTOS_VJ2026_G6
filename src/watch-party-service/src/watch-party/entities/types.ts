export interface PlaybackState {
  isPlaying: boolean;
  currentTimeSec: number;
  serverTimeMs: number;
}

export interface Room {
  code: string;
  hostUserId: string;
  contentId: string;
  playback: PlaybackState;
}

export type RoomEventType = 'sync' | 'member-joined' | 'member-left' | 'closed';

export interface RoomEvent {
  type: RoomEventType;
  code: string;
  originUserId: string;
  playback?: PlaybackState;
  reason?: string;
}
