/**
 * pauseHandlers.ts
 * Popup-initiated recording-pause handlers (PBI 2026-10-17-01).
 *
 * Small module next to recordingPause.ts: each factory takes only its
 * minimal seam ({ schedulePause } etc.), so tests inject fakes and never
 * touch chrome.storage or chrome.alarms. Preset validation is not owned
 * here — factories delegate to recordingPause.validatePauseMinutes and
 * map its error code. Extension-only trust comes from
 * the router (types are absent from CONTENT_SCRIPT_ALLOWED_TYPES).
 */

import type {
    PauseRecordingMessage,
    ResumeRecordingMessage,
    GetPauseStateMessage,
} from '../messageTypes.js';
import { INVALID_PAUSE_MINUTES, validatePauseMinutes, type PausePresetMinutes } from '../recording/recordingPause.js';

export interface PauseRecordingHandlerDeps {
    schedulePause: (minutes: PausePresetMinutes) => Promise<number>;
}

export interface ResumeRecordingHandlerDeps {
    clearPause: () => Promise<void>;
}

export interface GetPauseStateHandlerDeps {
    getState: () => Promise<number | null>;
}

export function createPauseRecordingHandler(deps: PauseRecordingHandlerDeps) {
    return async (
        message: PauseRecordingMessage,
        _sender: chrome.runtime.MessageSender,
        sendResponse: (response?: unknown) => void,
    ): Promise<void> => {
        // Thin wiring: the wire can carry anything, so the preset rule
        // itself lives in recordingPause.validatePauseMinutes — this
        // factory only extracts the payload and maps the module error code.
        const minutes: number | undefined = message.payload?.minutes;
        if (minutes === undefined || !validatePauseMinutes(minutes)) {
            sendResponse({ success: false, error: INVALID_PAUSE_MINUTES });
            return;
        }
        const pausedUntil = await deps.schedulePause(minutes);
        sendResponse({ success: true, pausedUntil });
    };
}

export function createResumeRecordingHandler(deps: ResumeRecordingHandlerDeps) {
    return async (
        _message: ResumeRecordingMessage,
        _sender: chrome.runtime.MessageSender,
        sendResponse: (response?: unknown) => void,
    ): Promise<void> => {
        await deps.clearPause();
        sendResponse({ success: true });
    };
}

export function createGetPauseStateHandler(deps: GetPauseStateHandlerDeps) {
    return async (
        _message: GetPauseStateMessage,
        _sender: chrome.runtime.MessageSender,
        sendResponse: (response?: unknown) => void,
    ): Promise<void> => {
        const pausedUntil = await deps.getState();
        sendResponse({ success: true, pausedUntil });
    };
}
