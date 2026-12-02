/** The status bar item: its text, tooltip, today's-usage cache and the loading ticker. */

import * as vscode from 'vscode'
import { readSavedSettings } from './chatSettingsPlan.ts'
import { completionWaitingBehind } from './completions.ts'
import {
  getCompletionsEnabled,
  getCompletionsPauseOnContention,
  getDefaultModel,
  getDoors,
} from './config.ts'
import { DOOR_TIMEOUT_MS, LOADING_TICK_MS } from './constants.ts'
import { DEFAULT_MODEL_ROLES, resolveDefaultModel } from './defaultModels.ts'
import { describeError } from './describeError.ts'
import type { DoorReachability } from './door.ts'
import { fetchAllUsage } from './doorClient.ts'
import { type Session, stopLoadingFlight } from './session.ts'
import type { ThemeKind } from './status.ts'
import {
  buildTooltip,
  formatCallLine,
  formatWaitingText,
  hasExceededLoadingThreshold,
  TOOLTIP_COMMANDS,
} from './status.ts'
import { todayUsageFromFetch } from './usageReport.ts'

const TODAY_USAGE_REFRESH_MS = 60_000

// --- polling and status bar ------------------------------------------------

function rowState(s: Session, modelId: string): string | undefined {
  return s.poller.models.find((m) => m.id === modelId)?.row.state
}

function completionsPaused(s: Session): boolean {
  if (!(getCompletionsEnabled() && getCompletionsPauseOnContention())) {
    return false
  }
  const { row } = resolveDefaultModel(
    s.poller.rows,
    'completion',
    getDefaultModel('completion', s.poller.rows),
  )
  if (row === undefined) {
    return false
  }
  return completionWaitingBehind(s.engineExplorer.contention(), {
    engine: row.engine,
    routeId: row.routeId,
  })
}

function withWaitingHint(text: string, paused: boolean): string {
  return paused ? `${text} · waiting` : text
}

/** `vscode.ColorThemeKind` collapsed to the two palettes the SVG meters ship (a static `data:` image can't read `var(--vscode-...)`); high-contrast reads fine off its nearer light/dark base. */
function themeKindFor(kind: vscode.ColorThemeKind): ThemeKind {
  return kind === vscode.ColorThemeKind.Light || kind === vscode.ColorThemeKind.HighContrastLight
    ? 'light'
    : 'dark'
}

/** `GET /engined/v1/usage?days=1`, cached and refreshed at most every `TODAY_USAGE_REFRESH_MS` -- never awaited by a render, so a slow/unreachable door never blocks the tooltip. */
function refreshTodayUsageIfStale(s: Session): void {
  if (s.todayUsageFetchInFlight || Date.now() - s.todayUsageFetchedAt < TODAY_USAGE_REFRESH_MS) {
    return
  }
  s.todayUsageFetchInFlight = true
  fetchAllUsage(getDoors(), 1, AbortSignal.timeout(DOOR_TIMEOUT_MS))
    .then((usages) => {
      const next = todayUsageFromFetch(usages)
      // Stamp the attempt even when no door was ok, so a down door is not polled on every render.
      s.todayUsageFetchedAt = Date.now()
      if (next === undefined) {
        return
      }
      s.todayUsageCache = next
      renderStatusBar(s)
    })
    .catch((error: unknown) => s.log(`today usage: ${describeError(error)}`))
    .finally(() => {
      s.todayUsageFetchInFlight = false
    })
}

function tooltipMarkdown(s: Session): vscode.MarkdownString {
  const md = new vscode.MarkdownString(
    buildTooltip({
      themeKind: themeKindFor(vscode.window.activeColorTheme.kind),
      todayUsage: s.todayUsageCache,
      // Before the first poll resolves, `doorStatus` is empty -- assume every configured door
      // reachable, matching the sync default `renderStatusBar` shows at activation.
      doors: (s.poller.doorStatus.length > 0
        ? s.poller.doorStatus
        : getDoors().map((door): DoorReachability => ({ door, reachable: true }))
      ).map((d) => ({
        name: d.door.name,
        url: d.door.url,
        reachable: d.reachable,
        configError: d.configError,
      })),
      lastChat: s.lastChatCall,
      lastBackground: s.lastBackgroundCall,
      lastCompletion: s.lastCompletionCall,
      modelCount: s.poller.models.length,
      defaults: DEFAULT_MODEL_ROLES.map((r) => {
        const configuredId = getDefaultModel(r.role, s.poller.rows)
        const resolved = resolveDefaultModel(s.poller.rows, r.role, configuredId)
        return {
          label: r.popupLabel,
          resolvedName:
            resolved.row === undefined ? undefined : (resolved.row.display_name ?? resolved.row.id),
          configured: configuredId !== '',
          unusableConfigured: resolved.unusableReason === undefined ? undefined : configuredId,
        }
      }),
      heldEngines: [...s.heldEngineIds],
      chatSettingsRouted: readSavedSettings(s.context.globalState) !== undefined,
    }),
  )
  md.supportThemeIcons = true
  md.supportHtml = true
  md.isTrusted = { enabledCommands: Object.values(TOOLTIP_COMMANDS) }
  return md
}

export function renderStatusBar(s: Session): void {
  refreshTodayUsageIfStale(s)
  if (!s.doorReachable) {
    s.statusBarItem.text = '$(warning) engined unreachable'
    s.statusBarItem.backgroundColor = new vscode.ThemeColor('statusBarItem.errorBackground')
    s.statusBarItem.tooltip = tooltipMarkdown(s)
    return
  }
  s.statusBarItem.backgroundColor = undefined
  if (
    s.inFlightChat !== undefined &&
    s.inFlightChat.firstTokenAt === undefined &&
    (hasExceededLoadingThreshold(s.inFlightChat.startedAt, Date.now()) ||
      rowState(s, s.inFlightChat.modelId) !== 'running')
  ) {
    s.statusBarItem.text = formatWaitingText(
      rowState(s, s.inFlightChat.modelId),
      s.inFlightChat.modelId,
      s.inFlightChat.promptTokenEstimate,
    )
  } else if (s.lastChatCall === undefined) {
    const glyph = s.poller.doorStatus.some((d) => d.configError !== undefined)
      ? '$(warning)'
      : '$(server)'
    const idle = `${glyph} engined (${s.poller.models.length})`
    s.statusBarItem.text = withWaitingHint(idle, completionsPaused(s))
  } else {
    s.statusBarItem.text = withWaitingHint(formatCallLine(s.lastChatCall), completionsPaused(s))
  }
  s.statusBarItem.tooltip = tooltipMarkdown(s)
}
export function startLoadingTimer(s: Session): void {
  if (s.loadingTimer !== undefined) {
    clearInterval(s.loadingTimer)
  }
  s.loadingTimer = setInterval(() => renderStatusBar(s), LOADING_TICK_MS)
}

export function stopLoadingTimer(s: Session, flight?: Session['inFlightChat']): void {
  stopLoadingFlight(s, flight)
}
