export type ErrorCode =
  | 'tooLarge'
  | 'unsupported'
  | 'noVideo'
  | 'undecodable'
  | 'badSound'
  | 'micDenied'
  | 'micMissing'
  | 'micFailed'
  | 'noEncoder'
  | 'exportFailed';

export class MediaError extends Error {
  constructor(readonly code: ErrorCode, options?: ErrorOptions) {
    super(code, options);
  }
}
